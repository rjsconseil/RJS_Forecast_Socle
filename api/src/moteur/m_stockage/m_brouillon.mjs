// Brouillons paresseux, copie OBJET PAR OBJET (lecture sans copie) et gel profond (P2).
// Extrait de data-manager.mjs (Palier 4B) pour isoler la mécanique Proxy des brouillons.

/** P2 : l'état publié est gelé en profondeur — aucune écriture hors transaction n'est possible. */
export function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key in value) deepFreeze(value[key]);
  }
  return value;
}

const TOUCHED = new WeakMap();
const BASES = new WeakMap();
/** Façade de collection → { base, local: Map(id → copie ou objet écrit), deleted: Set(id) }. */
export const LOGS = new WeakMap();
export const own = (o, id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(o, id);
export const isCollection = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function draftCollection(base) {
  const local = new Map();
  const deleted = new Set();
  const read = (id) => {
    if (deleted.has(id)) return undefined;
    if (local.has(id)) return local.get(id);
    if (!own(base, id)) return undefined;
    const copy = structuredClone(base[id]);
    local.set(id, copy);
    return copy;
  };
  const present = (id) => typeof id === 'string' && !deleted.has(id) && (local.has(id) || own(base, id));
  const proxy = new Proxy({}, {
    get(target, id) { return present(id) ? read(id) : Reflect.get(target, id); },
    set(target, id, value) {
      if (typeof id !== 'string') return Reflect.set(target, id, value);
      deleted.delete(id);
      local.set(id, value);
      return true;
    },
    deleteProperty(target, id) {
      if (typeof id !== 'string') return Reflect.deleteProperty(target, id);
      local.delete(id);
      if (own(base, id)) deleted.add(id);
      return true;
    },
    has(target, id) { return present(id) || Reflect.has(target, id); },
    ownKeys() {
      const keys = deleted.size ? Object.keys(base).filter((id) => !deleted.has(id)) : Object.keys(base);
      for (const id of local.keys()) if (!own(base, id)) keys.push(id);
      return keys;
    },
    getOwnPropertyDescriptor(target, id) {
      if (!present(id)) return undefined;
      return { value: local.has(id) ? local.get(id) : base[id], writable: true, enumerable: true, configurable: true };
    },
    defineProperty(target, id, desc) {
      if (typeof id !== 'string' || !('value' in desc)) return false;
      deleted.delete(id);
      local.set(id, desc.value);
      return true;
    },
  });
  LOGS.set(proxy, { base, local, deleted });
  return proxy;
}

/**
 * Le brouillon diffère-t-il déjà de la vue d'où il part ? Seules les collections lues ou écrites sont comparées,
 * objet copié par objet copié (une lecture copie sans modifier) ; `same` compare deux valeurs JSON.
 */
export function brouillonModifie(draft, same) {
  const state = BASES.get(draft);
  if (!state) return false;
  if ((draft.journal ?? []).length !== (state.journal ?? []).length) return true;
  for (const key of Object.keys(draft)) {
    const desc = Object.getOwnPropertyDescriptor(draft, key);
    if (desc.get) {
      if (!TOUCHED.get(draft).has(key)) continue;
    } else if (key === 'journal') continue;
    const value = draft[key];
    const log = LOGS.get(value);
    if (!log) { if (!same(value, state[key])) return true; continue; }
    if (log.base !== state[key] || log.deleted.size) return true;
    for (const [id, next] of log.local) if (!own(log.base, id) || !same(next, log.base[id])) return true;
  }
  return false;
}

/** Une collection de ce brouillon a-t-elle pu changer ? Faux seulement si la transaction ne l'a jamais lue ni écrite. */
export const touchedIn = (draft, key) => !TOUCHED.has(draft) || TOUCHED.get(draft).has(key);
/** La vue publiée d'où part un brouillon (contrôle de sortie d'Object Management). */
export const baseOf = (draft) => BASES.get(draft) ?? null;

/** Changements effectifs de cette tentative, indépendants du découpage en partitions et du moteur physique. */
export function* changedObjects(changes) {
  for (const { upserts, deletes } of changes) {
    for (const [collection, id, object] of upserts) yield { collection, id, object };
    for (const [collection, id] of deletes) yield { collection, id, object: undefined };
  }
}

/**
 * Les objets d'une collection qui satisfont `predicate`, dans l'ordre de la collection. Sur une façade de brouillon,
 * le filtre lit les originaux gelés (ou la copie déjà faite) et seuls les objets retenus sont copiés ; ailleurs,
 * simple filtre.
 */
export function filterCollection(collection, predicate) {
  const log = collection && LOGS.get(collection);
  if (!log) return Object.values(collection ?? {}).filter(predicate);
  const { base, local, deleted } = log;
  const out = [];
  for (const id of Object.keys(base)) {
    if (deleted.has(id)) continue;
    if (predicate(local.has(id) ? local.get(id) : base[id])) out.push(collection[id]);
  }
  for (const [id, value] of local) if (!own(base, id) && predicate(value)) out.push(value);
  return out;
}

export function lazyDraft(state) {
  const draft = {};
  const touched = new Set();
  TOUCHED.set(draft, touched);
  BASES.set(draft, state);
  for (const key of Object.keys(state)) {
    const value = state[key];
    if (key === 'journal') { draft.journal = [...(value ?? [])]; continue; }
    if (value === null || typeof value !== 'object') { draft[key] = value; continue; }
    let copy;
    Object.defineProperty(draft, key, {
      enumerable: true,
      configurable: true,
      get() {
        if (!touched.has(key)) { touched.add(key); copy = isCollection(value) ? draftCollection(value) : structuredClone(value); }
        return copy;
      },
      set(next) { touched.add(key); copy = next; },
    });
  }
  return draft;
}

/** Brouillon de simulation : même copie à la demande qu'une transaction, sans écriture. */
export const draftOf = (state) => lazyDraft(state);

/**
 * Fige un brouillon de simulation pour le relire (métriques, index) : chaque collection touchée devient un objet gelé
 * qui reprend les originaux non copiés et les copies faites, sans rien recopier.
 */
export function readableDraft(draft) {
  const state = BASES.get(draft);
  if (!state) return draft;
  settle(draft, state);
  for (const key of Object.keys(draft)) {
    const log = LOGS.get(draft[key]);
    if (!log) continue;
    const out = {};
    for (const id of Object.keys(log.base)) if (!log.deleted.has(id)) out[id] = log.local.has(id) ? log.local.get(id) : log.base[id];
    for (const [id, value] of log.local) if (!own(log.base, id)) out[id] = value;
    draft[key] = Object.freeze(out);
  }
  return draft;
}

/** Fige le brouillon en objet ordinaire : les collections non touchées reprennent l'objet publié (même référence). */
export function settle(draft, state) {
  const touched = TOUCHED.get(draft);
  for (const key of Object.keys(draft)) {
    const desc = Object.getOwnPropertyDescriptor(draft, key);
    if (!desc.get) continue;
    const value = touched.has(key) ? draft[key] : state[key];
    Object.defineProperty(draft, key, { value, enumerable: true, configurable: true, writable: true });
  }
  return draft;
}
