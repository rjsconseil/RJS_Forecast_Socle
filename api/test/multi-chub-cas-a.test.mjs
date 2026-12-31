// Suite Multi-CHUB 7/7 — Cas A nominal : CA-01 (groupes d'occurrences CHUB typés standard/protégé),
// CA-06 (single-flight en vol sur lectures CHUB JSON identiques) et CA-07 (PgBouncer 1.21+ & profil Cas A).
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  CHUB_POOL_HEADER,
  CHUB_TIER_HEADER,
  poolCookieName,
} from '../../shared/exploitation/chubs.mjs';
import { deriveChubStacks, publicChubStacks } from '../../shared/exploitation/chub-stacks.mjs';
import { topologiePublique, validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
import { planifierProcessusPlateforme } from '../../scripts/chub-processes.mjs';
import { demarrerDispatcheurMultiChub } from '../../scripts/dispatcheur-bi-chub.mjs';
import {
  chargerManifeste,
  chargerSchemaInstance,
  genererFichiersInstance,
  planifierInstance,
  validerManifeste,
} from '../../scripts/exploitation/setup-instance.mjs';

async function lancerUpstream(t, {
  id,
  delayMs = 0,
  payloadSize = 0,
  failStatus = null,
  setCookie = null,
  sseEvents = [],
} = {}) {
  const appels = [];
  let compteur = 0;
  const server = createServer((req, res) => {
    const pathname = String(req.url || '/').split('?')[0];
    if (pathname === '/api/health') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', id }));
      return;
    }
    if (pathname === '/api/chub/flux') {
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' });
      for (const evt of sseEvents) res.write(evt);
      res.end();
      return;
    }
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const seq = ++compteur;
      const bodyStr = Buffer.concat(chunks).toString('utf8');
      appels.push({
        seq,
        url: req.url,
        chub: req.headers['x-rjs-chub'] ?? null,
        pool: req.headers[CHUB_POOL_HEADER] ?? null,
        tier: req.headers[CHUB_TIER_HEADER] ?? null,
        cookie: req.headers.cookie ?? null,
        body: bodyStr,
      });
      const repondre = () => {
        if (failStatus) {
          res.writeHead(failStatus, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: { code: 'UPSTREAM_ERR', seq } }));
          return;
        }
        const headers = { 'content-type': 'application/json' };
        if (setCookie) headers['set-cookie'] = setCookie;
        const body = payloadSize > 0
          ? JSON.stringify({ servedBy: id, seq, cookie: req.headers.cookie ?? null, pad: 'x'.repeat(payloadSize) })
          : JSON.stringify({ servedBy: id, seq, pool: req.headers[CHUB_POOL_HEADER] ?? null, tier: req.headers[CHUB_TIER_HEADER] ?? null, cookie: req.headers.cookie ?? null });
        res.writeHead(200, headers);
        res.end(body);
      };
      if (delayMs > 0) setTimeout(repondre, delayMs);
      else repondre();
    });
  });
  const port = await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
  t.after(() => {
    server.closeAllConnections?.();
    return new Promise((r) => server.close(r));
  });
  return { id, port, url: `http://127.0.0.1:${port}`, appels, reset: () => { appels.length = 0; compteur = 0; } };
}

