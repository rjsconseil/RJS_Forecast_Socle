// Suite Multi-CHUB 2/6 — Façade Multi-CHUB (`createMultiChubRouter` / `demarrerDispatcheurMultiChub`), symétrie
// origine/cible, refus strict 404/503 sans fallback, SSE enrichi `{ jambe, chub, chubId }`, affinité FNV-1a isolée,
// `/healthz` (`chubStacks`) et 48 appels simultanés sans perte de contexte.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import {
  createBiChubRouter,
  createMultiChubRouter,
  demarrerDispatcheurBiChub,
  demarrerDispatcheurMultiChub,
} from '../../scripts/dispatcheur-bi-chub.mjs';
import { topologiePublique, validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';

async function lancerEchoUpstream(t, { id, chubId = null, moteurId = null, sseEvents = null } = {}) {
  const appels = [];
  const server = createServer((req, res) => {
    const pathname = String(req.url).split('?')[0];
    if (pathname === '/api/health') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ status: 'ok', id, chubId, moteurId }));
      return;
    }
    if (pathname === '/api/chub/flux') {
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8' });
      for (const frame of sseEvents ?? []) res.write(frame);
      res.end();
      return;
    }
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      appels.push({ method: req.method, url: req.url, headers: { ...req.headers }, body });
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        servedBy: id,
        url: req.url,
        seenChub: req.headers['x-rjs-chub'] ?? null,
        seenCookie: req.headers.cookie ?? null,
        body: body ? JSON.parse(body) : null,
      }));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  t.after(() => { server.close(); server.closeAllConnections(); });
  return { server, port, url: `http://127.0.0.1:${port}`, appels };
}

test('Alias canoniques createMultiChubRouter / demarrerDispatcheurMultiChub et rétro-compatibilité BiChub', () => {
  assert.equal(createBiChubRouter, createMultiChubRouter);
  assert.equal(demarrerDispatcheurBiChub, demarrerDispatcheurMultiChub);
});

