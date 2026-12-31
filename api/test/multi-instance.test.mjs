// Plateforme multi-instances de production : 2 serveurs API HTTP + 1 base PostgreSQL partagée + site-server.mjs
// en répartition de charge et bascule sur panne/drain. Sur une base de test (schéma éphémère isolé).
//   SOCLE_PG_URL_ESSAIS=postgres://... node --test api/test/multi-instance.test.mjs
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { createSiteServer, parseUpstreams } from '../../scripts/site-server.mjs';

const schema = 'essai_multi_' + randomUUID().replaceAll('-', '');
const SHARED_SECRET = 'multi-instance-test-secret-0123456789abcdef';
const target = new URL(adresseDesEssais());
target.searchParams.set('options', '-c search_path=' + schema);
const url = target.href;

async function resetSchema(create) {
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    assert.equal((await client.query('SHOW search_path')).rows[0].search_path, schema);
    await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    if (create) await client.query(`CREATE SCHEMA "${schema}"`);
  } finally {
    await client.end();
  }
}
after(() => resetSchema(false));

async function listen(server) {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { port, base: `http://127.0.0.1:${port}` };
}

async function closeServer(server) {
  server.closeIdleConnections?.();
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
}

async function apiJson(base, path, { method = 'GET', body, cookie, headers = {} } = {}) {
  if (path === '/api/health' || path === '/healthz') {
    const reqHeaders = { ...headers };
    if (cookie) reqHeaders.cookie = cookie;
    const res = await fetch(`${base}${path}`, { method, headers: reqHeaders });
    const text = await res.text();
    return { status: res.status, headers: res.headers, cookie: null, body: text ? JSON.parse(text) : null };
  }
  const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });
  const r = await chub.appelerRoute(method, path, { body, cookie, headers });
  return { status: r.status, headers: r.headers, cookie: r.cookie, body: r.body };
}

