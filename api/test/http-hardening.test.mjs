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
