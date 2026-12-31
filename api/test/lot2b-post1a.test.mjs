// Tests dédiés Micro-vague 2B-1 (Lot2B Post-1A) — Durcissement #19, #17 et #13b :
//   - #19 : comparaison en temps constant (SHA-256 + timingSafeEqual) sur GET /metrics ;
//   - #17 : HTTP 413 sans ECONNRESET (drainage borné) + SOCLE_BODY_LIMIT sur pivot-serveur-http & dispatcheur-bi-chub
//           (y compris /api/j1/chub/telecharger et /api/j2/chub/telecharger) + fermeture propre keepAlive Agent ;
//   - #13b : validation complète avant toute écriture dans CHUB.MOTEUR_FINANCEMENT.ENTREES.ALIMENTER (zéro écriture partielle).
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import test from 'node:test';
import pg from 'pg';
import { createSessions } from '../../m_moteur/api/m_services/m_auth.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { demarrerDispatcheurBiChub } from '../../scripts/dispatcheur-bi-chub.mjs';
import { demarrerServeurFinancement } from '../../scripts/serveur-financement.mjs';
import {
  createIdentityDirectory,
  createIdentityResponder,
  engineIdentityDirectory,
  httpIdentitySource,
} from '../../shared/exploitation/identity-directory.mjs';
import { validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
import { DESCRIPTEUR_MOTEUR_FINANCEMENT } from '../../shared/moteurs-autonomes/adaptateur-financement.mjs';
import { demarrerServiceMoteurAutonome } from '../../shared/moteurs-autonomes/pivot-serveur-http.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS;
const qi = (s) => `"${String(s).replaceAll('"', '""')}"`;

function creerSocleMinimal() {
  return {
    moteursSecondaires: {},
    runtime: {},
    modules: {},
    registry: {
      modules: new Map(),
      extensions: () => [],
    },
    store: {
      engine: { constructor: { id: 'mem-test' } },
      parts: new Map(),
      metrics: () => ({ loadedPartitions: 0, maxPartitions: 10, stats: { commits: 0, retries: 0, evictions: 0 } }),
    },
    routesOf: () => [],
  };
}

function creerDescripteurPivotMinimal(onExec = null) {
  return {
    id: 'pivot-test-2b1',
    moteurId: 'moteur-pivot-test-2b1',
    nom: 'Moteur Pivot Test 2B-1',
    version: '1.0.0',
    schemaDefaut: null,
    portDefaut: 3499,
    domaine: 'moteur-test',
    demandes: {
      'CHUB.TEST2B1.ECHO': { effet: 'lecture', publique: true },
      'CHUB.TEST2B1.PRIVE': { effet: 'lecture' },
    },
    async monter() {
      return {
        version: '1.0.0',
        schema: null,
        async verifierSante() { return { ok: true }; },
        async executerDemande(demande, entree, ctx) {
          if (onExec) return onExec(demande, entree, ctx);
          return { donnees: { demande, size: JSON.stringify(entree ?? {}).length, userId: ctx.userId, admin: ctx.administrateur } };
        },
        async fermer() {},
      };
    },
  };
}

// ============================================================================
// #19 — Comparaison temps constant sur GET /metrics
// ============================================================================

test('#19 · GET /metrics compare SOCLE_METRICS_TOKEN en temps constant (longueurs diverses, UTF-8, zéro RangeError)', async (t) => {
  const prevMetricsToken = process.env.SOCLE_METRICS_TOKEN;
  const secretToken = `metrics-secret-${randomBytes(24).toString('hex')}`;
  process.env.SOCLE_METRICS_TOKEN = secretToken;

  const handler = createHttpHandler(creerSocleMinimal(), {
    authMode: 'required',
    sessionSecret: randomBytes(32).toString('hex'),
  });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(() => r()));
    if (prevMetricsToken === undefined) delete process.env.SOCLE_METRICS_TOKEN;
    else process.env.SOCLE_METRICS_TOKEN = prevMetricsToken;
  });

  // 1. Sans en-tête Authorization → 401
  const noAuth = await fetch(`${base}/metrics`);
  assert.equal(noAuth.status, 401);
  await noAuth.arrayBuffer();

  // 2. Mauvais tokens de longueurs différentes (plus court, plus long, même longueur, Latin-1 multi-octets UTF-8) → 401 sans 500/RangeError
  const wrongTokens = [
    'x',
    secretToken.slice(0, -1),
    `${secretToken}X`,
    'z'.repeat(secretToken.length * 3),
    `${secretToken.slice(0, -1)}${secretToken.endsWith('0') ? '1' : '0'}`,
    'cle-metriques-eau-a-verifier-123456789',
  ];
  for (const bad of wrongTokens) {
    const res = await fetch(`${base}/metrics`, { headers: { authorization: `Bearer ${bad}` } });
    assert.equal(res.status, 401, `mauvais jeton (${bad.length} chars) doit renvoyer 401 et non 500`);
    const payload = await res.json();
    assert.equal(payload.error.code, 'AUTH_REQUIRED');
  }

  // 2b. Test direct du handler avec caractères Unicode hors Latin-1 (ex. emoji multi-octets UTF-8) → 401, zéro RangeError
  let directStatus = null;
  let directBody = '';
  const fakeRes = {
    setHeader() {},
    writeHead(status) { directStatus = status; },
    end(chunk) { if (chunk) directBody += String(chunk); },
  };
  await handler(
    { method: 'GET', url: '/metrics', headers: { host: '127.0.0.1', authorization: 'Bearer clé-métriques-🔑-éàü' }, socket: { remoteAddress: '127.0.0.1' } },
    fakeRes,
  );
  assert.equal(directStatus, 401);
  assert.equal(JSON.parse(directBody).error.code, 'AUTH_REQUIRED');

  // 3. Bon token → 200 Prometheus text/plain
  const ok = await fetch(`${base}/metrics`, { headers: { authorization: `Bearer ${secretToken}` } });
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('content-type') ?? '', /^text\/plain/);
  const text = await ok.text();
  assert.match(text, /rjs_http_requests_total/);
});

