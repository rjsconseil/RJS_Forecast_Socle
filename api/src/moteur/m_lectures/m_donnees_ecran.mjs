// Lots préparés par la base pour une vue publiée. Aucune donnée calculée dans les objets persistés.
// Une vue immuable change à chaque révision. Les modules ne lisent jamais ces lots ici : ils passent par
// `socle.lecture(state, nom)` (lectures.mjs).
import { today } from '../m_horloge.mjs';
const snapshots = new WeakMap();
export const screenData = state => snapshots.get(state)?.data;

/** Lots d'un brouillon de transaction : fournis par le gestionnaire de données qui l'a ouvert (data-manager.mjs). */
const brouillons = new WeakMap();
export function enregistrerBrouillon(draft, lots) { brouillons.set(draft, lots); }

/** Les lots calculés par la base pour un état : vue publiée (ou aperçu), sinon brouillon en cours (`nom` optionnel). */
export const lotsDe = (state, nom = null) => (state ? screenData(state) ?? brouillons.get(state)?.(nom) : undefined);

/**
 * Prépare en base les lots demandés (`null` : tous), pour la révision lue. Les lots d'une requête sont ceux des
 * lectures nommées qui déclarent sa page (voir lectures.mjs) : rien n'est déduit ici de l'adresse.
 */
export async function prepareScreens(engine, state, userId, revision, requested) {
  if (!engine.readScreens || revision == null) return;
  if (requested?.length === 0) return;
  const day = today();
  let entry = snapshots.get(state);
  // Lots périmés (réglages changés depuis) : ceux que la vue avait sont relus avec ceux demandés.
  const perimes = entry?.day === day && entry.perime ? Object.keys(entry.data).filter((k) => k !== 'day') : [];
  if (entry?.day !== day || entry?.perime) {
    entry = { day, data: { day }, pending: new Map() };
    snapshots.set(state, entry);
  }
  // Plusieurs écrans peuvent charger simultanément le même lot.
  const names = requested ? [...new Set([...requested, ...perimes])] : engine.screenNames;
  const missing = names.filter(name => !entry.data[name] && !entry.pending.has(name));
  if (missing.length) {
    const ready = engine.readScreens(userId, revision, day, missing)
      .then(data => { if (data) Object.assign(entry.data, data); })
      .finally(() => { for (const key of missing) entry.pending.delete(key); });
    for (const name of missing) entry.pending.set(name, ready);
  }
  await Promise.all(new Set(names.map(name => entry.pending.get(name)).filter(Boolean)));
}

/**
 * Les lots demandés (`null` : tous) sont-ils là pour cette vue ? Non quand un autre serveur a écrit entre la lecture des
 * données et celle des lots : la base refuse de calculer pour une révision dépassée, et la vue est à relire.
 */
export function lotsPrets(engine, state, requested) {
  if (!engine.readScreens) return true;
  const names = requested ?? engine.screenNames;
  if (!names.length) return true;
  const entry = snapshots.get(state);
  return entry?.day === today() && !entry.perime && names.every((name) => entry.data[name]);
}

/**
 * Attache à une vue publiée les lots relus par la base dans la transaction qui l'a écrite (sgbd.commit) : ils
 * valent pour cette révision et ce jour, sans nouvelle lecture.
 */
export function attacherLots(state, day, data) {
  if (!state || !data) return;
  let entry = snapshots.get(state);
  if (entry?.day !== day) {
    entry = { day, data: { day }, pending: new Map() };
    snapshots.set(state, entry);
  }
  Object.assign(entry.data, data);
}

/** Une vue recomposée pour la même révision du user (partition système changée) garde les lots de la précédente. */
export function reprendreLots(precedente, vue, { perimes = false } = {}) {
  const entry = snapshots.get(precedente);
  if (entry && !snapshots.has(vue)) snapshots.set(vue, perimes ? { ...entry, perime: true } : entry);
}