test('CA-01 · Topologie et validation stricte des groupes replicaPools (standard vs protected), vue publique et plan processus', () => {
  const { ok, erreurs, topologie } = validerTopologie({
    mode: 'bi-jambe',
    jambe1: {
      actif: true,
      port: 3410,
      replicaPools: [
        { id: 'standard', tier: 'standard', replicas: 2, default: true },
        { id: 'vip', tier: 'protected', replicas: 1, maxUsers: 250 },
      ],
    },
    jambe2: { actif: true, port: 3420 },
    chubs: [
      {
        id: 'bpm',
        name: 'BPM Intensif',
        port: 3510,
        applications: ['mon-projet-de-vie'],
        groupesReplicas: [
          { id: 'std', tier: 'standard', replicas: 2, parDefaut: true },
          { id: 'or', tier: 'protege', replicas: 1, plafondUtilisateurs: 100 },
        ],
      },
    ],
  });
  assert.equal(ok, true, erreurs.join(' ; '));
  assert.equal(topologie.multiInstances.jambe1NbInstances, 3);

  const stacks = deriveChubStacks(topologie);
  const principal = stacks.find((s) => s.id === 'principal');
  const bpm = stacks.find((s) => s.id === 'bpm');

  assert.equal(principal.replicas.length, 3);
  assert.deepEqual(principal.replicas.map((r) => `${r.port}:${r.poolId}:${r.tier}`), [
    '3410:standard:standard',
    '3411:standard:standard',
    '3412:vip:protected',
  ]);
  assert.deepEqual(bpm.replicas.map((r) => `${r.port}:${r.poolId}:${r.tier}`), [
    '3510:std:standard',
    '3511:std:standard',
    '3512:or:protected',
  ]);
  assert.equal(bpm.replicaPools.find((p) => p.id === 'or').maxUsers, 100);

  // Vue publique : expose replicaPools sans IP/port/secret.
  const pubStacks = publicChubStacks(topologie);
  const pubJson = JSON.stringify(pubStacks);
  assert.doesNotMatch(pubJson, /127\.0\.0\.1|3410|3510|SOCLE_PG_URL/);
  assert.deepEqual(pubStacks.find((s) => s.id === 'bpm').replicaPools.map((p) => `${p.id}:${p.tier}:${p.configuredReplicas}`), [
    'std:standard:2',
    'or:protected:1',
  ]);

  // Plan de processus : transmet SOCLE_CHUB_POOL & SOCLE_CHUB_TIER avec reprise isolée 5 s.
  const plan = planifierProcessusPlateforme(topologie, {
    root: process.cwd(),
    env: { SOCLE_PG_URL: 'postgres://u:p@127.0.0.1:5432/db' },
    authRequired: false,
  });
  const procVip = plan.processes.find((p) => p.stackId === 'principal' && p.poolId === 'vip');
  const procOr = plan.processes.find((p) => p.stackId === 'bpm' && p.poolId === 'or');
  assert.ok(procVip && procOr);
  assert.equal(procVip.tier, 'protected');
  assert.equal(procVip.independant, true);
  assert.equal(procVip.env.SOCLE_CHUB_POOL, 'vip');
  assert.equal(procVip.env.SOCLE_CHUB_TIER, 'protected');
  assert.equal(procOr.env.SOCLE_CHUB_POOL, 'or');
  assert.equal(procOr.env.SOCLE_CHUB_TIER, 'protected');

  // Rejets stricts : somme != replicas, 0 groupe standard, protected par défaut, doublon, maxUsers <= 0.
  assert.equal(validerTopologie({
    chubs: [{ id: 'badsum', port: 3610, replicas: 4, replicaPools: [{ id: 'standard', tier: 'standard', replicas: 2 }] }],
  }).ok, false);
  assert.equal(validerTopologie({
    chubs: [{ id: 'nostd', port: 3610, replicaPools: [{ id: 'vip', tier: 'protected', replicas: 1 }] }],
  }).ok, false);
  assert.equal(validerTopologie({
    chubs: [{
      id: 'protdef',
      port: 3610,
      replicaPools: [
        { id: 'standard', tier: 'standard', replicas: 1 },
        { id: 'vip', tier: 'protected', replicas: 1, default: true },
      ],
    }],
  }).ok, false);
  assert.equal(validerTopologie({
    chubs: [{
      id: 'dup',
      port: 3610,
      replicaPools: [
        { id: 'std', tier: 'standard', replicas: 1 },
        { id: 'std', tier: 'protected', replicas: 1 },
      ],
    }],
  }).ok, false);
  assert.equal(validerTopologie({
    chubs: [{ id: 'badmax', port: 3610, replicaPools: [{ id: 'std', tier: 'standard', replicas: 1, maxUsers: 0 }] }],
  }).ok, false);
});

