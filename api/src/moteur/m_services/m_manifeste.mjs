// Manifeste de build du socle (DEC-02) : découple l'exécution de l'API des sources TypeScript de web/src/app.
// Généré au build par « npm run socle:manifest » dans api/generated/socle-manifest.json (non versionné).
// Résolution :
//   1. Si SOCLE_USE_MANIFEST=1, NODE_ENV=production ou si web/src/app est absent, et que le manifeste existe :
//      lecture unique en RAM (clone profond à chaque appel pour éviter toute mutation croisée).
//   2. Sinon, si web/src/app est présent (développement local, scripts CLI) : scan direct des sources.
//   3. Si ni le manifeste ni web/src/app ne sont présents : repli propre sans erreur ENOENT.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
export const DEFAULT_MANIFEST_PATH = path.join(REPO_ROOT, 'api', 'generated', 'socle-manifest.json');
export const DEFAULT_WEB_APP_DIR = path.join(REPO_ROOT, 'web', 'src', 'app');

let cachedPath = null;
let cachedManifest = undefined;

export function manifestPath() {
  return process.env.SOCLE_MANIFEST_PATH || DEFAULT_MANIFEST_PATH;
}

export function webAppDir() {
  return process.env.SOCLE_WEB_DIR || DEFAULT_WEB_APP_DIR;
}

export function hasWebSources(dir = webAppDir()) {
  return existsSync(dir);
}

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const v of Object.values(value)) deepFreeze(v);
  return value;
}

/** Charge le manifeste pré-calculé s'il est actif et présent sur le disque (mis en cache gelé en RAM). */
export function loadManifest({ force = false } = {}) {
  const file = manifestPath();
  const active = force
    || process.env.SOCLE_USE_MANIFEST === '1'
    || process.env.NODE_ENV === 'production'
    || !hasWebSources();
  if (!active) return null;
  if (cachedPath === file && cachedManifest !== undefined) return cachedManifest;
  cachedPath = file;
  if (!existsSync(file)) {
    cachedManifest = null;
    return null;
  }
  cachedManifest = deepFreeze(JSON.parse(readFileSync(file, 'utf8')));
  return cachedManifest;
}

/** Lit une section du manifeste gelée en lecture seule (zéro clone de 1,9 Mo par requête), ou null si absent ou si fresh=true. */
export function manifestSection(key, { fresh = false } = {}) {
  if (fresh) return null;
  const manifest = loadManifest();
  if (!manifest || !Object.hasOwn(manifest, key)) return null;
  return manifest[key];
}

/** Réinitialise le cache en mémoire (utile aux tests). */
export function resetManifestCache() {
  cachedPath = null;
  cachedManifest = undefined;
}
