import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompress, constants as zlibConstants, createBrotliCompress, createGzip, gzip } from 'node:zlib';
import { promisify } from 'node:util';
import preview from '../shared/navigation-preview-csp.json' with { type: 'json' };
import { chargerTopologie } from '../shared/exploitation/topologie-plateforme.mjs';
import { createMultiChubRouter } from './dispatcheur-bi-chub.mjs';

const brotliAsync = promisify(brotliCompress);
const gzipAsync = promisify(gzip);

const DEFAULT_DIST = resolve(dirname(fileURLToPath(import.meta.url)), '../web/dist/web/browser');

/**
 * En-têtes de sécurité des pages du site. Les scripts et feuilles viennent du site seul ; les appels à l'API aussi.
 * Aucun script en ligne n'est accepté (`script-src` sans `'unsafe-inline'`) : le build n'en ajoute pas (feuilles
 * critiques non intégrées, angular.json), et le seul script en ligne, celui de l'aperçu de la navigation (cadre
 * `srcdoc` isolé, qui hérite de cette CSP), est autorisé par son empreinte SHA-256 (navigation-preview-csp.json).
 * Balises `<style>` : seules celles qui portent le nonce de la page (`style-src-elem`). Angular le lit sur
 * `<app-root ngCspNonce>`, que le serveur remplit à chaque envoi de index.html, et le pose sur les feuilles de ses
 * composants ; l'aperçu de la navigation le recopie. Les attributs `style` restent permis (`style-src-attr`) : Angular
 * écrit ainsi les styles statiques des gabarits, et un attribut ne peut ni charger ni exfiltrer de ressource
 * (`img-src`, `font-src` et `connect-src` restent fermés aux autres sites).
 * Les scripts d'un autre site, les cadres d'un autre site et l'envoi de données ailleurs sont refusés.
 */
export const siteHeaders = (nonce) => ({
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'content-security-policy': [
    "default-src 'self'", `script-src 'self' '${preview.script}'`,
    nonce ? `style-src 'self' 'nonce-${nonce}'` : "style-src 'self'",
    nonce ? `style-src-elem 'self' 'nonce-${nonce}'` : "style-src-elem 'self'",
    "style-src-attr 'unsafe-inline'", "img-src 'self' data:",
    "font-src 'self' data:", "connect-src 'self'", "frame-src 'self'", "object-src 'none'", "base-uri 'self'",
    "form-action 'self'", "frame-ancestors 'none'",
  ].join('; '),
});
/** En-têtes des réponses autres que la page : aucune balise `<style>` en ligne n'y est attendue. */
export const SITE_HEADERS = siteHeaders(null);
const NONCE_MARK = 'RJS_CSP_NONCE';
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.webmanifest']);