/** Ouvre un flux SSE CHUB `/api/chub/flux` et expose `waitFor(predicate, timeoutMs)` + `close()`. */
async function openSse(base, { cookie } = {}) {
  const controller = new AbortController();
  const res = await fetch(`${base}/api/chub/flux`, {
    headers: cookie ? { cookie } : {},
    signal: controller.signal,
  });
  assert.equal(res.status, 200);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const events = [];
  const waiters = [];
  let buffer = '';

  const pump = (async () => {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buffer.indexOf('\n\n')) !== -1) {
          const frame = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          let event = 'message';
          let data = '';
          for (const line of frame.split('\n')) {
            if (line.startsWith('event:')) event = line.slice(6).trim();
            else if (line.startsWith('data:')) data += line.slice(5).trim();
          }
          if (!data) continue;
          const parsed = { event, data: JSON.parse(data) };
          events.push(parsed);
          for (let i = waiters.length - 1; i >= 0; i -= 1) {
            if (waiters[i].pred(parsed)) {
              const w = waiters.splice(i, 1)[0];
              clearTimeout(w.timer);
              w.resolve(parsed);
            }
          }
        }
      }
    } catch { /* fermeture volontaire */ }
  })();

  return {
    waitFor(pred, timeoutMs = 5000) {
      const hit = events.find(pred);
      if (hit) return Promise.resolve(hit);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Timeout SSE (${timeoutMs} ms) — reçus: ${JSON.stringify(events)}`)), timeoutMs);
        waiters.push({ pred, resolve, timer });
      });
    },
    async close() {
      controller.abort();
      await reader.cancel().catch(() => {});
      await pump;
    },
  };
}

test('multi-instances · boot simultané sur une base installée, auth/révocation/throttle partagés, concurrence, SSE et bascule site-server', async () => {
  await resetSchema(true);
  await installer(url);
  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  const prevInstance = process.env.SOCLE_INSTANCE_ID;
  const prevTrust = process.env.SOCLE_TRUST_PROXY;
  process.env.SOCLE_AUTH_SECRET = SHARED_SECRET;
  process.env.SOCLE_TRUST_PROXY = '1';

  const distDir = await mkdtemp(join(tmpdir(), 'rjs-site-multi-'));
  // index.html > 1 Ko pour vérifier aussi la compression Brotli + substitution du nonce CSP.
  await writeFile(
    join(distDir, 'index.html'),
    `<!doctype html><html><head><title>RJS Multi</title></head><body><app-root ngCspNonce="RJS_CSP_NONCE">${'x'.repeat(2048)}</app-root></body></html>`,
    'utf8',
  );

  let socleA, socleB, handlerA, handlerB, srvA, srvB, siteServer, sse;
  try {
    // 1. Démarrage froid SIMULTANÉ des 2 instances sur un schéma PG vierge (zéro erreur 23505 / DDL).
    [socleA, socleB] = await Promise.all([
      createSocle({ pgUrl: url, modules: SOCLE_MODULES }),
      createSocle({ pgUrl: url, modules: SOCLE_MODULES }),
    ]);

    process.env.SOCLE_INSTANCE_ID = 'api-instance-A';
    handlerA = createHttpHandler(socleA, { authMode: 'required' });
    process.env.SOCLE_INSTANCE_ID = 'api-instance-B';
    handlerB = createHttpHandler(socleB, { authMode: 'required' });
    await Promise.all([handlerA.ready, handlerB.ready]);

    srvA = createServer(handlerA);
    srvB = createServer(handlerB);
    const addrA = await listen(srvA);
    const addrB = await listen(srvB);

    // 1b. Route publique anonyme : ne déclenche jamais fullMode (préservation du cache LRU sur les 2 instances).
    assert.equal((await apiJson(addrA.base, '/api/users/types')).status, 200);
    assert.equal((await apiJson(addrB.base, '/api/users/types')).status, 200);
    assert.equal(socleA.store.metrics().fullMode, false);
    assert.equal(socleB.store.metrics().fullMode, false);

    // 2. Inscription sur Instance A → immédiatement lisible et authentifiée sur Instance B (découverte tables/schéma).
    const reg = await apiJson(addrA.base, '/api/auth/register', {
      method: 'POST',
      body: {
        email: 'alice@multi.test',
        password: 'PasswordSuperSolide123!',
        label: 'Alice Multi',
        userType: 'individuel',
        openingStock: 0,
        requestKey: 'multi-reg-alice-1',
      },
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.cookie);
    const userId = reg.body.userId;

    // Promouvoir Alice en admin (dans sa partition, sans déclencher fullMode) pour vérifier aussi SYSTEM_PARTITION & /api/admin/runtime.
    const [aliceCred] = await socleA.store.findBy('credentials', 'login', 'alice@multi.test', { unique: true });
    await socleA.store.mutate((draft) => {
      draft.credentials[aliceCred.id].role = 'admin';
      draft.credentials[aliceCred.id].revision += 1;
      return { value: null };
    }, { partition: userId });

    const statusOnB = await apiJson(addrB.base, '/api/auth/status', { cookie: reg.cookie });
    assert.equal(statusOnB.status, 200);
    assert.equal(statusOnB.body.user.id, userId);
    assert.equal(statusOnB.body.account.role, 'admin');

    // 3. Flux SSE ouvert sur Instance B : doit recevoir les écritures commises sur Instance A
    //    (partition utilisateur ET partition système SYSTEM_PARTITION via PG LISTEN/NOTIFY).
    sse = await openSse(addrB.base, { cookie: reg.cookie });
    await sse.waitFor((e) => e.event === 'ready');

    // 4. Écritures CONCURRENTES sur la même partition utilisateur via Instance A et Instance B (rejeu PERSISTENCE_CONFLICT).
    const [pA, pB] = await Promise.all([
      apiJson(addrA.base, '/api/projects', {
        method: 'POST',
        cookie: reg.cookie,
        headers: { 'x-client-id': 'tab-instance-A' },
        body: { title: 'Projet depuis A', requestKey: 'multi-prj-a' },
      }),
      apiJson(addrB.base, '/api/projects', {
        method: 'POST',
        cookie: reg.cookie,
        headers: { 'x-client-id': 'tab-instance-B' },
        body: { title: 'Projet depuis B', requestKey: 'multi-prj-b' },
      }),
    ]);
    assert.equal(pA.status, 201);
    assert.equal(pB.status, 201);

    // Vérifier que les 2 projets sont bien présents des deux côtés (aucune perte sur écriture concurrente).
    const listOnA = await apiJson(addrA.base, '/api/projects', { cookie: reg.cookie });
    const listOnB = await apiJson(addrB.base, '/api/projects', { cookie: reg.cookie });
    const titlesA = listOnA.body.map((p) => p.project?.title ?? p.title);
    const titlesB = listOnB.body.map((p) => p.project?.title ?? p.title);
    assert.ok(titlesA.includes('Projet depuis A') && titlesA.includes('Projet depuis B'));
    assert.ok(titlesB.includes('Projet depuis A') && titlesB.includes('Projet depuis B'));

    // Vérifier la réception SSE inter-instances (événement d'Instance A relayé à Instance B).
    const userChange = await sse.waitFor((e) => e.event === 'change' && e.data.clientId === 'tab-instance-A' && e.data.userId === userId);
    assert.equal(userChange.data.module, 'core');

    // Écriture globale sur SYSTEM_PARTITION via Instance A → diffusée en userId: null sur le SSE d'Instance B.
    const navSave = await apiJson(addrA.base, '/api/navigation/settings', {
      method: 'PUT',
      cookie: reg.cookie,
      headers: { 'x-client-id': 'tab-nav-A' },
      body: { expectedRevision: 0, value: { version: 1, scopes: {} } },
    });
    assert.equal(navSave.status, 200);
    const sysChange = await sse.waitFor((e) => e.event === 'change' && e.data.clientId === 'tab-nav-A' && e.data.userId === null);
    assert.equal(sysChange.data.module, 'navigation');

    // 5. Révocation de session inter-instances : logout sur A révoque immédiatement le cookie sur B.
    const login2 = await apiJson(addrA.base, '/api/auth/login', {
      method: 'POST',
      body: { email: 'alice@multi.test', password: 'PasswordSuperSolide123!' },
    });
    assert.equal(login2.status, 200);
    assert.equal((await apiJson(addrB.base, '/api/projects', { cookie: login2.cookie })).status, 200);
    assert.equal((await apiJson(addrA.base, '/api/auth/logout', { method: 'POST', cookie: login2.cookie })).status, 200);
    assert.equal((await apiJson(addrB.base, '/api/projects', { cookie: login2.cookie })).status, 401);

    // 5b. Throttling partagé en PostgreSQL (PARAM_limites) : 4 échecs sur A + 4 échecs sur B → 9e bloqué (429) sur A.
    for (let i = 0; i < 4; i += 1) {
      assert.equal((await apiJson(addrA.base, '/api/auth/login', {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.42' },
        body: { email: 'throttle@multi.test', password: 'wrong' },
      })).status, 401);
      assert.equal((await apiJson(addrB.base, '/api/auth/login', {
        method: 'POST',
        headers: { 'x-forwarded-for': '203.0.113.42' },
        body: { email: 'throttle@multi.test', password: 'wrong' },
      })).status, 401);
    }
    const blocked = await apiJson(addrA.base, '/api/auth/login', {
      method: 'POST',
      headers: { 'x-forwarded-for': '203.0.113.42' },
      body: { email: 'throttle@multi.test', password: 'wrong' },
    });
    assert.equal(blocked.status, 429);

    // 6. Serveur de production site-server.mjs en mode multi-upstreams :
    //    /healthz, compression Brotli + nonce CSP, répartition round-robin A/B et bascule transparente sur drain/arrêt de A.
    const upstreams = parseUpstreams({ SOCLE_API_UPSTREAMS: `${addrA.base},${addrB.base}` });
    assert.equal(upstreams.length, 2);
    siteServer = createSiteServer({ dist: distDir, upstreams, proxyTimeoutMs: 5000, unhealthyCooldownMs: 5000 });
    const siteAddr = await listen(siteServer);

    const hz = await apiJson(siteAddr.base, '/healthz');
    assert.equal(hz.status, 200);
    assert.deepEqual(hz.body, { status: 'ok', upstreams: 2, healthy: 2 });

    // Compression Brotli + nonce CSP sur index.html
    const htmlRes = await fetch(`${siteAddr.base}/`, { headers: { 'accept-encoding': 'br' } });
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.headers.get('content-security-policy') ?? '', /style-src-elem 'self' 'nonce-/);
    assert.equal(htmlRes.headers.get('vary'), 'Accept-Encoding');
    // fetch() décompresse automatiquement ; vérifions la présence du nonce injecté
    const htmlText = await htmlRes.text();
    assert.doesNotMatch(htmlText, /RJS_CSP_NONCE/);
    assert.match(htmlText, /ngCspNonce="[A-Za-z0-9+/=]+"/);
    // Vérification directe du flux brut compressé avec http.get
    const rawBr = await new Promise((resolve, reject) => {
      import('node:http').then(({ get }) => {
        get(`${siteAddr.base}/`, { headers: { 'accept-encoding': 'br' } }, (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => resolve({ encoding: res.headers['content-encoding'], buf: Buffer.concat(chunks) }));
        }).on('error', reject);
      });
    });
    assert.equal(rawBr.encoding, 'br');
    assert.match(brotliDecompressSync(rawBr.buf).toString('utf8'), /RJS Multi/);

    // Répartition round-robin entre Instance A et Instance B via site-server.mjs
    const seenInstances = new Set();
    for (let i = 0; i < 4; i += 1) {
      const rt = await apiJson(siteAddr.base, '/api/admin/runtime', { cookie: reg.cookie });
      assert.equal(rt.status, 200);
      seenInstances.add(rt.body.instanceId);
    }
    assert.deepEqual(seenInstances, new Set(['api-instance-A', 'api-instance-B']));

    // Rolling restart : Instance A passe en drain (503 + x-socle-draining: 1) puis s'arrête.
    // site-server.mjs bascule sans aucune erreur vers Instance B !
    handlerA.setDraining(true);
    const directDrain = await apiJson(addrA.base, '/api/health');
    assert.equal(directDrain.status, 503);
    assert.equal(directDrain.body.status, 'draining');
    assert.equal(directDrain.headers.get('x-socle-draining'), '1');

    const viaSiteDuringDrain = await apiJson(siteAddr.base, '/api/health');
    assert.equal(viaSiteDuringDrain.status, 200);
    assert.equal(viaSiteDuringDrain.body.status, 'ok');

    // Arrêt complet d'Instance A : toutes les requêtes suivantes passent en 200 sur Instance B !
    await handlerA.close();
    await closeServer(srvA);
    srvA = null;
    for (let i = 0; i < 4; i += 1) {
      const rt = await apiJson(siteAddr.base, '/api/admin/runtime', { cookie: reg.cookie });
      assert.equal(rt.status, 200);
      assert.equal(rt.body.instanceId, 'api-instance-B');
    }

    // Drain du serveur de site lui-même → /healthz renvoie 503
    siteServer.setDraining(true);
    assert.equal((await apiJson(siteAddr.base, '/healthz')).status, 503);
  } finally {
    if (sse) await sse.close();
    if (siteServer) await closeServer(siteServer);
    if (handlerA) await handlerA.close();
    if (handlerB) await handlerB.close();
    if (srvA) await closeServer(srvA);
    if (srvB) await closeServer(srvB);
    if (socleA) await socleA.close();
    if (socleB) await socleB.close();
    await rm(distDir, { recursive: true, force: true });
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET; else process.env.SOCLE_AUTH_SECRET = prevSecret;
    if (prevInstance === undefined) delete process.env.SOCLE_INSTANCE_ID; else process.env.SOCLE_INSTANCE_ID = prevInstance;
    if (prevTrust === undefined) delete process.env.SOCLE_TRUST_PROXY; else process.env.SOCLE_TRUST_PROXY = prevTrust;
  }
});
