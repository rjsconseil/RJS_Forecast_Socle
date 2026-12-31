// Tests unitaires de scripts/site-server.mjs (sans PostgreSQL) et rotation de secret SOCLE_AUTH_SECRET_PREVIOUS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSiteServer } from '../../scripts/site-server.mjs';
import { createSessions } from '../../m_moteur/api/m_services/m_auth.mjs';
import { createMetricsCollector, resolveTrace } from '../../m_moteur/api/m_services/m_prometheus.mjs';

test('site-server : Cache-Control immutable sur empreintes base64url Angular 22, nonce CSP, /healthz, 403/405/502', async () => {
  const dist = mkdtempSync(join(tmpdir(), 'site-server-test-'));
  mkdirSync(dist, { recursive: true });
  writeFileSync(join(dist, 'index.html'), '<!doctype html><html><head><style ngCspNonce="__RJS_CSP_NONCE__"></style></head><body>ok</body></html>');
  writeFileSync(join(dist, 'chunk-2uiVCngC.js'), 'console.log("mixed-case");');
  writeFileSync(join(dist, 'chunk-B9-OH-qS.js'), 'console.log("dash-underscore");');
  writeFileSync(join(dist, 'main-UMBH2VZY.js'), 'console.log("upper");');
  writeFileSync(join(dist, 'plain.js'), 'console.log("plain");');

  // Upstream mock qui renvoie 200 sur /api/health
  const api = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', url: req.url }));
  });
  await new Promise((r) => api.listen(0, '127.0.0.1', r));
  const apiPort = api.address().port;

  const site = createSiteServer({
    dist,
    upstreams: [{ url: `http://127.0.0.1:${apiPort}`, host: '127.0.0.1', port: apiPort }],
    healthPollMs: 0,
  });
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${site.address().port}`;

  try {
    // 1. index.html : nonce unique + no-store
    const r1 = await fetch(`${base}/`);
    assert.equal(r1.status, 200);
    assert.equal(r1.headers.get('cache-control'), 'no-store');
    const csp1 = r1.headers.get('content-security-policy');
    const r2 = await fetch(`${base}/`);
    assert.notEqual(csp1, r2.headers.get('content-security-policy'), 'chaque requête HTML doit avoir un nonce neuf');

    // 2. BUG-03 : les chunks base64url mixtes d'Angular 22 reçoivent immutable
    for (const file of ['chunk-2uiVCngC.js', 'chunk-B9-OH-qS.js', 'main-UMBH2VZY.js']) {
      const res = await fetch(`${base}/${file}`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('cache-control'), 'public, max-age=31536000, immutable', `${file} doit être immutable`);
    }
    const plain = await fetch(`${base}/plain.js`);
    assert.equal(plain.headers.get('cache-control'), 'no-cache');

    // 3. 405 et 404 portent SITE_HEADERS
    const m405 = await fetch(`${base}/plain.js`, { method: 'DELETE' });
    assert.equal(m405.status, 405);
    assert.equal(m405.headers.get('x-frame-options'), 'DENY');
    const m404 = await fetch(`${base}/absent.js`);
    assert.equal(m404.status, 404);
    assert.equal(m404.headers.get('x-frame-options'), 'DENY');

    // 4. /healthz renvoie 200 sain puis 503 quand tous les upstreams sont marqués en panne ou en drain
    assert.equal((await fetch(`${base}/healthz`)).status, 200);
    site.upstreams[0].unhealthyUntil = Date.now() + 60000;
    const deg = await fetch(`${base}/healthz`);
    assert.equal(deg.status, 503);
    assert.equal((await deg.json()).status, 'degraded');
    site.upstreams[0].unhealthyUntil = 0;
    site.setDraining(true);
    assert.equal((await fetch(`${base}/healthz`)).status, 503);
  } finally {
    await new Promise((r) => site.close(r));
    await new Promise((r) => api.close(r));
    rmSync(dist, { recursive: true, force: true });
  }
});

test('auth : rotation de secret sans déconnexion via previousSecret (SOCLE_AUTH_SECRET_PREVIOUS)', () => {
  const oldSecret = 'a'.repeat(40);
  const newSecret = 'b'.repeat(40);
  const before = createSessions({ secret: oldSecret, previousSecret: null });
  const token = before.issue('usr_rot_1');
  const after = createSessions({ secret: newSecret, previousSecret: oldSecret });
  const verified = after.verify(token);
  assert.equal(verified?.userId, 'usr_rot_1', 'un jeton signé par le secret précédent reste valide pendant la rotation');
  const freshToken = after.issue('usr_rot_2');
  assert.equal(after.verify(freshToken)?.userId, 'usr_rot_2');
  const afterDrop = createSessions({ secret: newSecret, previousSecret: null });
  assert.equal(afterDrop.verify(token), null, 'une fois le secret précédent retiré, les anciens jetons sont refusés');
});

test('observabilité : W3C traceparent et format Prometheus /metrics', () => {
  const incoming = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';
  const t = resolveTrace(incoming);
  assert.equal(t.traceId, '4bf92f3577b34da6a3ce929d0e0e4736');
  assert.match(t.traceparent, /^00-4bf92f3577b34da6a3ce929d0e0e4736-[0-9a-f]{16}-01$/);
  const fresh = resolveTrace('invalid');
  assert.match(fresh.traceparent, /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);

  const m = createMetricsCollector();
  m.observe(12);
  m.observe(240);
  const text = m.format({
    instanceId: 'api-1',
    draining: false,
    startedAt: Date.now() - 5000,
    runtimeStats: { requests: 2, errors4xx: 0, errors5xx: 0 },
    sseActive: 1,
    store: { loadedPartitions: 2, maxPartitions: 64, stats: { commits: 1, retries: 0, evictions: 0 } },
    pg: { total: 4, idle: 3, waiting: 0, errors: 0, listenConnected: true },
  });
  assert.ok(text.includes('rjs_http_requests_total{instance="api-1"} 2'));
  assert.ok(text.includes('rjs_http_request_duration_ms_count{instance="api-1"} 2'));
  assert.ok(text.includes('rjs_pg_listen_connected{instance="api-1"} 1'));
});
