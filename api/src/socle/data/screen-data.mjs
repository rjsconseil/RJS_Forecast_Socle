// Lots préparés par la base pour une vue publiée. Aucune donnée calculée dans les objets persistés.
// Une vue immuable change à chaque révision. Les modules ne lisent jamais ces lots ici : ils passent par
// `socle.lecture(state, nom)` (lectures.mjs), qui prend le lot préparé ou son calcul sur brouillon.
import { today } from '../clock.mjs';
const snapshots = new WeakMap();
export const screenData = state => snapshots.get(state)?.data;

/**
 * Prépare en base les lots demandés (`null` : tous), pour la révision lue. Les lots d'une requête sont ceux des
 * lectures nommées qui déclarent sa page (voir lectures.mjs) : rien n'est déduit ici de l'adresse.
 */
export async function prepareScreens(engine, state, userId, revision, requested) {
  if (!engine.readScreens || revision == null) return;
  if (requested?.length === 0) return;
  const day = today();
  let entry = snapshots.get(state);
  if (entry?.day !== day) {
    entry = { day, data: { day }, pending: new Map() };
    snapshots.set(state, entry);
  }
  // Plusieurs écrans peuvent charger simultanément le même lot.
  const names = requested ?? engine.screenNames;
  const missing = names.filter(name => !entry.data[name] && !entry.pending.has(name));
  if (missing.length) {
    const ready = engine.readScreens(userId, revision, day, missing)
      .then(data => { if (data) Object.assign(entry.data, data); })
      .finally(() => { for (const key of missing) entry.pending.delete(key); });
    for (const name of missing) entry.pending.set(name, ready);
  }
  await Promise.all(new Set(names.map(name => entry.pending.get(name)).filter(Boolean)));
}
