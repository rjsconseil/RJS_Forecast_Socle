// Contexte d'exécution isolé par instance `socle` (AsyncLocalStorage) :
// rend les « tables vivantes » (formats, seuils, listes système, calculs du serveur)
// 100 % hermétiques lorsque plusieurs instances `createSocle()` coexistent dans le même processus Node,
// tout en gardant la compatibilité avec les tests directs qui appellent `socle.stateOf(ctx)` puis `euros()`/`calcul()`.
import { AsyncLocalStorage } from 'node:async_hooks';

const SOCLE_RUNTIME = new AsyncLocalStorage();
let lastActiveRuntime = null;

export function createRuntimeContext() {
  return {
    formats: null,
    formatsSig: null,
    seuils: new Map(),
    seuilsSig: null,
    listes: new Map(),
    listesSig: null,
    calculs: new Map(),
    calculsSig: null,
    rjsfTexte: {
      enVigueur: new Map(),
      textesSig: null,
      termes: null,
      reglages: null,
      forksEnVigueur: new Map(),
      signaturesDesForks: new Map(),
      rjsfSig: null,
    },
    /** Lecture nommée de l'instance (socle.lecture), posée à l'ouverture : les règles pures la lisent sans recevoir le socle. */
    lecture: null,
  };
}

/** Retourne le contexte runtime de l'instance `socle` active (AsyncLocalStorage en priorité, sinon dernière instance ouverte). */
export const currentRuntime = () => SOCLE_RUNTIME.getStore() ?? lastActiveRuntime;

/** Libère la référence au dernier contexte actif lorsque son `socle` est fermé. */
export function releaseRuntime(runtime) {
  if (lastActiveRuntime === runtime) lastActiveRuntime = null;
}

/** Exécute `fn` dans le contexte runtime de `runtime` (sans surcoût si déjà actif). */
export function runWithRuntime(runtime, fn) {
  if (!runtime) return fn();
  lastActiveRuntime = runtime;
  return SOCLE_RUNTIME.getStore() === runtime ? fn() : SOCLE_RUNTIME.run(runtime, fn);
}