test('Façade · symétrie x-rjs-chub vs x-rjs-chub-id / x-rjs-moteur-id, refus 404/503 sans fallback, SSE et /healthz', async (t) => {
  const j1 = await lancerEchoUpstream(t, { id: 'principal', chubId: 'chub-jambe1' });
  const r1 = await lancerEchoUpstream(t, {
    id: 'retail#1',
    chubId: 'chub-retail#1',
    sseEvents: ['data: {"event":"maj-retail"}\n\n', 'data: texte-brut-non-json\n\n'],
  });
  const r2 = await lancerEchoUpstream(t, {
    id: 'retail#2',
    chubId: 'chub-retail#2',
    sseEvents: ['data: {"event":"maj-retail"}\n\n', 'data: texte-brut-non-json\n\n'],
  });
  const j2 = await lancerEchoUpstream(t, {
    id: 'jambe2',
    chubId: 'chub-jambe2',
    sseEvents: ['data: {"event":"maj-j2"}\n\n'],
  });
  const fPrincipal = await lancerEchoUpstream(t, { id: 'f-principal', moteurId: 'moteur-financement' });
  const fRetail = await lancerEchoUpstream(t, { id: 'f-retail', moteurId: 'moteur-financement-retail' });
  const m2iam = await lancerEchoUpstream(t, { id: '2iam', moteurId: 'moteur-2iam' });
  const sansF = await lancerEchoUpstream(t, { id: 'sansf', chubId: 'chub-sansf' });

  const { ok, erreurs, topologie } = validerTopologie({
    mode: 'bi-jambe',
    jambe1: { actif: true, port: j1.port, url: j1.url },
    jambe2: { actif: true, port: j2.port, url: j2.url },
    moteursAutonomes: {
      '2iam': { actif: true, port: m2iam.port, url: m2iam.url },
      financement: { actif: true, port: fPrincipal.port, url: fPrincipal.url },
    },
    chubs: [
      { id: 'retail', name: 'Retail', port: r1.port, url: r1.url, replicas: 2, financing: { servicePort: fRetail.port, serviceUrl: fRetail.url } },
      { id: 'sansf', name: 'Sans F_', port: sansF.port, url: sansF.url },
      { id: 'dormant', name: 'Dormant', port: 49910, active: false },
    ],
    routageChub: {
      prefixesDemandesJambe2: ['CHUB.OPS.', 'CHUB.PRG.', 'CHUB.EXP.', 'CHUB.MNT.', 'CHUB.MCO.', 'CHUB.SUP.', 'CHUB.DEV.', 'CHUB.2IAM.'],
      prefixesRoutesJambe2: ['/api/programme', '/api/exp', '/api/ops', '/api/forge'],
    },
  });
  assert.deepEqual(erreurs, []);
  assert.equal(ok, true);

  // Aligner explicitement les 2 URLs de répliques de retail sur les ports éphémères ouverts.
  const facade = await demarrerDispatcheurMultiChub({ topologie, port: 0, silencieux: true });
  // Remplacer les deux cibles répliques de retail par nos deux serveurs réels r1/r2 (dans ciblesParChub ET poolsParChub).
  const retailReplicas = [
    { origin: r1.url, host: '127.0.0.1', port: r1.port, chubId: 'chub-retail#1', instanceIndex: 0, poolId: 'standard', tier: 'standard' },
    { origin: r2.url, host: '127.0.0.1', port: r2.port, chubId: 'chub-retail#2', instanceIndex: 1, poolId: 'standard', tier: 'standard' },
  ];
  facade.router.ciblesParChub.set('retail', retailReplicas);
  facade.router.poolsParChub.get('retail').byId.get('standard').replicas = retailReplicas;
  t.after(() => facade.close());

  // 1. Exemple de symétrie (Page 3) : Retail appelle J2 -> x-rjs-chub=retail, x-rjs-chub-id=chub-jambe2.
  const toJ2 = await fetch(`${facade.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-rjs-chub': 'retail' },
    body: JSON.stringify({ demande: 'CHUB.OPS.ETATS_OUTILS.VUE_360' }),
  });
  assert.equal(toJ2.status, 200);
  assert.equal(toJ2.headers.get('x-rjs-chub'), 'retail');
  assert.equal(toJ2.headers.get('x-rjs-chub-id'), 'chub-jambe2');
  assert.equal((await toJ2.json()).servedBy, 'jambe2');

  // 2. Retail appelle F_ -> x-rjs-moteur=financement, x-rjs-moteur-id=moteur-financement-retail.
  const toFRetail = await fetch(`${facade.url}/api/c/retail/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ demande: 'CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE' }),
  });
  assert.equal(toFRetail.status, 200);
  assert.equal(toFRetail.headers.get('x-rjs-chub'), 'retail');
  assert.equal(toFRetail.headers.get('x-rjs-moteur'), 'financement');
  assert.equal(toFRetail.headers.get('x-rjs-moteur-id'), 'moteur-financement-retail');
  assert.equal((await toFRetail.json()).servedBy, 'f-retail');

  // 3. Pile sans F_ exposé appelle CHUB.MOTEUR_FINANCEMENT.* -> 503 sans contacter f-principal ni sansf.
  const appelsFPAvant = fPrincipal.appels.length;
  const appelsSansFAvant = sansF.appels.length;
  const toSansF = await fetch(`${facade.url}/api/c/sansf/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ demande: 'CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE' }),
  });
  assert.equal(toSansF.status, 503);
  assert.equal((await toSansF.json()).error.code, 'MOTEUR_INACTIF');
  assert.equal(fPrincipal.appels.length, appelsFPAvant);
  assert.equal(sansF.appels.length, appelsSansFAvant);

  // 4. Ancienne route /api/ops/2iam/... -> J2 ; CHUB.2IAM.* -> pivot 2IAM actif.
  const old2iam = await fetch(`${facade.url}/api/ops/2iam/chubs`, { headers: { 'x-rjs-chub': 'retail' } });
  assert.equal(old2iam.status, 200);
  assert.equal(old2iam.headers.get('x-rjs-chub-id'), 'chub-jambe2');
  const pivot2iam = await fetch(`${facade.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-rjs-chub': 'retail' },
    body: JSON.stringify({ demande: 'CHUB.2IAM.CHUBS.LISTER' }),
  });
  assert.equal(pivot2iam.status, 200);
  assert.equal(pivot2iam.headers.get('x-rjs-moteur'), '2iam');
  assert.equal(pivot2iam.headers.get('x-rjs-moteur-id'), 'moteur-2iam');
  assert.equal(pivot2iam.headers.get('x-rjs-chub'), 'retail');

  // 5. CHUB inconnu -> 404 ; CHUB inactif -> 503 sans contacter aucune autre pile (demande, enter, SSE).
  const totalAvant = j1.appels.length + r1.appels.length + r2.appels.length + j2.appels.length + fPrincipal.appels.length;
  assert.equal((await fetch(`${facade.url}/api/c/inexistant/chub/demande`, { method: 'POST', body: '{}' })).status, 404);
  assert.equal((await fetch(`${facade.url}/api/c/dormant/enter?to=/famille`, { redirect: 'manual' })).status, 503);
  assert.equal((await fetch(`${facade.url}/api/c/dormant/chub/demande`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ demande: 'CHUB.OPS.ETATS_OUTILS.VUE_360' }) })).status, 503);
  assert.equal((await fetch(`${facade.url}/api/c/dormant/chub/flux`)).status, 503);
  const totalApres = j1.appels.length + r1.appels.length + r2.appels.length + j2.appels.length + fPrincipal.appels.length;
  assert.equal(totalApres, totalAvant, 'aucune pile ne doit être contactée pour un CHUB inconnu ou inactif');

  // 6. Affinité FNV-1a isolée : le cookie rjs_session_retail fixe toujours la même réplique ; rjs_session du principal n'influence pas retail.
  const ciblesSticky = new Set();
  for (let i = 0; i < 6; i += 1) {
    const res = await fetch(`${facade.url}/api/c/retail/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_principal_A; rjs_session_retail=tok_retail_fixe' },
      body: JSON.stringify({ demande: 'CHUB.CYCLE.ACTIF.LIRE' }),
    });
    ciblesSticky.add(res.headers.get('x-rjs-chub-id'));
  }
  assert.equal(ciblesSticky.size, 1);
  assert.match([...ciblesSticky][0], /^chub-retail#[12]$/);

  // Sans rjs_session_retail, rjs_session du principal ne force pas l'affinité -> tour de rôle touche les 2 répliques.
  const ciblesTour = new Set();
  for (let i = 0; i < 4; i += 1) {
    const res = await fetch(`${facade.url}/api/c/retail/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: 'rjs_session=tok_principal_fixe' },
      body: JSON.stringify({ demande: 'CHUB.CYCLE.ACTIF.LIRE' }),
    });
    ciblesTour.add(res.headers.get('x-rjs-chub-id'));
  }
  assert.equal(ciblesTour.size, 2, 'sans session retail, le tour de rôle alterne entre les 2 répliques');

  // 7. Flux SSE enrichi avec jambe, chub et chubId ; données non JSON conservées intactes.
  const sseAbort = new AbortController();
  const sseTimer = setTimeout(() => sseAbort.abort(), 3000);
  try {
    const sseRes = await fetch(`${facade.url}/api/c/retail/chub/flux`, { signal: sseAbort.signal });
    assert.equal(sseRes.status, 200);
    assert.equal(sseRes.headers.get('x-rjs-chub'), 'retail');
    const reader = sseRes.body.getReader();
    const decoder = new TextDecoder();
    let sseText = '';
    const sseDeadline = Date.now() + 3000;
    while (Date.now() < sseDeadline && (!sseText.includes('maj-retail') || !sseText.includes('maj-j2') || !sseText.includes('texte-brut-non-json'))) {
      const { done, value } = await reader.read();
      if (done) break;
      sseText += decoder.decode(value, { stream: true });
    }
    sseAbort.abort();
    await reader.cancel().catch(() => {});
    assert.match(sseText, /data: texte-brut-non-json/);
    const jsonLines = sseText.split('\n').filter((l) => l.startsWith('data: {')).map((l) => JSON.parse(l.slice(6)));
    const evtRetail = jsonLines.find((e) => e.event === 'maj-retail');
    const evtJ2 = jsonLines.find((e) => e.event === 'maj-j2');
    assert.ok(evtRetail && evtJ2);
    assert.equal(evtRetail.jambe, 'jambe1');
    assert.equal(evtRetail.chub, 'retail');
    assert.match(evtRetail.chubId, /^chub-retail#[12]$/);
    assert.equal(evtJ2.jambe, 'jambe2');
    assert.equal(evtJ2.chub, 'retail');
    assert.equal(evtJ2.chubId, 'chub-jambe2');
  } finally {
    clearTimeout(sseTimer);
  }

  // 8. Cohérence GET /api/topologie et GET /healthz (chubStacks + configuredReplicas + replicas).
  const topoRes = await (await fetch(`${facade.url}/api/topologie`)).json();
  assert.deepEqual(topoRes.chubStacks, topologiePublique(topologie).chubStacks);
  const hzRes = await fetch(`${facade.url}/healthz`);
  assert.equal(hzRes.status, 200);
  const hz = await hzRes.json();
  assert.equal(hz.status, 'ok');
  assert.equal(hz.chubStacks.length, 4);
  const retailHz = hz.chubStacks.find((s) => s.id === 'retail');
  assert.equal(retailHz.configuredReplicas, 2);
  assert.equal(retailHz.replicas.length, 2);
  assert.equal(retailHz.financing.moteurId, 'moteur-financement-retail');
  assert.equal(retailHz.financing.ok, true);

  // 9. Concurrence : 48 appels simultanés sans perte ni croisement de contexte.
  const calls = Array.from({ length: 48 }, (_, idx) => {
    const mode = idx % 4;
    if (mode === 0) {
      return fetch(`${facade.url}/api/c/principal/chub/demande`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ demande: 'CHUB.CYCLE.ACTIF.LIRE', entree: { idx } }),
      }).then(async (r) => ({ mode, status: r.status, chub: r.headers.get('x-rjs-chub'), chubId: r.headers.get('x-rjs-chub-id'), body: await r.json() }));
    }
    if (mode === 1) {
      return fetch(`${facade.url}/api/c/retail/chub/demande`, {
        method: 'POST', headers: { 'content-type': 'application/json', cookie: `rjs_session_retail=u_${idx}` }, body: JSON.stringify({ demande: 'CHUB.CYCLE.ACTIF.LIRE', entree: { idx } }),
      }).then(async (r) => ({ mode, status: r.status, chub: r.headers.get('x-rjs-chub'), chubId: r.headers.get('x-rjs-chub-id'), body: await r.json() }));
    }
    if (mode === 2) {
      return fetch(`${facade.url}/api/chub/demande`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-rjs-chub': 'retail' }, body: JSON.stringify({ demande: 'CHUB.OPS.ETATS_OUTILS.VUE_360', entree: { idx } }),
      }).then(async (r) => ({ mode, status: r.status, chub: r.headers.get('x-rjs-chub'), chubId: r.headers.get('x-rjs-chub-id'), body: await r.json() }));
    }
    return fetch(`${facade.url}/api/c/retail/chub/demande`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ demande: 'CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE', entree: { idx } }),
    }).then(async (r) => ({ mode, status: r.status, chub: r.headers.get('x-rjs-chub'), moteurId: r.headers.get('x-rjs-moteur-id'), body: await r.json() }));
  });
  const results = await Promise.all(calls);
  assert.equal(results.length, 48);
  for (const r of results) {
    assert.equal(r.status, 200);
    if (r.mode === 0) { assert.equal(r.chub, 'principal'); assert.equal(r.chubId, 'chub-jambe1'); assert.equal(r.body.servedBy, 'principal'); }
    if (r.mode === 1) { assert.equal(r.chub, 'retail'); assert.match(r.chubId, /^chub-retail#[12]$/); assert.match(r.body.servedBy, /^retail#[12]$/); }
    if (r.mode === 2) { assert.equal(r.chub, 'retail'); assert.equal(r.chubId, 'chub-jambe2'); assert.equal(r.body.servedBy, 'jambe2'); }
    if (r.mode === 3) { assert.equal(r.chub, 'retail'); assert.equal(r.moteurId, 'moteur-financement-retail'); assert.equal(r.body.servedBy, 'f-retail'); }
  }
});

