// Helpers purs de partitionnement et relecture de brouillon pour DataManager : composition de vue, calcul de diff,
// passes de relecture intermédiaires (UniteSql / SAVEPOINT), application en mémoire et fusion des lots relus.
import { DomainError, fail } from '../m_errors.mjs';
import {
  brouillonModifie, deepFreeze, isCollection, lazyDraft, LOGS, own, settle, touchedIn,
} from './m_draft.mjs';
import { JOURNAL_WINDOW, partitionOf, SYSTEM_PARTITION } from './m_table_names.mjs';
import { attacherLots, enregistrerBrouillon, screenData } from '../m_readings/m_screen_data.mjs';
import { avecIdentifiants } from './m_manager.mjs';

export const EMPTY = Object.freeze({});
/** Valeurs simples propres à chaque vue (calculées depuis les révisions des partitions). */
export const VIEW_SCALARS = new Set(['revision', 'updatedAt', 'journal', 'm_snapshots']);
/** Au plus autant de points de relecture par commande. */
export const MAX_RELECTURES = 24;

/** Une collection a-t-elle au moins un objet ? (sans construire la liste de ses clés) */
export const hasObjects = (o) => { for (const _ in o) return true; return false; };
export const sameJson = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Signature d'un état de brouillon (ses changements, sans l'horodatage de l'écriture). */
export const signatureDe = (changes) => JSON.stringify(
  changes.map((c) => [c.key, c.scalars, c.upserts, c.deletes, c.snapshots ?? [], c.journal, c.journalReset ?? false]),
);

/**
 * Lecture nommée faite sur un brouillon déjà modifié, à un point de la commande où la base n'a pas encore calculé les
 * lots : la passe s'arrête, la base les calcule pour l'état du brouillon à ce point (SAVEPOINT annulé), puis la
 * commande est rejouée depuis le début avec eux. Jamais visible hors du gestionnaire de données.
 */
export class RelectureNecessaire extends Error {
  constructor(changes, nom = null, rang = 0) {
    super('Lots à relire par la base pour ce point de la commande.');
    this.changes = changes;
    this.nom = nom;
    this.rang = rang;
  }
}

/** Vue complète : les lots de la vue, remplacés ligne à ligne par ceux relus pour les users écrits. */
export function reunirRelus(base, relus) {
  if (!base) return undefined;
  const out = { ...base };
  for (const lots of relus.values()) {
    for (const [nom, lignes] of Object.entries(lots)) {
      if (!(lignes instanceof Map)) continue;
      out[nom] = new Map([...(out[nom] ?? []), ...lignes]);
    }
  }
  return out;
}

/** Compose une vue gelée à partir de la partition système, d'une liste de partitions utilisateur et du journal. */
export function composeView(sys, parts, journal, defaultSchema) {
  /** @type {Record<string, unknown>} */
  const view = { schemaVersion: sys.scalars.schemaVersion ?? defaultSchema };
  view.revision = parts.reduce((n, p) => n + (p.revision ?? 0), sys.revision ?? 0);
  view.updatedAt = [sys, ...parts].map((p) => p.updatedAt).filter(Boolean).sort().at(-1) ?? null;
  for (const [k, v] of Object.entries(sys.scalars)) if (k !== 'schemaVersion') view[k] = v;
  view.migrations ??= [];
  view.journal = journal;
  for (const c of Object.keys(sys.collections)) {
    const pieces = [sys.collections[c], ...parts.map((p) => p.collections[c] ?? EMPTY)].filter(hasObjects);
    view[c] = pieces.length === 0 ? EMPTY : pieces.length === 1 ? pieces[0] : Object.freeze(Object.assign({}, ...pieces));
  }
  for (const p of parts) for (const c of Object.keys(p.collections)) if (!(c in view)) view[c] = p.collections[c];
  const snapPieces = [sys.snapshots ?? EMPTY, ...parts.map((p) => p.snapshots ?? EMPTY)].filter(hasObjects);
  view.m_snapshots = snapPieces.length === 0 ? EMPTY : snapPieces.length === 1 ? snapPieces[0] : Object.freeze(Object.assign({}, ...snapPieces));
  return Object.freeze(view);
}