/** Parse `SOCLE_API_UPSTREAMS` (ex. `http://127.0.0.1:3410,http://127.0.0.1:3411`) ou replie sur `J1_API_PORT`. */
export function parseUpstreams(env = process.env) {
  const raw = String(env.SOCLE_API_UPSTREAMS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const list = raw.length ? raw : [`http://127.0.0.1:${Number(env.J1_API_PORT ?? 3410)}`];
  return list.map((entry) => {
    const u = new URL(entry.includes('://') ? entry : `http://${entry}`);
    return {
      url: u.origin,
      host: u.hostname,
      port: Number(u.port) || (u.protocol === 'https:' ? 443 : 80),
      unhealthyUntil: 0,
    };
  });
}

function preferredEncoding(req) {
  const accept = String(req.headers['accept-encoding'] ?? '').toLowerCase();
  if (accept.includes('br')) return 'br';
  if (accept.includes('gzip')) return 'gzip';
  return null;
}

/**
 * Construit le serveur de production (même origine site + proxy `/api/*` multi-instances, CSP à nonce,
 * compression statique br/gzip, bascule automatique sur incident upstream et sonde `/healthz`).
 */
export function createSiteServer({
  dist = DEFAULT_DIST,
  upstreams = parseUpstreams(),
  topologie = null,
  proxyTimeoutMs = Number(process.env.SOCLE_PROXY_TIMEOUT_MS) || 30000,
  unhealthyCooldownMs = Number(process.env.SOCLE_UPSTREAM_COOLDOWN_MS) || 5000,
  healthPollMs = Number(process.env.SOCLE_HEALTH_POLL_MS ?? 2000),
} = {}) {
  const biChub = topologie ? createMultiChubRouter(topologie, { proxyTimeoutMs }) : null;
  const pool = upstreams.map((u) => ({ ...u, unhealthyUntil: 0 }));
  let cursor = 0;
  let draining = false;

  // Sondage proactif /api/health en multi-instances : détecte 503 x-socle-draining avant toute coupure TCP.
  let pollTimer = null;
  if (!biChub && pool.length > 1 && healthPollMs > 0) {
    const probe = (target) => {
      const req = request({ host: target.host, port: target.port, path: '/api/health', method: 'GET', timeout: 1500 }, (res) => {
        res.resume();
        if (res.statusCode === 503 || res.headers['x-socle-draining'] === '1') {
          target.unhealthyUntil = Date.now() + Math.max(unhealthyCooldownMs, healthPollMs * 2);
        } else if (res.statusCode === 200) {
          target.unhealthyUntil = 0;
        }
      });
      req.on('timeout', () => req.destroy());
      req.on('error', () => { target.unhealthyUntil = Date.now() + Math.max(unhealthyCooldownMs, healthPollMs * 2); });
      req.end();
    };
    pollTimer = setInterval(() => { for (const u of pool) probe(u); }, healthPollMs);
    pollTimer.unref?.();
  }

  function orderUpstreams() {
    const now = Date.now();
    const healthy = [];
    const degraded = [];
    for (let i = 0; i < pool.length; i += 1) {
      const idx = (cursor + i) % pool.length;
      const u = pool[idx];
      if (u.unhealthyUntil <= now) healthy.push(u);
      else degraded.push(u);
    }
    cursor = (cursor + 1) % pool.length;
    return healthy.length ? [...healthy, ...degraded] : degraded;
  }

  function proxyApi(req, res) {
    const isSse = req.url.startsWith('/api/chub/flux') || req.url.startsWith('/api/changes');
    const isSafe = req.method === 'GET' || req.method === 'HEAD';
    if (isSse) {
      req.setTimeout?.(0);
      res.setTimeout?.(0);
      req.socket?.setTimeout?.(0);
    }
    const forwarded = [req.headers['x-forwarded-for'], req.socket.remoteAddress].filter(Boolean).join(', ');
    const headers = { ...req.headers, 'x-forwarded-for': forwarded, 'x-forwarded-proto': req.headers['x-forwarded-proto'] ?? 'http' };
    const candidates = orderUpstreams();
    // Pour les méthodes sûres sans corps, on peut rejouer sur l'instance suivante en cas de panne ou de drain.
    const maxAttempts = isSafe ? candidates.length : 1;

    const attempt = (idx) => {
      const target = candidates[idx];
      let settled = false;
      const proxy = request({ host: target.host, port: target.port, path: req.url, method: req.method, headers }, (upstream) => {
        // Si une instance répond 503 en drain sur une requête sûre et qu'une autre est disponible, basculer.
        if (isSafe && upstream.statusCode === 503 && upstream.headers['x-socle-draining'] === '1' && idx + 1 < maxAttempts) {
          target.unhealthyUntil = Date.now() + unhealthyCooldownMs;
          upstream.resume();
          settled = true;
          attempt(idx + 1);
          return;
        }
        target.unhealthyUntil = 0;
        settled = true;
        res.writeHead(upstream.statusCode, upstream.headers);
        upstream.pipe(res);
      });
      if (!isSse && proxyTimeoutMs > 0) {
        proxy.setTimeout(proxyTimeoutMs, () => proxy.destroy(Object.assign(new Error('UPSTREAM_TIMEOUT'), { code: 'ETIMEDOUT' })));
      }
      proxy.on('error', (err) => {
        if (settled) return;
        target.unhealthyUntil = Date.now() + unhealthyCooldownMs;
        if (!res.headersSent && idx + 1 < maxAttempts) {
          settled = true;
          attempt(idx + 1);
          return;
        }
        settled = true;
        if (!res.headersSent) {
          const timeout = err?.code === 'ETIMEDOUT';
          res.writeHead(timeout ? 504 : 502, { 'content-type': types['.json'], 'cache-control': 'no-store' });
          res.end(JSON.stringify({
            error: {
              code: timeout ? 'API_TIMEOUT' : 'API_UNAVAILABLE',
              message: timeout ? 'Le service met trop de temps à répondre.' : 'Le service local ne répond pas. Réessayez dans un instant.',
            },
          }));
        } else {
          res.end();
        }
      });
      res.on('close', () => { if (!res.writableEnded) proxy.destroy(); });
      req.on('aborted', () => proxy.destroy());
      if (isSafe) proxy.end();
      else req.pipe(proxy);
    };

    attempt(0);
  }

  let cachedIndexHtml = null;
  let cachedIndexMtime = -1;
  async function loadIndexHtml(file) {
    const info = await stat(file);
    if (cachedIndexHtml === null || info.mtimeMs !== cachedIndexMtime) {
      cachedIndexHtml = await readFile(file, 'utf8');
      cachedIndexMtime = info.mtimeMs;
    }
    return cachedIndexHtml;
  }

  const server = createServer(async (req, res) => {
    if (req.url === '/healthz' && (req.method === 'GET' || req.method === 'HEAD')) {
      if (biChub) {
        await biChub.gererHealthz(req, res);
        return;
      }
      const now = Date.now();
      const healthy = pool.filter((u) => u.unhealthyUntil <= now).length;
      const ok = !draining && healthy > 0;
      const body = JSON.stringify({ status: draining ? 'draining' : (healthy > 0 ? 'ok' : 'degraded'), upstreams: pool.length, healthy });
      res.writeHead(ok ? 200 : 503, { 'content-type': types['.json'], 'cache-control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : body);
      return;
    }
    if (req.url.startsWith('/api/')) {
      if (biChub) {
        await biChub.relayerApi(req, res);
        return;
      }
      proxyApi(req, res);
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { allow: 'GET, HEAD', ...SITE_HEADERS }); res.end(); return; }
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      let file = resolve(dist, '.' + path);
      if (file !== dist && !file.startsWith(dist + sep)) { res.writeHead(403, SITE_HEADERS); res.end(); return; }
      if (!await stat(file).then((s) => s.isFile(), () => false)) {
        if (extname(path)) { res.writeHead(404, SITE_HEADERS); res.end(); return; }
        file = join(dist, 'index.html');
      }
      // HTTPS au proxy : le navigateur ne doit plus jamais revenir en HTTP sur ce nom (HSTS, un an).
      const hsts = req.headers['x-forwarded-proto'] === 'https' ? { 'strict-transport-security': 'max-age=31536000' } : {};
      const enc = preferredEncoding(req);
      if (file === join(dist, 'index.html')) {
        // Un nonce neuf à chaque envoi de la page : il n'est jamais mis en cache ni réutilisé.
        const nonce = randomBytes(16).toString('base64');
        const raw = Buffer.from((await loadIndexHtml(file)).replaceAll(NONCE_MARK, nonce));
        let payload = raw;
        const extra = { vary: 'Accept-Encoding' };
        if (req.method !== 'HEAD' && enc === 'br') {
          payload = await brotliAsync(raw, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 } });
          extra['content-encoding'] = 'br';
        } else if (req.method !== 'HEAD' && enc === 'gzip') {
          payload = await gzipAsync(raw);
          extra['content-encoding'] = 'gzip';
        }
        res.writeHead(200, { 'content-type': types['.html'], 'content-length': payload.length, 'cache-control': 'no-store', ...extra, ...siteHeaders(nonce), ...hsts });
        res.end(req.method === 'HEAD' ? undefined : payload);
        return;
      }
      const details = await stat(file);
      const ext = extname(file);
      const baseHeaders = {
        'content-type': types[ext] ?? 'application/octet-stream',
        // Angular 22 produit des empreintes base64url (majuscules, minuscules, chiffres, _ et -).
        'cache-control': /-[A-Za-z0-9_-]{8}\./.test(file) ? 'public, max-age=31536000, immutable' : 'no-cache',
        ...SITE_HEADERS,
        ...hsts,
      };
      if (req.method !== 'HEAD' && enc && COMPRESSIBLE.has(ext) && details.size >= 1024) {
        res.writeHead(200, { ...baseHeaders, 'content-encoding': enc, vary: 'Accept-Encoding' });
        const compressor = enc === 'br'
          ? createBrotliCompress({ params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 } })
          : createGzip();
        createReadStream(file).on('error', () => res.destroy()).pipe(compressor).pipe(res);
        return;
      }
      res.writeHead(200, { ...baseHeaders, 'content-length': details.size, ...(COMPRESSIBLE.has(ext) ? { vary: 'Accept-Encoding' } : {}) });
      if (req.method === 'HEAD') res.end();
      else createReadStream(file).on('error', () => res.destroy()).pipe(res);
    } catch { if (!res.headersSent) res.writeHead(400, SITE_HEADERS); res.end(); }
  });

  // Aligné sur les timeouts des proxys frontaux (60 s) ; SSE géré sans timeout global.
  server.keepAliveTimeout = Number(process.env.SOCLE_KEEP_ALIVE_MS) || 65000;
  server.headersTimeout = Math.max(server.keepAliveTimeout + 1000, Number(process.env.SOCLE_HEADERS_TIMEOUT_MS) || 66000);
  server.requestTimeout = 0;
  server.setDraining = (value = true) => {
    draining = Boolean(value);
    biChub?.setDraining(value);
  };
  server.upstreams = pool;
  server.biChub = biChub;
  server.on('close', () => {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    biChub?.close();
  });
  return server;
}

