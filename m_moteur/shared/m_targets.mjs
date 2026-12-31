// Cibles sémantiques neutres (DEC-03) : décrivent la destination métier d'un lien ou d'un renvoi
// sans présumer du préfixe d'URL ni de l'interface (BPM-Astra, Mon projet de vie, ou future interface).
// Aligné sur le vocabulaire déjà posé par `api/src/modules/mon-projet-de-vie/closing-checks.mjs`.

export const SEMANTIC_PAGES = Object.freeze([
  'home',
  'mouvements',
  'calendrier',
  'projets',
  'taches',
  'budget',
  'plafonds',
  'patrimoine',
  'objectif',
  'echeances-objectifs',
  'cloture',
  'cloture-reglages',
  'bilans',
  'echeances',
  'financement',
  'meteo',
  'meteo-projet-de-vie',
  'meteo-gestion-de-projet',
  'meteo-patrimoine',
]);

export const SEMANTIC_TARGET_KINDS = Object.freeze([
  'page',
  'line',
  'project',
  'task',
  'center',
  'decisions',
  'goal',
  'core-project',
  'core-tasks',
]);

/** Vérifie qu'un modèle de cible (configuration calendrier ou cible résolue) est bien formé. */
export function isValidTargetTemplate(cible) {
  if (!cible || typeof cible !== 'object' || Array.isArray(cible)) return false;
  if (!SEMANTIC_TARGET_KINDS.includes(cible.kind)) return false;
  for (const [k, v] of Object.entries(cible)) {
    if (k === 'kind') continue;
    if (v !== null && v !== undefined && typeof v !== 'string') return false;
  }
  if (cible.kind === 'page' && (!cible.page || !SEMANTIC_PAGES.includes(cible.page))) return false;
  if (cible.kind === 'line' && !cible.id) return false;
  if (cible.kind === 'project' && !cible.coreProjectId) return false;
  if (cible.kind === 'task' && !cible.id) return false;
  if (cible.kind === 'center' && !cible.id) return false;
  if (cible.kind === 'core-project' && !cible.id) return false;
  return true;
}

/**
 * Interpole un modèle de cible (ex. `{ kind: 'line', id: '{id}', page: 'mouvements' }`)
 * à l'aide d'une fonction `fill(template) => string`.
 */
export function interpolateTarget(template, fillFn) {
  if (!template || typeof template !== 'object') return null;
  const out = {};
  for (const [k, v] of Object.entries(template)) {
    if (k === 'kind') { out.kind = v; continue; }
    if (v === null || v === undefined) { out[k] = v; continue; }
    out[k] = typeof v === 'string' && v.includes('{') ? fillFn(v) : v;
  }
  return out;
}