test('CA-01 · Façade Multi-CHUB : isolation stricte standard vs protected, porte /enter?pool=, 404 sans repli, SSE et /healthz', async (t) => {
  const std1 = await lancerUpstream(t, { id: 'bpm-std-1', sseEvents: ['data: {"event":"evt-std"}\n\n'] });
  const std2 = await lancerUpstream(t, { id: 'bpm-std-2', sseEvents: ['data: {"event":"evt-std"}\n\n'] });
  const vip1 = await lancerUpstream(t, { id: 'bpm-vip-1', sseEvents: ['data: {"event":"evt-vip"}\n\n'] });
  const j2 = await lancerUpstream(t, { id: 'jambe2' });

  const { ok, erreurs, topologie } = validerTopologie({
    mode: 'bi-jambe',
    jambe1: {
      actif: true,
      port: std1.port,
      url: std1.url,
      replicaPools: [
        { id: 'standard', tier: 'standard', replicas: 2, default: true },
        { id: 'vip', tier: 'protected', replicas: 1, maxUsers: 150 },
      ],
    },
    jambe2: { actif: true, port: j2.port, url: j2.url },
    moteursAutonomes: { '2iam': { actif: false }, financement: { actif: false } },
  });
  assert.equal(ok, true, erreurs.join(' ; '));

  const facade = await demarrerDispatcheurMultiChub({
    topologie,
    port: 0,
    host: '127.0.0.1',
    silencieux: true,
  });
  t.after(() => facade.close());

  // Remap des ports éphémères pour les 3 répliques de principal dans la vue interne (2 standard + 1 vip).
  const poolStd = facade.router.poolsParChub.get('principal').byId.get('standard');
  const poolVip = facade.router.poolsParChub.get('principal').byId.get('vip');
  poolStd.replicas[0].port = std1.port; poolStd.replicas[0].origin = std1.url;
  poolStd.replicas[1].port = std2.port; poolStd.replicas[1].origin = std2.url;
  poolVip.replicas[0].port = vip1.port; poolVip.replicas[0].origin = vip1.url;
  facade.router.ciblesParChub.get('principal')[0] = poolStd.replicas[0];
  facade.router.ciblesParChub.get('principal')[1] = poolStd.replicas[1];
  facade.router.ciblesParChub.get('principal')[2] = poolVip.replicas[0];

  // 1. 20 appels standard sans en-tête pool : 100 % sur std1/std2, 0 % sur vip1 !
  for (let i = 0; i < 20; i += 1) {
    const r = await fetch(`${facade.url}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: `rjs_session=tok_std_${i}` },
      body: JSON.stringify({ demande: 'CHUB.OBJECTIFS.CREER', entree: { i } }),
    });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get(CHUB_POOL_HEADER), 'standard');
    assert.equal(r.headers.get(CHUB_TIER_HEADER), 'standard');
    const body = await r.json();
    assert.match(body.servedBy, /^bpm-std-[12]$/);
  }
  assert.equal(vip1.appels.length, 0, 'Le pool protected ne doit JAMAIS recevoir de trafic standard');

  // 2. Porte `/api/enter?pool=vip&to=/projet-de-vie` : pose le cookie pool dédié.
  const porteVip = await fetch(`${facade.url}/api/enter?pool=vip&to=/projet-de-vie`, { redirect: 'manual' });
  assert.equal(porteVip.status, 302);
  assert.equal(porteVip.headers.get('location'), '/projet-de-vie');
  const setCookies = porteVip.headers.getSetCookie();
  assert.ok(setCookies.some((c) => c.startsWith(`${poolCookieName({ principal: true })}=vip;`)));

  // Requête avec ce cookie pool : atterrit exclusivement sur vip1.
  const viaCookie = await fetch(`${facade.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_vip; rjs_chub_pool=vip' },
    body: JSON.stringify({ demande: 'CHUB.OBJECTIFS.CREER', entree: { vip: true } }),
  });
  assert.equal(viaCookie.status, 200);
  assert.equal(viaCookie.headers.get(CHUB_POOL_HEADER), 'vip');
  assert.equal(viaCookie.headers.get(CHUB_TIER_HEADER), 'protected');
  assert.equal((await viaCookie.json()).servedBy, 'bpm-vip-1');

  // 3. En-tête explicite `x-rjs-chub-pool: vip` prime ; pool inconnu -> 404 CHUB_POOL_INCONNU sans contacter aucune réplique.
  const nbAvant = std1.appels.length + std2.appels.length + vip1.appels.length;
  const errHeader = await fetch(`${facade.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', [CHUB_POOL_HEADER]: 'fantome' },
    body: JSON.stringify({ demande: 'CHUB.PILOTAGE.METEO.LIRE' }),
  });
  assert.equal(errHeader.status, 404);
  assert.equal((await errHeader.json()).error.code, 'CHUB_POOL_INCONNU');

  const errEnter = await fetch(`${facade.url}/api/enter?pool=fantome&to=/`, { redirect: 'manual' });
  assert.equal(errEnter.status, 404);
  assert.equal((await errEnter.json()).error.code, 'CHUB_POOL_INCONNU');
  assert.equal(std1.appels.length + std2.appels.length + vip1.appels.length, nbAvant);

  // 4. Cookie pool obsolète -> repli sûr sur standard (jamais sur protected).
  const nbVipAvant = vip1.appels.length;
  const stalePool = await fetch(`${facade.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_x; rjs_chub_pool=obsolete' },
    body: JSON.stringify({ demande: 'CHUB.OBJECTIFS.CREER' }),
  });
  assert.equal(stalePool.status, 200);
  assert.equal(stalePool.headers.get(CHUB_POOL_HEADER), 'standard');
  assert.equal(vip1.appels.length, nbVipAvant);

  // 5. SSE avec x-rjs-chub-pool=vip -> touche vip1 et retourne les en-têtes pool/tier.
  const sseAbort = new AbortController();
  const sseTimer = setTimeout(() => sseAbort.abort(), 3000);
  try {
    const sseRes = await fetch(`${facade.url}/api/chub/flux`, {
      headers: { [CHUB_POOL_HEADER]: 'vip', 'x-rjs-jambe': 'jambe1' },
      signal: sseAbort.signal,
    });
    assert.equal(sseRes.status, 200);
    assert.equal(sseRes.headers.get(CHUB_POOL_HEADER), 'vip');
    assert.equal(sseRes.headers.get(CHUB_TIER_HEADER), 'protected');
    const reader = sseRes.body.getReader();
    let sseTxt = '';
    const deadline = Date.now() + 2000;
    while (Date.now() < deadline && !sseTxt.includes('evt-vip')) {
      const { done, value } = await reader.read();
      if (done) break;
      sseTxt += new TextDecoder().decode(value);
    }
    sseAbort.abort();
    await reader.cancel().catch(() => {});
    assert.match(sseTxt, /evt-vip/);
  } finally {
    clearTimeout(sseTimer);
  }

  // 6. /healthz expose la santé par groupe replicaPools.
  const hz = await fetch(`${facade.url}/healthz`).then((r) => r.json());
  assert.equal(hz.status, 'ok');
  const pHz = hz.chubStacks.find((s) => s.id === 'principal');
  assert.equal(pHz.replicaPools.length, 2);
  assert.equal(pHz.replicaPools.find((p) => p.id === 'standard').healthyReplicas, 2);
  assert.equal(pHz.replicaPools.find((p) => p.id === 'vip').healthyReplicas, 1);
  assert.equal(pHz.replicaPools.find((p) => p.id === 'vip').tier, 'protected');
});

test('CA-06 · Single-flight en vol : coalescing des lectures identiques, 0 cache persistant, isolation stricte et mutations intactes', async (t) => {
  const j1 = await lancerUpstream(t, { id: 'j1-slow', delayMs: 45 });
  const j2 = await lancerUpstream(t, { id: 'j2' });
  const { topologie } = validerTopologie({
    mode: 'bi-jambe',
    jambe1: { actif: true, port: j1.port, url: j1.url },
    jambe2: { actif: true, port: j2.port, url: j2.url },
    moteursAutonomes: { '2iam': { actif: false }, financement: { actif: false } },
  });

  const facade = await demarrerDispatcheurMultiChub({
    topologie,
    port: 0,
    host: '127.0.0.1',
    singleFlight: true,
    silencieux: true,
  });
  t.after(() => facade.close());

  // 1. 24 lectures identiques simultanées (même user, même demande `effet: lecture`) -> 1 seul appel upstream !
  const reqBody = JSON.stringify({ demande: 'CHUB.PILOTAGE.METEO.LIRE', entree: { scope: 'principal' } });
  const batch = await Promise.all(Array.from({ length: 24 }, () => fetch(`${facade.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_alice' },
    body: reqBody,
  }).then(async (r) => ({ status: r.status, sf: r.headers.get('x-rjs-single-flight'), body: await r.json() }))));

  assert.equal(j1.appels.length, 1, `Attendu 1 appel upstream, reçu ${j1.appels.length}`);
  assert.ok(batch.every((x) => x.status === 200 && x.body.seq === 1));
  assert.equal(batch.filter((x) => x.sf === 'coalesced').length, 23);
  assert.equal(facade.router.singleFlightStats().active, 0, 'Aucune entrée résiduelle en vol');

  // 2. 0 cache persistant : un nouvel appel immédiatement après refrappe l'upstream (seq === 2).
  const frais = await fetch(`${facade.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_alice' },
    body: reqBody,
  }).then((r) => r.json());
  assert.equal(frais.seq, 2);
  assert.equal(j1.appels.length, 2);

  // 3. Isolation stricte cross-user : Alice et Bob au même instant -> 2 appels upstream distincts, zéro fuite de cookie !
  j1.reset();
  const [resAlice, resBob] = await Promise.all([
    fetch(`${facade.url}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_alice' },
      body: reqBody,
    }).then((r) => r.json()),
    fetch(`${facade.url}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_bob' },
      body: reqBody,
    }).then((r) => r.json()),
  ]);
  assert.equal(j1.appels.length, 2);
  assert.equal(resAlice.cookie, 'rjs_session=tok_alice');
  assert.equal(resBob.cookie, 'rjs_session=tok_bob');

  // 4. Isolation par payload : 2 entrées différentes pour le même user -> 2 appels upstream distincts.
  j1.reset();
  await Promise.all([
    fetch(`${facade.url}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_alice' },
      body: JSON.stringify({ demande: 'CHUB.PILOTAGE.METEO.LIRE', entree: { scope: 'a' } }),
    }),
    fetch(`${facade.url}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_alice' },
      body: JSON.stringify({ demande: 'CHUB.PILOTAGE.METEO.LIRE', entree: { scope: 'b' } }),
    }),
  ]);
  assert.equal(j1.appels.length, 2);

  // 5. Jamais de coalescing sur mutations (`CHUB.OBJECTIFS.CREER`) ni sur `CHUB.SESSION.*`.
  j1.reset();
  await Promise.all(Array.from({ length: 6 }, () => fetch(`${facade.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_alice' },
    body: JSON.stringify({ demande: 'CHUB.OBJECTIFS.CREER', entree: { label: 'X' } }),
  })));
  assert.equal(j1.appels.length, 6, 'Les mutations ne doivent jamais être fusionnées');

  j1.reset();
  await Promise.all(Array.from({ length: 4 }, () => fetch(`${facade.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_alice' },
    body: JSON.stringify({ demande: 'CHUB.SESSION.MOI' }),
  })));
  assert.equal(j1.appels.length, 4, 'CHUB.SESSION.* ne doit jamais être fusionné');

  // 6. Opt-out `singleFlight: false` : 6 lectures identiques -> 6 appels upstream.
  const facadeOff = await demarrerDispatcheurMultiChub({
    topologie,
    port: 0,
    host: '127.0.0.1',
    singleFlight: false,
    silencieux: true,
  });
  t.after(() => facadeOff.close());
  j1.reset();
  await Promise.all(Array.from({ length: 6 }, () => fetch(`${facadeOff.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_alice' },
    body: reqBody,
  })));
  assert.equal(j1.appels.length, 6);
  assert.equal(facadeOff.router.singleFlightStats().enabled, false);
});

test('CA-07 · PgBouncer 1.21+ et profil Cas A haute concurrence : schéma, validation, M3 systemd et M4 Docker sans secret', (t) => {
  const schema = chargerSchemaInstance();
  const manifestM3 = chargerManifeste('deploy/examples/forecast-instance.cas-a-intensif.yaml');
  const val = validerManifeste(manifestM3, schema);
  assert.equal(val.ok, true, val.erreurs.join(' ; '));
  assert.equal(val.avertissements.length, 0, val.avertissements.join(' ; '));

  const plan = planifierInstance(manifestM3);
  assert.equal(plan.pgbouncer.port, 6432);
  assert.equal(plan.pgbouncer.maxDbConnections, 48);
  assert.ok(plan.services.includes('rjs-forecast-pgbouncer.service'));

  const tmpDir = mkdtempSync(join(tmpdir(), 'rjs-ca07-'));
  t.after(() => rmSync(tmpDir, { recursive: true, force: true }));

  const outM3 = genererFichiersInstance(manifestM3, join(tmpDir, 'm3'), { schema });
  const ini = readFileSync(join(outM3.sortieDir, 'pgbouncer/pgbouncer.ini'), 'utf8');
  const userlist = readFileSync(join(outM3.sortieDir, 'pgbouncer/userlist.txt.template'), 'utf8');
  const siteEnv = readFileSync(join(outM3.sortieDir, 'site.env.template'), 'utf8');
  const unitPgb = readFileSync(join(outM3.sortieDir, 'systemd/rjs-forecast-pgbouncer.service'), 'utf8');

  assert.match(ini, /pool_mode = transaction/);
  assert.match(ini, /track_extra_parameters = search_path/);
  assert.match(ini, /max_prepared_statements = 200/);
  assert.match(ini, /max_db_connections = 48/);
  assert.doesNotMatch(ini, /ignore_startup_parameters\s*=.*options/, 'Ne jamais ignorer options=-c search_path=');
  assert.match(userlist, /\$\{SOCLE_PG_PASSWORD_SCRAM_HASH\}/);
  assert.match(siteEnv, /SOCLE_PG_URL=postgres:\/\/rjs_app:\$\{SOCLE_PG_PASSWORD\}@127\.0\.0\.1:6432\/rjs_forecast/);
  assert.match(siteEnv, /SOCLE_PG_URL_DIRECT=postgres:\/\/rjs_app:\$\{SOCLE_PG_PASSWORD\}@127\.0\.0\.1:5432\/rjs_forecast/);
  assert.match(siteEnv, /SOCLE_SINGLE_FLIGHT=1/);
  assert.match(unitPgb, /pgbouncer\.ini/);

  // Mode M4 Docker Compose avec schémas secondaires extraSchemas.
  const manifestM4 = structuredClone(manifestM3);
  manifestM4.installMode = 'M4';
  manifestM4.postgresql.host = 'postgres';
  manifestM4.postgresql.pgbouncer.host = 'pgbouncer';
  manifestM4.postgresql.pgbouncer.extraSchemas = ['chub_retail'];
  const outM4 = genererFichiersInstance(manifestM4, join(tmpDir, 'm4'), { schema });
  const dockerYml = readFileSync(join(outM4.sortieDir, 'docker-compose.override.yml'), 'utf8');
  const iniM4 = readFileSync(join(outM4.sortieDir, 'pgbouncer/pgbouncer.ini'), 'utf8');
  assert.match(dockerYml, /pgbouncer:/);
  assert.match(dockerYml, /SOCLE_SINGLE_FLIGHT: "1"/);
  assert.match(iniM4, /rjs_forecast_chub_retail = host=postgres port=5432 dbname=rjs_forecast connect_query='SET search_path TO "chub_retail"'/);

  // Rejets stricts : conflit de port PgBouncer==PG, defaultPoolSize > maxDbConnections, replicaPools invalides.
  const badPort = structuredClone(manifestM3);
  badPort.postgresql.pgbouncer.port = 5432;
  assert.equal(validerManifeste(badPort, schema).ok, false);

  const badPool = structuredClone(manifestM3);
  badPool.postgresql.pgbouncer.defaultPoolSize = 80;
  badPool.postgresql.pgbouncer.maxDbConnections = 48;
  assert.equal(validerManifeste(badPool, schema).ok, false);

  const badReplicaSum = structuredClone(manifestM3);
  badReplicaSum.apiReplicas.replicaPools = [{ id: 'standard', tier: 'standard', replicas: 3 }];
  assert.equal(validerManifeste(badReplicaSum, schema).ok, false);
});