const isMain = process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
if (isMain) {
  const useLegacyUpstreams = Boolean(process.env.SOCLE_API_UPSTREAMS);
  const topologie = useLegacyUpstreams ? null : chargerTopologie();
  const port = Number(process.env.SOCLE_SITE_PORT ?? topologie?.facade.portSite ?? 4300);
  // Le poste seul par défaut ; derrière un proxy d'hébergement (TLS), l'adresse d'écoute se fixe avec SOCLE_SITE_HOST.
  const host = process.env.SOCLE_SITE_HOST || topologie?.facade.host || '127.0.0.1';
  const upstreams = parseUpstreams();
  const server = createSiteServer({ upstreams, topologie });
  server.listen(port, host, () => {
    if (topologie) {
      console.log(`Site de production RJS Forecast V${topologie.versionPlateforme} (${topologie.mode}) : http://${host === '127.0.0.1' ? 'localhost' : host}:${port} (CHUB #1 : ${topologie.jambe1.actif ? topologie.jambe1.url : 'off'} · CHUB #2 : ${topologie.jambe2.actif ? topologie.jambe2.url : 'off'})`);
    } else {
      console.log(`Site de production : http://${host === '127.0.0.1' ? 'localhost' : host}:${port} (API : ${upstreams.map((u) => u.url).join(', ')})`);
    }
  });
  const drainMs = Math.max(0, Number(process.env.SOCLE_DRAIN_MS ?? 0));
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.on(signal, () => {
      server.setDraining(true);
      setTimeout(() => {
        server.closeIdleConnections?.();
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(0), 10000).unref();
      }, drainMs).unref();
    });
  }
}
