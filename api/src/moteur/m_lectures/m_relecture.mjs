// Relecture sélective après écriture : pilotée à 100 % par le graphe vivant PostgreSQL
// (`M_lectures` + `M_procedures` + `M_FUNC_graphe_sql`, chargé à l'ouverture dans `engine.catalogues.dependancesLectures`).
// Zéro couplage produit : aucune lecture métier nommée ici.
import { SYSTEM_PARTITION } from '../m_stockage/m_tables_noms.mjs';

/**
 * Ce qu'une écriture ne peut pas changer, d'après la réserve des natures (`reserve`, voir `m_om.owned`) : une lecture ne
 * voit pas les lignes réservées, sauf si elle déclare `reserve: 'seules'` (elle ne lit que celles-là) ou `'aussi'`.
 */
export const reservesDe = (natures, lectures) => ({
  champs: new Map(natures.filter((n) => n.reserve).map((n) => [n.collection, n.reserve])),
  lectures: new Map([...lectures.values()].filter((l) => l.reserve).map((l) => [l.nom, l.reserve])),
});

/** `'seules'` : les lignes écrites sont toutes réservées, avant comme après ; `'aucune'` : aucune ne l'est ; sinon `null`. */
function reserveEcrite(change, collection, champ, base) {
  const avant = (id) => base?.[collection]?.[id];
  const lignes = [
    ...change.upserts.filter(([c]) => c === collection).flatMap(([, id, apres, cree]) => (cree ? [apres] : [avant(id), apres])),
    ...change.deletes.filter(([c]) => c === collection).map(([, id]) => avant(id)),
  ];
  if (lignes.some((l) => !l)) return null;
  const reservees = lignes.filter((l) => l[champ]).length;
  return reservees === 0 ? 'aucune' : reservees === lignes.length ? 'seules' : null;
}

/**
 * null signifie « relire intégralement ». Seul un delta local prouvé autorise une reprise.
 * @param {{ changes: any[], key: string, revision: number | null, jour: string, lots: any, engine: any, base?: any, reserves?: ReturnType<typeof reservesDe> | null }} options
 */
export function planRelecture({ changes, key, revision, jour, lots, engine, base = null, reserves = null }) {
  if (!key || key === SYSTEM_PARTITION || changes.length !== 1 || !lots || lots.day !== jour) return null;
  const [change] = changes;
  if (change.key !== key || revision == null || change.expected !== revision ||
      change.revision !== revision + 1 || change.scalars?.length || change.journalReset) return null;
  const depLive = engine.catalogues?.dependancesLectures ?? null;
  if (!depLive) return null;
  const { graphe, parTable, tablesConnues } = depLive;
  const noms = engine.screenNames;
  const tailleAttendue = Object.keys(graphe).length;
  if (noms?.length !== tailleAttendue || new Set(noms).size !== tailleAttendue ||
      !noms.every((n) => Object.hasOwn(graphe, n) && lots[n] instanceof Map)) return null;

  const tables = new Set();
  /** Tables dont toutes les lignes écrites sont réservées, ou dont aucune ne l'est. */
  const ecrites = new Map();
  for (const [collection] of [...change.upserts, ...change.deletes]) {
    const table = engine.tables.get(collection);
    if (collection === 'creationRequests' && table && !tablesConnues.has(table)) continue;
    if (!tablesConnues.has(table) || table.startsWith('REG_')) return null;
    if (!tables.has(table)) {
      const champ = reserves?.champs.get(collection);
      const reserve = champ ? reserveEcrite(change, collection, champ, base) : null;
      if (reserve) ecrites.set(table, reserve);
    }
    tables.add(table);
  }
  if (change.snapshots?.length) {
    if (tablesConnues.has('M_snapshots')) tables.add('M_snapshots');
    if (tablesConnues.has('M_snapshot_items')) tables.add('M_snapshot_items');
  }
  const relire = new Set();
  for (const table of tables) {
    const inutile = { seules: 'aucune', aucune: 'seules' }[ecrites.get(table)];
    for (const nom of parTable.get(table) ?? []) if ((reserves?.lectures.get(nom) ?? 'aucune') !== inutile) relire.add(nom);
  }
  if (relire.size === noms.length) return null;
  const conserves = Object.fromEntries(noms.filter((n) => !relire.has(n)).map((n) => [n, lots[n]]));
  return { noms: noms.filter((n) => relire.has(n)), conserves };
}