// ============================================================================
// #17 — HTTP 413 sans ECONNRESET & respect SOCLE_BODY_LIMIT (Pivot + Dispatcheur)
// ============================================================================

test('#17 · pivot-serveur-http renvoie un HTTP 413 propre (zéro ECONNRESET) et respecte SOCLE_BODY_LIMIT', async (t) => {
  const prevLimit = process.env.SOCLE_BODY_LIMIT;
  process.env.SOCLE_BODY_LIMIT = '1024';

  const srv = await demarrerServiceMoteurAutonome({
    descripteur: creerDescripteurPivotMinimal(),
    port: 0,
    host: '127.0.0.1',
    authMode: 'local',
    silencieux: true,
  });

  t.after(async () => {
    await srv.close();
    if (prevLimit === undefined) delete process.env.SOCLE_BODY_LIMIT;
    else process.env.SOCLE_BODY_LIMIT = prevLimit;
  });

  // 1. Gros corps avec Content-Length (250 Ko et 2 Mo) → 413 propre, jamais ECONNRESET / EPIPE
  for (const repeatLen of [250_000, 2_000_000]) {
    const bigBody = JSON.stringify({ demande: 'CHUB.TEST2B1.ECHO', entree: { pad: 'a'.repeat(repeatLen) } });
    const res = await fetch(`${srv.url}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: bigBody,
    });
    assert.equal(res.status, 413, `corps ${repeatLen} octets doit renvoyer 413 sans ECONNRESET`);
    const body = await res.json();
    assert.equal(body.error.code, 'BODY_TOO_LARGE');
  }

  // 2. Flux chunked sans Content-Length dépassant la limite → 413 propre
  const stream = new ReadableStream({
    start(ctrl) {
      ctrl.enqueue(new TextEncoder().encode('{"demande":"CHUB.TEST2B1.ECHO","entree":{"pad":"'));
      for (let i = 0; i < 30; i += 1) ctrl.enqueue(new Uint8Array(8192).fill(97));
      ctrl.enqueue(new TextEncoder().encode('"}}'));
      ctrl.close();
    },
  });
  const chunkedRes = await fetch(`${srv.url}/api/chub/demande`, {
    method: 'POST',
    duplex: 'half',
    headers: { 'content-type': 'application/json' },
    body: stream,
  });
  assert.equal(chunkedRes.status, 413);
  assert.equal((await chunkedRes.json()).error.code, 'BODY_TOO_LARGE');

  // 3. Une requête conforme immédiatement après passe en 200
  const smallRes = await fetch(`${srv.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ demande: 'CHUB.TEST2B1.ECHO', entree: { ok: true } }),
  });
  assert.equal(smallRes.status, 200);
  await smallRes.json();

  // 4. Augmentation dynamique de SOCLE_BODY_LIMIT : un corps de ~2 Ko est accepté
  process.env.SOCLE_BODY_LIMIT = '4096';
  const mediumRes = await fetch(`${srv.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ demande: 'CHUB.TEST2B1.ECHO', entree: { pad: 'b'.repeat(2048) } }),
  });
  assert.equal(mediumRes.status, 200);
  await mediumRes.json();
});

test('#17 · dispatcheur-bi-chub renvoie 413 sans ECONNRESET, respecte SOCLE_BODY_LIMIT et couvre /api/j{1,2}/chub/telecharger', async (t) => {
  const prevLimit = process.env.SOCLE_BODY_LIMIT;
  process.env.SOCLE_BODY_LIMIT = '1024';

  const hits = { j1: [], j2: [] };
  const makeUpstream = (tag) => createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      hits[tag].push({ method: req.method, url: req.url, bytes: Buffer.concat(chunks).length });
      if (req.url === '/api/chub/telecharger') {
        res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8', 'x-upstream-tag': tag });
        res.end(`tag,bytes\n${tag},${Buffer.concat(chunks).length}\n`);
        return;
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, tag, path: req.url, bytes: Buffer.concat(chunks).length }));
    });
  });

  const up1 = makeUpstream('j1');
  const up2 = makeUpstream('j2');
  await Promise.all([
    new Promise((r) => up1.listen(0, '127.0.0.1', r)),
    new Promise((r) => up2.listen(0, '127.0.0.1', r)),
  ]);
  const p1 = up1.address().port;
  const p2 = up2.address().port;

  const { ok, erreurs, topologie } = validerTopologie({
    mode: 'bi-jambe',
    jambe1: { actif: true, port: p1, url: `http://127.0.0.1:${p1}` },
    jambe2: { actif: true, port: p2, url: `http://127.0.0.1:${p2}` },
  });
  assert.equal(ok, true, erreurs.join('; '));

  const gw = await demarrerDispatcheurBiChub({ topologie, port: 0, host: '127.0.0.1', silencieux: true });

  t.after(async () => {
    await gw.close();
    up1.closeAllConnections?.();
    up2.closeAllConnections?.();
    await Promise.all([
      new Promise((r) => up1.close(() => r())),
      new Promise((r) => up2.close(() => r())),
    ]);
    if (prevLimit === undefined) delete process.env.SOCLE_BODY_LIMIT;
    else process.env.SOCLE_BODY_LIMIT = prevLimit;
  });

  // 1. Les 6 routes enveloppe CHUB (dont /api/j1/chub/telecharger et /api/j2/chub/telecharger) rejettent > 1024 o en 413 propre
  const bigBody = JSON.stringify({ demande: 'CHUB.OM.EXPORT.CSV', entree: { pad: 'x'.repeat(250_000) } });
  const endpoints = [
    '/api/chub/demande',
    '/api/chub/telecharger',
    '/api/j1/chub/demande',
    '/api/j2/chub/demande',
    '/api/j1/chub/telecharger',
    '/api/j2/chub/telecharger',
  ];
  for (const ep of endpoints) {
    const res = await fetch(`${gw.url}${ep}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: bigBody,
    });
    assert.equal(res.status, 413, `${ep} doit renvoyer 413 sans ECONNRESET`);
    const body = await res.json();
    assert.equal(body.error.code, 'BODY_TOO_LARGE');
  }
  assert.equal(hits.j1.length, 0, 'un 413 bloqué par le dispatcheur ne doit pas atteindre J1');
  assert.equal(hits.j2.length, 0, 'un 413 bloqué par le dispatcheur ne doit pas atteindre J2');

  // 2. Flux chunked sans Content-Length sur /api/j1/chub/telecharger → 413 propre
  const chunked = new ReadableStream({
    start(ctrl) {
      ctrl.enqueue(new TextEncoder().encode('{"demande":"CHUB.OM.EXPORT.CSV","entree":{"pad":"'));
      for (let i = 0; i < 20; i += 1) ctrl.enqueue(new Uint8Array(8192).fill(120));
      ctrl.enqueue(new TextEncoder().encode('"}}'));
      ctrl.close();
    },
  });
  const chunkedRes = await fetch(`${gw.url}/api/j1/chub/telecharger`, {
    method: 'POST',
    duplex: 'half',
    headers: { 'content-type': 'application/json' },
    body: chunked,
  });
  assert.equal(chunkedRes.status, 413);
  assert.equal((await chunkedRes.json()).error.code, 'BODY_TOO_LARGE');

  // 3. Petits corps valides sur /api/j1/chub/telecharger et /api/j2/chub/telecharger → relayés en 200 vers la bonne jambe
  const okJ1 = await fetch(`${gw.url}/api/j1/chub/telecharger`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ demande: 'CHUB.OM.EXPORT.CSV', entree: { file: 'users.csv' } }),
  });
  assert.equal(okJ1.status, 200);
  assert.equal(okJ1.headers.get('x-rjs-jambe'), 'jambe1');
  assert.match(await okJ1.text(), /^tag,bytes\nj1,/);

  const okJ2 = await fetch(`${gw.url}/api/j2/chub/telecharger`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ demande: 'CHUB.OPS.EXPORT', entree: {} }),
  });
  assert.equal(okJ2.status, 200);
  assert.equal(okJ2.headers.get('x-rjs-jambe'), 'jambe2');
  assert.match(await okJ2.text(), /^tag,bytes\nj2,/);

  // 4. Respect de SOCLE_BODY_LIMIT relevé : 3 Ko passe désormais sur /api/j1/chub/telecharger
  process.env.SOCLE_BODY_LIMIT = '8192';
  const medJ1 = await fetch(`${gw.url}/api/j1/chub/telecharger`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ demande: 'CHUB.OM.EXPORT.CSV', entree: { pad: 'y'.repeat(3000) } }),
  });
  assert.equal(medJ1.status, 200);
  await medJ1.text();
});

// ============================================================================
// #17 — Fermeture propre des agents keepAlive d'engineIdentityDirectory / Pivot
// ============================================================================

test('#17 · fermeture propre des agents keepAlive (httpIdentitySource, engineIdentityDirectory, pivot-serveur-http)', async (t) => {
  const secret = randomBytes(32).toString('hex');
  const chub = { id: 'principal', principal: true, active: true, replicas: 1, keepRoles: true, url: '' };
  const account = {
    user: { id: 'usr_ka', label: 'KeepAlive User', userType: 'individuel', fictitious: false },
    credential: { login: 'ka@rjs.local', role: 'admin', sessionsFrom: 0, revokedSessions: {} },
  };
  const respond = createIdentityResponder({
    chub,
    secret,
    source: { find: async (id) => (id === 'usr_ka' ? account : null) },
  });
  const idServer = createServer(async (req, res) => {
    if (!(await respond(req, res))) {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((r) => idServer.listen(0, '127.0.0.1', r));
  const idUrl = `http://127.0.0.1:${idServer.address().port}`;
  chub.url = idUrl;

  t.after(async () => {
    idServer.closeAllConnections?.();
    await new Promise((r) => idServer.close(() => r()));
  });

  // 1. httpIdentitySource garde un socket keepAlive puis le détruit proprement sur close()
  const src = httpIdentitySource({ chub, urls: [idUrl], secret });
  const found = await src.find('usr_ka');
  assert.equal(found.user.id, 'usr_ka');
  const socketsBefore = [...Object.values(src.agent.freeSockets).flat(), ...Object.values(src.agent.sockets).flat()];
  assert.ok(socketsBefore.length >= 1, 'un socket keepAlive doit être actif dans le pool avant close()');
  const closedAll = Promise.all(socketsBefore.map((s) => (s.closed ? Promise.resolve() : new Promise((r) => s.once('close', r)))));
  src.close();
  src.close(); // idempotent
  assert.ok(socketsBefore.every((s) => s.destroyed), 'tous les sockets keepAlive doivent être détruits dès close()');
  await closedAll;
  assert.equal(Object.keys(src.agent.freeSockets).length, 0, 'aucun freeSocket ne doit subsister après close()');
  assert.equal(Object.keys(src.agent.sockets).length, 0, 'aucun socket actif ne doit subsister après close()');

  // 2. engineIdentityDirectory + demarrerServiceMoteurAutonome ferment proprement l'annuaire et le hook onClose
  const dir = engineIdentityDirectory({ chubs: [chub], secret, shared: true });
  assert.ok(dir);
  let dirCloseCalls = 0;
  let onCloseCalls = 0;
  const origDirClose = dir.close.bind(dir);
  const wrappedDir = {
    size: dir.size,
    find: (...args) => dir.find(...args),
    close() {
      dirCloseCalls += 1;
      return origDirClose();
    },
  };

  const sessions = createSessions({ secret });
  const srv = await demarrerServiceMoteurAutonome({
    descripteur: creerDescripteurPivotMinimal(),
    port: 0,
    host: '127.0.0.1',
    authMode: 'required',
    secret,
    annuaire: wrappedDir,
    onClose: () => { onCloseCalls += 1; },
    silencieux: true,
  });

  const authRes = await fetch(`${srv.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: `rjs_session=${sessions.issue('usr_ka')}` },
    body: JSON.stringify({ demande: 'CHUB.TEST2B1.PRIVE', entree: {} }),
  });
  assert.equal(authRes.status, 200);
  const authBody = await authRes.json();
  assert.equal(authBody.donnees.admin, true);

  await srv.close();
  await srv.close(); // idempotent
  assert.equal(dirCloseCalls, 1, 'annuaire.close() doit être appelé une fois lors de srv.close()');
  assert.equal(onCloseCalls, 1, 'le hook onClose doit être appelé une fois lors de srv.close()');

  // 3. Si server.listen échoue au démarrage (port déjà occupé), annuaire.close() et onClose() sont aussi appelés
  const occupied = createServer();
  await new Promise((r) => occupied.listen(0, '127.0.0.1', r));
  const busyPort = occupied.address().port;
  let failedCloseCalls = 0;
  let failedOnCloseCalls = 0;
  try {
    await assert.rejects(
      () => demarrerServiceMoteurAutonome({
        descripteur: creerDescripteurPivotMinimal(),
        port: busyPort,
        host: '127.0.0.1',
        authMode: 'local',
        annuaire: {
          find: async () => ({ found: null, unavailable: [] }),
          close: () => { failedCloseCalls += 1; },
        },
        onClose: () => { failedOnCloseCalls += 1; },
        silencieux: true,
      }),
      /EADDRINUSE/,
    );
    assert.equal(failedCloseCalls, 1, 'annuaire.close() doit être appelé si server.listen échoue');
    assert.equal(failedOnCloseCalls, 1, 'onClose() doit être appelé si server.listen échoue');
  } finally {
    await new Promise((r) => occupied.close(() => r()));
  }
});

// ============================================================================
// #13b — Validation complète avant toute écriture dans ENTREES.ALIMENTER
// ============================================================================

test('#13b · ENTREES.ALIMENTER rejette tout payload invalide ou non autorisé AVANT la moindre connexion/écriture SQL', async () => {
  let connectCalls = 0;
  const spyPool = {
    async connect() {
      connectCalls += 1;
      throw new Error('Aucune connexion/écriture SQL ne doit être tentée avant validation complète !');
    },
  };
  const instance = await DESCRIPTEUR_MOTEUR_FINANCEMENT.monter({
    pool: spyPool,
    schema: 'Financement_spy',
    config: { autoInstall: false },
  });

  const adminCtx = { userId: 'usr_admin', administrateur: true };
  const memberCtx = { userId: 'usr_member', administrateur: false };
  const unknownCtx = { userId: 'usr_unknown', administrateur: null };

  const validLink = { envelope_id: 'env_1', container_id: 'cnt_1' };
  const [firstFormulaKey, firstFormulaSpec] = Object.entries(instance.assembly.catalog.formulas)[0];
  const [secondFormulaKey] = Object.entries(instance.assembly.catalog.formulas)[1];

  const casRejetes = [
    [
      'boîte valide + boîte inconnue',
      { entries: { links: { rows: [validLink] }, inconnue: { rows: [{ a: 1 }] } } },
      adminCtx, 400, 'VALIDATION',
    ],
    [
      'boîte valide + colonne hors contrat dans la 2e boîte',
      { entries: { links: { rows: [validLink] }, movements: { rows: [{ id: 'm1', colonne_inconnue: 1 }] } } },
      adminCtx, 400, 'VALIDATION',
    ],
    [
      'boîte valide + type SQL invalide (amount_cents texte) dans la 2e boîte',
      {
        entries: {
          links: { rows: [validLink] },
          movements: {
            rows: [{
              id: 'm1', container_id: 'cnt_1', item_type: 'lot', item_id: 'l1',
              direction: 'charge', amount_cents: 'pas_entier', planned_amount_cents: 100,
              imputation_date: '2026-12-10', effective_date: '2026-12-10', settled: true,
            }],
          },
        },
      },
      adminCtx, 400, 'VALIDATION',
    ],
    [
      'boîte valide + date calendaire inexistante (2026-02-31) dans la 2e boîte',
      {
        entries: {
          links: { rows: [validLink] },
          movements: {
            rows: [{
              id: 'm1', container_id: 'cnt_1', item_type: 'lot', item_id: 'l1',
              direction: 'charge', amount_cents: 100, planned_amount_cents: 100,
              imputation_date: '2026-02-31', effective_date: '2026-12-10', settled: true,
            }],
          },
        },
      },
      adminCtx, 400, 'VALIDATION',
    ],
    [
      'boîte valide + réglage partagé (everyone: true) par un non-administrateur',
      { entries: { links: { rows: [validLink] } }, settings: { 'time.horizonDays': { value: 90, everyone: true } } },
      memberCtx, 403, 'FORBIDDEN',
    ],
    [
      'boîte valide + formule valide par un non-administrateur',
      { entries: { links: { rows: [validLink] } }, formulas: { [firstFormulaKey]: firstFormulaSpec.expression } },
      memberCtx, 403, 'FORBIDDEN',
    ],
    [
      'boîte valide + formule valide avec droits inconnus (CHUB muet)',
      { entries: { links: { rows: [validLink] } }, formulas: { [firstFormulaKey]: firstFormulaSpec.expression } },
      unknownCtx, 503, 'SERVICE_UNAVAILABLE',
    ],
    [
      'boîte valide + réglage valide + 2e réglage hors borne (time.horizonDays = 0)',
      {
        entries: { links: { rows: [validLink] } },
        settings: { 'envelopes.allowZeroAllocation': true, 'time.horizonDays': 0 },
      },
      adminCtx, 400, 'VALIDATION',
    ],
    [
      'boîte valide + réglage valide + formule #1 valide + formule #2 syntaxe invalide',
      {
        entries: { links: { rows: [validLink] } },
        settings: { 'time.horizonDays': 180 },
        formulas: { [firstFormulaKey]: firstFormulaSpec.expression, [secondFormulaKey]: 'allocation + $$$' },
      },
      adminCtx, 400, 'FORMULA_INVALID',
    ],
    [
      'boîte valide + formule avec variable inconnue',
      {
        entries: { links: { rows: [validLink] } },
        formulas: { [firstFormulaKey]: 'variable_inconnue + 1' },
      },
      adminCtx, 400, 'FORMULA_INVALID',
    ],
    [
      'boîte valide + clé de formule inconnue',
      {
        entries: { links: { rows: [validLink] } },
        formulas: { 'formule.inexistante': '1 + 1' },
      },
      adminCtx, 404, 'NOT_FOUND',
    ],
    [
      'mode mono-boîte (into) : ligne 1 valide + ligne 2 invalide',
      { into: 'links', rows: [validLink, { envelope_id: 'env_2', container_id: null }] },
      adminCtx, 400, 'VALIDATION',
    ],
    [
      'format tableau interdit sur entries / settings / formulas',
      { entries: [], settings: {} },
      adminCtx, 400, 'VALIDATION',
    ],
  ];

  for (const [label, entree, ctx, expectedStatus, expectedCode] of casRejetes) {
    await assert.rejects(
      () => instance.executerDemande('CHUB.MOTEUR_FINANCEMENT.ENTREES.ALIMENTER', entree, ctx),
      (err) => {
        assert.equal(err.status, expectedStatus, `${label} : statut attendu ${expectedStatus}, reçu ${err.status}`);
        assert.equal(err.code, expectedCode, `${label} : code attendu ${expectedCode}, reçu ${err.code}`);
        return true;
      },
      label,
    );
  }
  assert.equal(connectCalls, 0, 'Aucune connexion PostgreSQL ne doit avoir été ouverte sur aucun des rejets');
});

test('#13b · ENTREES.ALIMENTER bout-en-bout PostgreSQL : zéro écriture partielle en base sur rejet, écriture complète si valide', { skip: !PG_URL }, async (t) => {
  const secret = randomBytes(32).toString('hex');
  const sessions = createSessions({ secret });
  const schemaFin = `Financement_2b1_${randomUUID().replaceAll('-', '').slice(0, 10)}`;
  const pool = new pg.Pool({ connectionString: PG_URL, max: 4, options: '-c search_path=' });

  const annuaire = createIdentityDirectory([{
    chub: { id: 'principal', principal: true, keepRoles: true },
    async find(userId) {
      if (userId === 'usr_admin') {
        return { user: { id: userId, label: 'Admin' }, credential: { login: 'a@rjs.local', role: 'admin', sessionsFrom: 0, revokedSessions: {} } };
      }
      if (userId === 'usr_membre') {
        return { user: { id: userId, label: 'Membre' }, credential: { login: 'm@rjs.local', role: 'member', sessionsFrom: 0, revokedSessions: {} } };
      }
      return null;
    },
  }]);

  const srv = await demarrerServeurFinancement({
    pool,
    schema: schemaFin,
    port: 0,
    host: '127.0.0.1',
    authMode: 'required',
    secret,
    annuaire,
    autoInstall: true,
    silencieux: true,
  });

  t.after(async () => {
    await srv.close().catch(() => {});
    annuaire.close();
    await pool.query(`DROP SCHEMA IF EXISTS ${qi(schemaFin)} CASCADE`).catch(() => {});
    await pool.end().catch(() => {});
  });

  const appeler = async (userId, entree) => {
    const res = await fetch(`${srv.url}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: srv.url, cookie: `rjs_session=${sessions.issue(userId)}` },
      body: JSON.stringify({ demande: 'CHUB.MOTEUR_FINANCEMENT.ENTREES.ALIMENTER', entree }),
    });
    return { status: res.status, body: await res.json() };
  };
  const compter = async (table) => {
    const { rows: [r] } = await pool.query(`SELECT count(*)::int AS n FROM ${qi(schemaFin)}.${qi(table)}`);
    return r.n;
  };

  const [formule1, { expression: expr1 }] = Object.entries(srv.instance.assembly.catalog.formulas)[0];
  const [formule2] = Object.entries(srv.instance.assembly.catalog.formulas)[1];

  // 1. Membre non-admin : boîte valide + formule → 403 et 0 ligne écrite dans F_links / F_formula_values
  const rMembre = await appeler('usr_membre', {
    entries: { links: { rows: [{ envelope_id: 'env_ko', container_id: 'cnt_ko_1' }] } },
    formulas: { [formule1]: expr1 },
  });
  assert.equal(rMembre.status, 403);
  assert.equal(await compter('F_links'), 0);
  assert.equal(await compter('F_formula_values'), 0);

  // 2. Admin : boîte valide + réglage valide + formule #1 valide + formule #2 invalide → 400 et 0 ligne partout
  const rBadFormula = await appeler('usr_admin', {
    entries: { links: { rows: [{ envelope_id: 'env_ko', container_id: 'cnt_ko_2' }] } },
    settings: { 'time.horizonDays': 120 },
    formulas: { [formule1]: expr1, [formule2]: 'allocation + $$$' },
  });
  assert.equal(rBadFormula.status, 400);
  assert.equal(rBadFormula.body.error.code, 'FORMULA_INVALID');
  assert.equal(await compter('F_links'), 0);
  assert.equal(await compter('F_setting_values'), 0);
  assert.equal(await compter('F_setting_history'), 0);
  assert.equal(await compter('F_formula_values'), 0);

  // 3. Admin : boîte #1 valide + boîte #2 invalide (type SQL invalide) → 400 et 0 ligne dans F_links
  const rBadBox = await appeler('usr_admin', {
    entries: {
      links: { rows: [{ envelope_id: 'env_ko', container_id: 'cnt_ko_3' }] },
      items: { rows: [{ envelope_id: 'env_ko', item_type: 'lot', item_id: 'l1', share_cents: 'invalide' }] },
    },
  });
  assert.equal(rBadBox.status, 400);
  assert.equal(await compter('F_links'), 0);

  // 4. Admin : payload 100 % valide (boîte + réglage + formule) → 200 et tout est écrit proprement
  const rOk = await appeler('usr_admin', {
    entries: { links: { rows: [{ envelope_id: 'env_ok', container_id: 'cnt_ok' }] } },
    settings: { 'time.horizonDays': { value: 180, everyone: true } },
    formulas: { [formule1]: expr1 },
  });
  assert.equal(rOk.status, 200, JSON.stringify(rOk.body));
  assert.equal(await compter('F_links'), 1);
  assert.equal(await compter('F_setting_values'), 1);
  assert.equal(await compter('F_formula_values'), 1);
});
