// Contexte d'exécution isolé par instance moteur (`AsyncLocalStorage`) + cache réactif unifié (`m_cacheParametre`).
// Rend les tables vivantes (formats, seuils, listes, calculs, textes) 100 % hermétiques lorsque plusieurs
// instances coexistent dans le même processus Node, sans aucune duplication de gestion de signature.
import { AsyncLocalStorage } from 'node:async_hooks';

const M_RUNTIME = new AsyncLocalStorage();
const M_MODULE_SCOPE = new AsyncLocalStorage();
let m_dernierRuntimeActif = null;

export function createRuntimeContext() {
  return {
    /** Caches réactifs indexés par clé (alimentés par `m_cacheParametre`). */
    caches: new Map(),
    /** Lecture nommée de l'instance (`socle.lecture`), posée à l'ouverture. */
    lecture: null,
    /** Catalogues `M_*` figés chargés depuis PostgreSQL à l'ouverture (`null` en mode `sansBase`). */
    catalogues: null,
  };
}

/** Retourne le contexte runtime de l'instance active (AsyncLocalStorage en priorité, sinon dernière instance ouverte). */
export const currentRuntime = () => M_RUNTIME.getStore() ?? m_dernierRuntimeActif;

/** Libère la référence au dernier contexte actif lorsque son instance est fermée. */
export function releaseRuntime(runtime) {
  if (m_dernierRuntimeActif === runtime) m_dernierRuntimeActif = null;
}

/** Exécute `fn` dans le contexte runtime de `runtime` (sans surcoût si déjà actif). */
export function runWithRuntime(runtime, fn) {
  if (!runtime) return fn();
  m_dernierRuntimeActif = runtime;
  return M_RUNTIME.getStore() === runtime ? fn() : M_RUNTIME.run(runtime, fn);
}

/** Exécute `fn` dans un contexte runtime strictement isolé sans modifier le dernier contexte actif. */
export function runIsolated(runtime, fn) {
  return M_RUNTIME.run(runtime, fn);
}

/** Portée P1 du module actuellement en cours d'exécution (`AsyncLocalStorage`), ou `null` hors appel de module. */
export const currentModuleScope = () => M_MODULE_SCOPE.getStore() ?? null;

/** Exécute `fn` dans la portée P1 du module `scope` (propage le contrôle de sens unique à `lectureEnVigueur`). */
export function runWithModuleScope(scope, fn) {
  if (!scope) return fn();
  return M_MODULE_SCOPE.getStore() === scope ? fn() : M_MODULE_SCOPE.run(scope, fn);
}

const M_APPEL_SIGNE = new AsyncLocalStorage();

/** L'appel signé en cours (`{ signature, appId, moduleId }`, voir m_reglages/m_services_apps.mjs), ou `null`. */
export const appelSigne = () => M_APPEL_SIGNE.getStore() ?? null;

/** Exécute `fn` au nom de l'application qui appelle. */
export const runWithAppelSigne = (appel, fn) => M_APPEL_SIGNE.run(appel, fn);

/**
 * Cache réactif scopé à l'instance moteur active (avec repli hors instance) :
 * ne réévalue `recalculer(valeurActuelle)` que lorsque `signature` change.
 * Remplace les 6 implémentations dupliquées de cache par révision de paramètres (M5).
 * @template T
 * @param {string} clef
 * @param {{ creer?: () => T, reinitialiser?: ((v: T) => void) | null }} [options]
 */
export function m_cacheParametre(clef, { creer = () => /** @type {any} */ (null), reinitialiser = null } = {}) {
  const fallback = { sig: /** @type {string | null} */ (null), valeur: creer() };
  const slot = () => {
    const rt = currentRuntime();
    if (!rt) return fallback;
    let s = rt.caches.get(clef);
    if (!s) {
      s = { sig: null, valeur: creer() };
      rt.caches.set(clef, s);
    }
    return s;
  };
  return {
    /** @returns {T} */
    get: () => slot().valeur,
    /** @param {T} valeur */
    set: (valeur) => { slot().valeur = valeur; },
    /** @param {string} sig @param {(courante: T) => T | void} recalculer */
    synchroniser(sig, recalculer) {
      const s = slot();
      if (s.sig === sig) return false;
      s.sig = sig;
      const next = recalculer(s.valeur);
      if (next !== undefined) s.valeur = next;
      return true;
    },
    reinitialiser() {
      const s = slot();
      s.sig = null;
      if (reinitialiser) reinitialiser(s.valeur);
      else s.valeur = creer();
    },
  };
}
