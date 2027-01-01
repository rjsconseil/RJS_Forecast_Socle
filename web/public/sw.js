// Service Worker léger de RJS Forecast (Lot 3B) :
//   - Cache-first strictement réservé aux actifs statiques immuables (chunks hashés, icônes, polices, manifeste).
//     Un fichier hashé n'est gardé que si le serveur le dit `immutable` (site de production). Le serveur de développement
//     Angular répond `no-cache` : ses chunks citent une version des bibliothèques (`?v=…`) qui change d'un lancement à
//     l'autre, et les garder donnait une page blanche.
//   - Jamais de mise en cache sur `/api/*` (données multi-utilisateurs privées, CHUB, SSE) ni sur les documents HTML
//     (qui portent un nonce CSP neuf à chaque requête).
//   - En cas de coupure réseau totale lors d'une navigation, renvoie une page hors-ligne autonome sans dépendance externe.
// v2 : l'activation supprime le cache v1, qui pouvait contenir des chunks de développement périmés.
const CACHE_NAME = 'rjs-forecast-static-v2';
const HASHED_ASSET = /\/(?:main|chunk|styles)-[A-Za-z0-9_-]{8}\.(?:js|css)$/;
const STATIC_ASSET = /\/(?:icons\/[^/]+\.svg|favicon\.ico|manifest\.webmanifest)$|\.(?:woff2?|svg)$/;

const gardable = (url, response) => response.ok && response.type === 'basic'
  && (!HASHED_ASSET.test(url.pathname) || /\bimmutable\b/.test(response.headers.get('cache-control') ?? ''));

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(['/manifest.webmanifest', '/icons/forecast-icon.svg', '/favicon.ico']).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Règle absolue : aucune donnée API / CHUB / SSE n'est jamais mise en cache par le Service Worker.
  if (url.pathname.startsWith('/api/') || url.pathname === '/healthz' || url.pathname === '/sw.js') return;

  // Actifs statiques hashés ou icônes : stratégie cache-first sûre.
  if (HASHED_ASSET.test(url.pathname) || STATIC_ASSET.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (gardable(url, response)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        });
      }),
    );
    return;
  }

  // Navigation HTML : toujours réseau (nonce CSP frais), repli lisible uniquement hors ligne.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => new Response(
        '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RJS Forecast — Hors ligne</title></head><body style="font-family:system-ui,sans-serif;background:#0f1220;color:#eef0f8;padding:2rem;max-width:34rem;margin:3rem auto;line-height:1.5"><h1 style="font-size:1.35rem;margin-top:0">RJS Forecast est hors ligne</h1><p>Le serveur local est injoignable pour le moment. Aucune donnée personnelle n’est stockée hors connexion.</p><p><a href="" style="color:#a5a6ff">Réessayer</a></p></body></html>',
        { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } },
      )),
    );
  }
});
