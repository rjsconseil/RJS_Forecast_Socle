// Contrôle avant mise en ligne (docs/DEPLOIEMENT.md) : rien n'est publié ni modifié.
//   node scripts/deploy-check.mjs                    réglages de l'API lus dans l'environnement (+ api/data/site.env)
//   node scripts/deploy-check.mjs https://hôte.fr    en plus, en-têtes et refus attendus du site déjà en ligne
// Sortie 0 si tout est conforme, 1 sinon (une ligne par écart).
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSiteConfig } from '../api/src/config.mjs';

loadSiteConfig();

const repo = fileURLToPath(new URL('..', import.meta.url));
const env = process.env;
const problems = [];
const check = (ok, message) => { if (!ok) problems.push(message); };

check(env.SOCLE_AUTH === 'required', 'SOCLE_AUTH doit valoir « required » (connexion obligatoire).');
check(/^postgres(ql)?:\/\//.test(env.SOCLE_PG_URL ?? ''), 'SOCLE_PG_URL doit donner l’adresse PostgreSQL (postgres://…).');
if (env.SOCLE_PG_URL && !/(?:@|\/\/)(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(env.SOCLE_PG_URL)) {
  check(/[?&]sslmode=(require|verify-ca|verify-full)\b/.test(env.SOCLE_PG_URL),
    'SOCLE_PG_URL distant doit activer TLS (sslmode=require, verify-ca ou verify-full).');
}
check((env.SOCLE_AUTH_SECRET ?? '').length >= 32, 'SOCLE_AUTH_SECRET doit compter 32 caractères au moins (openssl rand -base64 32).');
check(env.SOCLE_COOKIE_SECURE === '1', 'SOCLE_COOKIE_SECURE doit valoir 1 (cookie de session en HTTPS seulement).');
check(!!env.SOCLE_ALLOWED_HOSTS, 'SOCLE_ALLOWED_HOSTS doit nommer l’hôte public (contre le « DNS rebinding »).');
check(!env.J1_ENABLE_RECETTE_RESET, 'J1_ENABLE_RECETTE_RESET doit être absent : la remise à zéro de recette n’existe pas en ligne.');
check(!env.J1_ENABLE_FAULT_INJECTION, 'J1_ENABLE_FAULT_INJECTION doit être absent en production (injection de pannes).');
check(!env.SOCLE_TODAY, 'SOCLE_TODAY doit être absent en production (horloge figée réservée aux recettes).');
check(env.SOCLE_LOG_JSON === '1', 'SOCLE_LOG_JSON doit valoir 1 en production (journaux JSON structurés).');
check(!env.SOCLE_HOST || env.SOCLE_HOST !== '0.0.0.0' || env.SOCLE_TRUST_PROXY === '1',
  'SOCLE_HOST=0.0.0.0 expose l’API : gardez-la derrière le proxy (SOCLE_TRUST_PROXY=1 si le proxy est ailleurs).');
check(env.SOCLE_TRUST_PROXY !== '1' || Number(env.SOCLE_TRUSTED_HOPS ?? 1) >= 1,
  'SOCLE_TRUSTED_HOPS doit être un entier ≥ 1 lorsque SOCLE_TRUST_PROXY=1 (2 derrière proxy frontal + site-server.mjs).');
check(!env.SOCLE_USE_MANIFEST || env.SOCLE_USE_MANIFEST === '1',
  'En ligne, SOCLE_USE_MANIFEST doit valoir 1 (ou être omis avec NODE_ENV=production).');
const manifestPath = resolve(env.SOCLE_MANIFEST_PATH ?? resolve(repo, 'api/generated/socle-manifest.json'));
check(existsSync(manifestPath), `Manifeste introuvable (${manifestPath}) : exécuter « npm run build » avant le déploiement.`);
const indexHtmlPath = resolve(repo, 'web/dist/web/browser/index.html');
check(existsSync(indexHtmlPath), `Build frontend introuvable (${indexHtmlPath}) : exécuter « npm run build ».`);

const url = process.argv[2];
if (url) {
  const base = url.replace(/\/$/, '');
  const get = (path, init = {}) => fetch(base + path, { signal: AbortSignal.timeout(5000), ...init });
  check(base.startsWith('https://'), 'L’adresse publique doit être en HTTPS.');
  try {
    const page = await get('/');
    const csp = page.headers.get('content-security-policy') ?? '';
    check(/frame-ancestors 'none'/.test(csp), 'La page n’envoie pas la CSP de site-server.mjs.');
    check(/style-src-elem 'self' 'nonce-/.test(csp) && !/(script|style)-src(-elem)? [^;]*'unsafe-inline'/.test(csp),
      'La CSP accepte des scripts ou des balises <style> en ligne sans nonce.');
    check(!!page.headers.get('strict-transport-security'), 'HSTS absent (X-Forwarded-Proto: https doit arriver au site).');
    check(page.headers.get('x-frame-options') === 'DENY', 'X-Frame-Options: DENY absent.');
    const html = await page.text();
    const assetMatch = /(?:src|href)="((?:main|styles)-[A-Za-z0-9_-]{8}\.(?:js|css))"/.exec(html);
    if (assetMatch) {
      const asset = await get('/' + assetMatch[1]);
      check(/immutable/.test(asset.headers.get('cache-control') ?? ''),
        `L’actif empreinté /${assetMatch[1]} devrait être servi avec Cache-Control: immutable.`);
    }
    check((await get('/healthz')).status === 200, '/healthz du serveur de site ne rend pas 200.');
    check((await get('/api/health')).status === 200, '/api/health ne rend pas 200.');
    const chub = (demande, entree) => get('/api/chub/demande', {
      method: 'POST',
      headers: { origin: base, 'content-type': 'application/json' },
      body: JSON.stringify({ demande, ...(entree ? { entree } : {}) }),
    });
    check((await chub('CHUB.PROFILS.TYPES.LIRE')).status === 200, 'CHUB.PROFILS.TYPES.LIRE (publique) doit répondre 200.');
    check((await chub('CHUB.INTERFACE.RESOUDRE')).status === 200, 'CHUB.INTERFACE.RESOUDRE (publique) doit répondre 200.');
    check((await chub('CHUB.PILOTAGE.SYNTHESE.LIRE')).status === 401, 'CHUB.PILOTAGE.SYNTHESE.LIRE doit exiger la connexion (401).');
    check((await get('/api/chub/flux')).status === 401, '/api/chub/flux (SSE CHUB) doit exiger la connexion (401).');
    check((await chub('CHUB.ADMIN.RUNTIME.LIRE')).status === 401, 'CHUB.ADMIN.RUNTIME.LIRE doit exiger l’authentification (401).');
    const navPut = await chub('CHUB.NAVIGATION.REGLAGES.MODIFIER', {});
    check(navPut.status === 401 || navPut.status === 403, 'CHUB.NAVIGATION.REGLAGES.MODIFIER doit être protégé (401/403).');
    for (const directe of ['/api/mon-projet-de-vie/summary', '/api/changes', '/api/admin/runtime', '/api/users/types']) {
      check((await get(directe)).status === 404, `Route directe ${directe} doit être fermée (404 hors CHUB).`);
    }
    const foreign = await get('/api/chub/demande', {
      method: 'POST',
      headers: { origin: 'https://autre.exemple', 'content-type': 'application/json' },
      body: JSON.stringify({ demande: 'CHUB.SESSION.DECONNECTER' }),
    });
    check(foreign.status === 403, 'Une écriture venue d’un autre site doit être refusée (403).');
    check((await get('/api/_recette/reset', { method: 'POST' })).status !== 200, 'La remise à zéro de recette répond en ligne.');
  } catch (error) {
    problems.push(`Site injoignable : ${error.message}`);
  }
}

if (problems.length) {
  console.error(`✗ ${problems.length} point(s) à corriger avant l’ouverture :\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(url ? `✓ Réglages et site conformes : ${url}` : '✓ Réglages de l’API conformes (ajoutez l’adresse publique pour contrôler le site).');