test('Façade nominale · 4 services sondés (principal + F_ + J2 + 2IAM) et 503 dégradé avec jambe2.ok=true', async (t) => {
  const j1 = await lancerEchoUpstream(t, { id: 'principal', chubId: 'chub-jambe1' });
  const j2 = await lancerEchoUpstream(t, { id: 'jambe2', chubId: 'chub-jambe2' });
  const f1 = await lancerEchoUpstream(t, { id: 'f1', moteurId: 'moteur-financement' });
  const m2 = await lancerEchoUpstream(t, { id: '2iam', moteurId: 'moteur-2iam' });
  const { topologie } = validerTopologie({
    mode: 'bi-jambe',
    jambe1: { actif: true, port: j1.port, url: j1.url },
    jambe2: { actif: true, port: j2.port, url: j2.url },
    moteursAutonomes: {
      '2iam': { actif: true, port: m2.port, url: m2.url },
      financement: { actif: true, port: f1.port, url: f1.url },
    },
  });
  const facade = await demarrerDispatcheurMultiChub({ topologie, port: 0, silencieux: true });
  t.after(() => facade.close());

  const hz1 = await (await fetch(`${facade.url}/healthz`)).json();
  assert.deepEqual([hz1.status, hz1.upstreams, hz1.healthy], ['ok', 4, 4]);

  // Arrêt de J1 seul : /healthz passe en 503 degraded mais jambe2.ok reste true.
  j1.server.closeAllConnections();
  await new Promise((r) => j1.server.close(r));
  const res2 = await fetch(`${facade.url}/healthz`);
  const hz2 = await res2.json();
  assert.equal(res2.status, 503);
  assert.equal(hz2.status, 'degraded');
  assert.equal(hz2.jambe2.ok, true);
  assert.equal(hz2.chubStacks[0].ok, false);
});