/** Les changements d'un brouillon, rangés par partition, avec la révision attendue de chacune. */
export function computeChanges(base, draft, all, { parts, keys }) {
  const now = new Date().toISOString();
  const byKey = new Map();
  const change = (key) => {
    let c = byKey.get(key);
    if (!c) {
      const expected = parts.get(key)?.revision ?? null;
      c = { key, expected, revision: (expected ?? 0) + 1, updatedAt: now, scalars: [], upserts: [], deletes: [], snapshots: [], journal: [] };
      byKey.set(key, c);
    }
    return c;
  };
  const upsert = (c, id, prev, next) => {
    if (prev !== undefined && sameJson(prev, next)) return;
    const key = partitionOf(next);
    if (prev !== undefined && partitionOf(prev) !== key) {
      fail('WRITE_OUTSIDE_PARTITION', `L'objet ${id} ne peut pas changer de user.`, { principle: 'P5', collection: c, id });
    }
    change(key).upserts.push([c, id, next, prev === undefined]);
  };
  for (const k of new Set([...Object.keys(base), ...Object.keys(draft)])) {
    if (VIEW_SCALARS.has(k)) continue;
    const a = base[k];
    const b = draft[k];
    if (isCollection(a) || isCollection(b)) continue;
    if (!sameJson(a, b)) change(SYSTEM_PARTITION).scalars.push([k, b]);
  }
  for (const c of new Set([...Object.keys(base), ...Object.keys(draft)])) {
    if (VIEW_SCALARS.has(c) || !(isCollection(base[c]) || isCollection(draft[c]))) continue;
    if (!touchedIn(draft, c) && draft[c] === base[c]) continue;
    const before = base[c] ?? EMPTY;
    const after = draft[c] ?? EMPTY;
    const log = LOGS.get(after);
    if (log && log.base === before) {
      for (const [id, next] of log.local) upsert(c, id, own(before, id) ? before[id] : undefined, next);
      for (const id of log.deleted) change(partitionOf(before[id])).deletes.push([c, id]);
      continue;
    }
    for (const id of Object.keys(after)) upsert(c, id, before[id], after[id]);
    for (const id of Object.keys(before)) if (!(id in after)) change(partitionOf(before[id])).deletes.push([c, id]);
  }
  if (touchedIn(draft, 'm_snapshots') || draft.m_snapshots !== base.m_snapshots) {
    const beforeSnaps = base.m_snapshots ?? EMPTY;
    const afterSnaps = draft.m_snapshots ?? EMPTY;
    for (const id of Object.keys(afterSnaps)) {
      if (beforeSnaps[id] !== undefined && sameJson(beforeSnaps[id], afterSnaps[id])) continue;
      const snap = afterSnaps[id];
      change(partitionOf(snap)).snapshots.push(snap);
    }
  }
  const known = new Set(base.journal ?? []);
  for (const entry of draft.journal ?? []) if (!known.has(entry)) change(partitionOf(entry)).journal.push(entry);
  if ((base.journal ?? []).length && !(draft.journal ?? []).length) {
    const cible = all ? [SYSTEM_PARTITION, ...(keys ?? [])] : [...byKey.keys()];
    for (const key of cible) change(key).journalReset = true;
  }
  return [...byKey.values()];
}

/**
 * Applique des changements validés aux partitions en mémoire (sans relire la base). Les collections lues à la demande
 * n'y entrent jamais : la prochaine lecture les demandera à la base.
 */
