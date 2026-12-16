// Couche HTTP : limites et en-têtes de sécurité, quelle que soit la route (rapport final du 26 novembre 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { BODY_LIMIT, createHttpHandler, SECURITY_HEADERS } from '../src/http.mjs';
import { makeSocle } from './helpers.mjs';

async function serve() {
  const { socle, dataFile } = await makeSocle();
  const server = createServer(createHttpHandler(socle, { dataFile, authMode: 'local' }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, close: async () => { server.close(); await socle.close(); } };
}

test('http · en-têtes de sécurité sur une réponse, une erreur et une route inconnue', async () => {
  const { base, close } = await serve();
  try {
    for (const path of ['/api/users', '/api/route-inconnue']) {
      const res = await fetch(base + path);
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) assert.equal(res.headers.get(name), value, `${path} : ${name}`);
      await res.arrayBuffer();
    }
  } finally {
    await close();
  }
});

test('http · un corps au-delà de la limite est refusé (413) sans être lu en entier', async () => {
  const { base, close } = await serve();
  try {
    const big = JSON.stringify({ label: 'x'.repeat(BODY_LIMIT + 10) });
    const res = await fetch(base + '/api/users', { method: 'POST', headers: { 'content-type': 'application/json' }, body: big });
    assert.equal(res.status, 413);
    assert.equal((await res.json()).error.code, 'PAYLOAD_TOO_LARGE');
    const ok = await fetch(base + '/api/users', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.notEqual(ok.status, 413, 'un petit corps passe toujours');
    await ok.arrayBuffer();
  } finally {
    await close();
  }
});

// Faiblesse n° 1 du rapport « architecture et faiblesses » : une page d'un autre site ne doit rien pouvoir écrire.
async function serveRecette(authMode = 'local') {
  const { socle, dataFile } = await makeSocle();
  socle.config = { recetteReset: true };
  const server = createServer(createHttpHandler(socle, { dataFile, authMode }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  return { base: `http://127.0.0.1:${port}`, port, socle, close: async () => { server.close(); await socle.close(); } };
}

/** Requête brute (fetch impose son propre Host) : méthode, chemin, en-têtes, corps. */
async function raw(port, method, path, headers = {}, body = '') {
  const { request } = await import('node:http');
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, method, path, headers: { 'content-length': Buffer.byteLength(body), ...headers } }, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, body: data ? JSON.parse(data) : null }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

test('http · une page d’un autre site ne peut ni remettre la recette à zéro ni écrire (Origin, Sec-Fetch-Site, type)', async () => {
  const { port, close } = await serveRecette();
  try {
    const host = `127.0.0.1:${port}`;
    const evil = await raw(port, 'POST', '/api/_recette/reset', { host, origin: 'https://evil.example', 'content-type': 'text/plain' });
    assert.equal(evil.status, 403);
    const cross = await raw(port, 'POST', '/api/_recette/reset', { host, 'sec-fetch-site': 'cross-site' });
    assert.equal(cross.status, 403);
    const opaque = await raw(port, 'POST', '/api/_recette/reset', { host, origin: 'null' });
    assert.equal(opaque.status, 403);
    const plain = await raw(port, 'POST', '/api/users', { host, 'content-type': 'text/plain' }, '{"label":"x"}');
    assert.equal(plain.status, 415);
    const form = await raw(port, 'POST', '/api/users', { host, 'content-type': 'application/x-www-form-urlencoded' }, 'label=x');
    assert.equal(form.status, 415);
    // Le site lui-même (même origine) et les scripts du poste (sans Origin) passent.
    const same = await raw(port, 'POST', '/api/_recette/reset', { host, origin: `http://${host}`, 'content-type': 'application/json' });
    assert.equal(same.status, 200);
    const script = await raw(port, 'POST', '/api/_recette/reset', { host, 'content-type': 'application/json' });
    assert.equal(script.status, 200);
  } finally {
    await close();
  }
});

test('http · mode local : un nom d’hôte étranger (DNS rebinding) est refusé, même en lecture', async () => {
  const { port, close } = await serveRecette();
  try {
    assert.equal((await raw(port, 'GET', '/api/users', { host: `evil.example:${port}` })).status, 403);
    assert.equal((await raw(port, 'GET', '/api/users', { host: `localhost:${port}` })).status, 200);
  } finally {
    await close();
  }
});

test('http · point de santé ouvert sans connexion, sans aucune donnée', async () => {
  const { socle, dataFile } = await makeSocle();
  const server = createServer(createHttpHandler(socle, { dataFile, authMode: 'required' }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok', engine: 'sqlite', auth: 'required' });
  } finally {
    server.close();
    await socle.close();
  }
});

test('http · annuaire paginé : une page de users et le total, sans charger les autres partitions', async () => {
  const { socle, dataFile } = await makeSocle();
  const { camille } = await import('./helpers.mjs');
  for (let i = 0; i < 5; i += 1) await camille(socle, { label: `User ${i}` });
  const server = createServer(createHttpHandler(socle, { dataFile, authMode: 'local' }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const page = await (await fetch(`${base}/api/users?limit=2&offset=1`)).json();
    assert.deepEqual([page.total, page.offset, page.limit, page.users.map((u) => u.label)], [5, 1, 2, ['User 1', 'User 2']]);
    assert.equal((await (await fetch(`${base}/api/users`)).json()).length, 5, 'sans paramètre : tout l’annuaire, comme avant');
  } finally {
    server.close();
    await socle.close();
  }
});

test('http · SSE résiste à un client mort lors de announce() et applique les plafonds par user et global', async () => {
  const { socle, dataFile } = await makeSocle();
  const handler = createHttpHandler(socle, { dataFile, authMode: 'local', maxSsePerUser: 2, maxSse: 3 });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const aborts = [];
  const openStream = async (query = '') => {
    const ac = new AbortController();
    aborts.push(ac);
    const res = await fetch(`${base}/api/changes${query}`, { signal: ac.signal });
    const reader = res.status === 200 ? res.body.getReader() : null;
    if (reader) await reader.read(); // event: ready
    return { res, reader, ac };
  };
  try {
    // 1. Socket mort simulé via appel direct au handler
    let writes = 0;
    const fakeReq = { method: 'GET', url: '/api/changes', headers: { host: '127.0.0.1' }, on() {} };
    const fakeRes = {
      setHeader() {},
      writeHead() {},
      write() { writes += 1; if (writes > 1) throw new Error('EPIPE'); },
      end() {},
    };
    await handler(fakeReq, fakeRes);
    const created = await fetch(`${base}/api/users`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ requestKey: 'sse-dead-1', label: 'Alice', userType: 'individuel', openingStock: 0 }),
    });
    assert.equal(created.status, 201, 'une socket SSE morte ne doit jamais faire échouer une écriture en 500');
    await created.arrayBuffer();

    // 2. Plafond par user (2) : le 3e flux pour usr_a évince le 1er, sans bloquer
    const s1 = await openStream('?user=usr_a');
    const s2 = await openStream('?user=usr_a');
    const s3 = await openStream('?user=usr_a');
    assert.equal(s3.res.status, 200);
    const evicted = await s1.reader.read();
    assert.equal(evicted.done, true, 'le flux le plus ancien du même user est fermé lors du dépassement');

    // 3. Plafond global (3) : 2 flux usr_a + 1 flux usr_b = 3 → le 4e (usr_c) est refusé en 503
    const s4 = await openStream('?user=usr_b');
    assert.equal(s4.res.status, 200);
    const over = await fetch(`${base}/api/changes?user=usr_c`);
    assert.equal(over.status, 503);
    assert.equal((await over.json()).error.code, 'TOO_MANY_STREAMS');
    void s2;
  } finally {
    for (const ac of aborts) ac.abort();
    await handler.close();
    server.close();
    await socle.close();
  }
});

test('sécurité REV-01/02 · SEC-01 LRU préservé, SEC-02 navigation admin, SEC-03 RBAC historique, SEC-04 XFF hops, SEC-06 idempotence & 400', async () => {
  const { clientAddress, cookieOf } = await import('../src/socle/auth.mjs');
  const { familleDeLaRoute } = await import('../src/socle/droits-reglages.mjs');
  // SEC-04 : double proxy (Caddy/nginx → site-server.mjs → API)
  const fakeReq = (remote, xff) => ({ socket: { remoteAddress: remote }, headers: { 'x-forwarded-for': xff } });
  assert.equal(clientAddress(fakeReq('127.0.0.1', '203.0.113.42, 127.0.0.1'), { SOCLE_TRUST_PROXY: '1' }), '203.0.113.42');
  assert.equal(clientAddress(fakeReq('10.0.0.9', '1.1.1.1, 203.0.113.99, 10.0.0.2'), { SOCLE_TRUST_PROXY: '1', SOCLE_TRUSTED_HOPS: '2' }), '203.0.113.99');
  assert.equal(cookieOf('rjs_session=%E0%A4%A', 'rjs_session'), null, 'cookie mal encodé ne plante pas');

  // SEC-03 : routes /saisies et /sources recatégorisées
  assert.deepEqual(familleDeLaRoute('GET', '/api/admin/reglages/saisies'), { famille: 'calculs', niveau: 'voir' });
  assert.deepEqual(familleDeLaRoute('GET', '/api/admin/reglages/sources'), { famille: 'vocabulaire', niveau: 'voir' });

  const { socle, dataFile } = await makeSocle();
  const handler = createHttpHandler(socle, { dataFile, authMode: 'required' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const reqJson = async (method, path, body, cookie) => {
    const res = await fetch(base + path, {
      method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(cookie ? { cookie } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const text = await res.text();
    return { status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0] ?? null, body: text ? JSON.parse(text) : null };
  };
  try {
    // SEC-01 : GET /api/users/types (anonyme) ne bascule pas le store en fullMode
    const types = await reqJson('GET', '/api/users/types');
    assert.equal(types.status, 200);
    assert.equal(socle.store.fullMode, false, 'GET /api/users/types ne doit pas désactiver le cache LRU (fullMode)');

    // SEC-06 : rejeu d'inscription avec même requestKey → 200 replayed: true (pas 409 UNIQUENESS_VIOLATION)
    const regPayload = { requestKey: 'reg-idemp-rev02', label: 'Alice', userType: 'individuel', openingStock: 0, email: 'alice@example.test', password: 'Password1234!' };
    const r1 = await reqJson('POST', '/api/auth/register', regPayload);
    assert.equal(r1.status, 201);
    assert.equal(r1.body.replayed, false);
    const r2 = await reqJson('POST', '/api/auth/register', regPayload);
    assert.equal(r2.status, 200, 'rejeu idempotent de register doit renvoyer 200');
    assert.equal(r2.body.replayed, true);
    assert.equal(r2.body.userId, r1.body.userId);

    // BUG-01 : un rejeu d'inscription avec un mauvais mot de passe est refusé (401, pas de cookie de session)
    const r2Wrong = await reqJson('POST', '/api/auth/register', { ...regPayload, password: 'WrongPassword999!' });
    assert.equal(r2Wrong.status, 401, 'rejeu register avec mauvais mot de passe doit renvoyer 401');
    assert.equal(r2Wrong.cookie, null, 'aucun cookie de session ne doit être émis sur rejeu invalide');

    // Promouvoir Alice en admin (dans sa partition, sans déclencher fullMode) et créer Bob (membre)
    const [aliceCred] = await socle.store.findBy('credentials', 'login', 'alice@example.test', { unique: true });
    await socle.store.mutate((draft) => { draft.credentials[aliceCred.id].role = 'admin'; draft.credentials[aliceCred.id].revision += 1; return { value: null }; }, { partition: r1.body.userId });
    const adminLogin = await reqJson('POST', '/api/auth/login', { email: 'alice@example.test', password: 'Password1234!' });
    const adminCookie = adminLogin.cookie;
    const bobReg = await reqJson('POST', '/api/auth/register', { requestKey: 'reg-bob-rev02', label: 'Bob', userType: 'individuel', openingStock: 0, email: 'bob@example.test', password: 'Password1234!' });
    const bobCookie = bobReg.cookie;

    // SEC-02 : PUT /api/navigation/settings refusé au membre, accepté à l'admin
    const bobNav = await reqJson('PUT', '/api/navigation/settings', { expectedRevision: 0, value: { version: 1, scopes: {} } }, bobCookie);
    assert.equal(bobNav.status, 403);
    const adminNav = await reqJson('PUT', '/api/navigation/settings', { expectedRevision: 0, value: { version: 1, scopes: {} } }, adminCookie);
    assert.equal(adminNav.status, 200);

    // SEC-03 : Bob a uniquement historique: 'regler' → ne peut ni exporter formats, ni importer formats, ni restaurer un point qui change formats
    const grant = await reqJson('PUT', `/api/admin/reglages/droits/${bobReg.body.userId}`, { familles: { historique: 'regler' }, expectedRevision: 0 }, adminCookie);
    assert.equal(grant.status, 200);
    const snap = await reqJson('POST', '/api/admin/reglages/points', { label: 'Point initial' }, adminCookie);
    assert.equal(snap.status, 200);
    const fmtChange = await reqJson('PUT', '/api/admin/parameters/format.pourcentage.decimales', { value: 0, expectedRevision: 0 }, adminCookie);
    assert.equal(fmtChange.status, 200);

    const bobExport = await reqJson('GET', '/api/admin/reglages/export', undefined, bobCookie);
    assert.equal(bobExport.status, 200);
    assert.equal('format.pourcentage.decimales' in bobExport.body.values, false, 'export filtré sur les familles visibles');

    const bobImport = await reqJson('POST', '/api/admin/reglages/import', {
      fichier: { format: 'rjs-forecast-reglages', version: 1, exportedAt: '2026-12-15T00:00:00Z', values: { 'format.pourcentage.decimales': { value: 2, isDefault: true } } },
    }, bobCookie);
    assert.equal(bobImport.status, 403, 'import refusé sur une famille non autorisée en écriture');

    const bobRestore = await reqJson('POST', `/api/admin/reglages/points/${snap.body.snapshot.id}/restore`, {}, bobCookie);
    assert.equal(bobRestore.status, 403, 'restauration refusée quand elle touche une famille non autorisée');

    // snapshotList filtré par droits : Bob ne voit pas les changements de la famille formats
    const bobSnaps = await reqJson('GET', '/api/admin/reglages/points', undefined, bobCookie);
    assert.equal(bobSnaps.status, 200);
    const bobSnapEntry = bobSnaps.body.snapshots.find((s) => s.id === snap.body.snapshot.id);
    assert.equal(bobSnapEntry.changes.some((c) => c.key === 'format.pourcentage.decimales'), false, 'snapshotList ne doit pas fuiter les familles interdites');

    // BUG-02 : /api/om/debug et /api/om/objects/:id ne doivent jamais exposer credentials.auth (hash/salt scrypt)
    const omDebug = await reqJson('GET', '/api/om/debug', undefined, adminCookie);
    assert.equal(omDebug.status, 200);
    const leakedCred = (omDebug.body.objects?.credentials ?? []).find((c) => c.auth?.hash || c.auth?.salt);
    assert.equal(leakedCred, undefined, '/api/om/debug ne doit jamais exposer hash/salt scrypt');
    const omObj = await reqJson('GET', `/api/om/objects/${aliceCred.id}`, undefined, adminCookie);
    assert.equal(omObj.status, 200);
    assert.equal(omObj.body.object?.auth?.redacted, true);
    assert.equal(omObj.body.object?.auth?.hash, undefined);

    // SEC-06 : paramètre URL mal encodé → 400 (pas 500)
    const badPct = await reqJson('GET', '/api/admin/parameters/%E0%A4%A', undefined, adminCookie);
    assert.equal(badPct.status, 400);

    // REV-11 : /api/admin/runtime réservé à l'admin + /api/reglages/bootstrap ouvert au membre
    const bobRuntime = await reqJson('GET', '/api/admin/runtime', undefined, bobCookie);
    assert.equal(bobRuntime.status, 403);
    const adminRuntime = await reqJson('GET', '/api/admin/runtime', undefined, adminCookie);
    assert.equal(adminRuntime.status, 200);
    assert.equal(adminRuntime.body.status, 'ok');
    assert.equal(adminRuntime.body.store.fullMode, false);
    assert.ok(adminRuntime.body.requests > 0);
    const bobBoot = await reqJson('GET', '/api/reglages/bootstrap', undefined, bobCookie);
    assert.equal(bobBoot.status, 200);
    assert.ok(bobBoot.body.formats && bobBoot.body.seuils && bobBoot.body.textes);
  } finally {
    await handler.close();
    server.close();
    await socle.close();
  }
});