export function applyChanges(changes, { parts, keys, store, onDemand = new Set() }) {
  for (const change of changes) {
    if (change.key !== SYSTEM_PARTITION) keys?.add(change.key);
    const cached = parts.get(change.key);
    if (!cached && change.expected !== null) continue;
    const part = cached ?? { key: change.key, scalars: {}, collections: {}, snapshots: {}, journal: [] };
    const collections = { ...part.collections };
    const edited = new Map();
    const edit = (c) => edited.get(c) ?? edited.set(c, { ...(collections[c] ?? {}) }).get(c);
    for (const [c, id, object] of change.upserts) if (!onDemand.has(c)) edit(c)[id] = deepFreeze(object);
    for (const [c, id] of change.deletes) if (!onDemand.has(c)) delete edit(c)[id];
    for (const [c, objects] of edited) collections[c] = Object.freeze(objects);
    let snapshots = part.snapshots ?? {};
    if (change.snapshots?.length) {
      snapshots = { ...snapshots };
      for (const s of change.snapshots) snapshots[s.id] = deepFreeze(s);
    }
    const scalars = { ...part.scalars };
    for (const [k, v] of change.scalars) { if (v === undefined) delete scalars[k]; else scalars[k] = v; }
    const journal = change.journalReset ? [...change.journal] : [...part.journal, ...change.journal].slice(-JOURNAL_WINDOW);
    store({ key: change.key, revision: change.revision, updatedAt: change.updatedAt, scalars, collections, snapshots, journal });
  }
}

function jouerPasse(base, fn, all, ctx, { notes = null, rejoue = null, points = [] }) {
  const draft = lazyDraft(base);
  const passe = { draft, notes, besoin: null, result: /** @type {any} */ (undefined) };
  let rang = -1;
  let signature = null;
  enregistrerBrouillon(draft, (nom = null) => {
    if (!brouillonModifie(draft, sameJson)) {
      const sd = screenData(base);
      if (sd && (!nom || sd[nom])) return sd;
      passe.besoin ??= { changes: [], nom, rang: -1, surBase: true };
      throw new RelectureNecessaire([], nom, -1);
    }
    const changes = computeChanges(base, draft, all, ctx);
    const sig = signatureDe(changes);
    if (sig !== signature) { signature = sig; rang += 1; }
    const point = points[rang];
    if (point && (!nom || point[nom])) return point;
    passe.besoin ??= { changes, nom, rang, surBase: false };
    throw new RelectureNecessaire(changes, nom, rang);
  });
  try {
    passe.result = avecIdentifiants({ notes, rejoue }, () => fn(draft));
  } catch (err) {
    if (!(err instanceof RelectureNecessaire)) throw err;
    passe.besoin ??= { changes: err.changes, nom: err.nom, rang: err.rang, surBase: err.rang < 0 };
    return passe;
  }
  if (passe.besoin) return passe;
  if (!passe.result?.unchanged) settle(draft, base);
  return passe;
}

/** Passes successives d'une commande jusqu'à disposer de tous les lots relus sur brouillon. */
export async function executerPasses({ key, base, fn, all, jour, parts, keys, stats, screenCount, apercuDe, lireBase = null }) {
  const points = [];
  let relectures = 0;
  let passe = jouerPasse(base, fn, all, { parts, keys }, { notes: new Map(), points });
  while (passe.besoin) {
    if (relectures >= MAX_RELECTURES) throw new DomainError('PERSISTENCE_UNAVAILABLE', 'Trop de relectures pour une seule écriture.', { relectures });
    relectures += 1;
    const { changes, nom, rang, surBase } = passe.besoin;
    if (surBase && !all && lireBase) {
      const noms = nom ? [nom] : null;
      const relus = await lireBase(jour, noms);
      attacherLots(base, jour, relus);
      stats.relecturesBrouillon += 1;
      stats.lotsRelusBrouillon += noms ? noms.length : screenCount;
      passe = jouerPasse(base, fn, all, { parts, keys }, { notes: new Map(), rejoue: passe.notes, points });
      continue;
    }
    const noms = !all && nom ? [nom] : null;
    const { lots } = await apercuDe(changes, jour, noms);
    stats.relecturesBrouillon += 1;
    stats.lotsRelusBrouillon += noms ? noms.length : screenCount;
    if (all) {
      points[rang] = reunirRelus(screenData(base), lots);
    } else {
      const relus = lots.get(key) ?? {};
      points[rang] = { ...(points[rang] ?? { day: jour }), ...relus };
    }
    passe = jouerPasse(base, fn, all, { parts, keys }, { notes: new Map(), rejoue: passe.notes, points });
  }
  return passe;
}
