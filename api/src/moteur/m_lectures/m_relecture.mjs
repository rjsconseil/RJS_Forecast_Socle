// Relecture sélective après écriture : pilotée à 100 % par le graphe vivant PostgreSQL
// (`M_lectures` + `M_procedures` + `M_FUNC_graphe_sql`, chargé à l'ouverture dans `engine.catalogues.dependancesLectures`).
// Zéro fichier JSON généré hors ligne (shared/dependances-lectures.json supprimé).
import { SYSTEM_PARTITION } from '../m_stockage/m_tables_noms.mjs';

/**
 * Les SELECT simples restent des projections sans curseur supplémentaire.
 * Chaque décision est contrôlée contre les lectures effectivement installées.
 */
export const SELECT_DIRECTS = Object.freeze({
  allocations: 'Projets dotés par clôture, vue historique déjà agrégée.',
  cycles: 'Statistiques de clôture par liaison, agrégat de la vue des bilans.',
  echeances: 'Occurrences non réglées, fonction SQL déjà bornée autour du jour.',
  monthly: 'Récurrences actives et totaux mensuels, une fenêtre par budget au jour lu.',
  operations: 'Projection des libellés et montants de mouvements comptabilisés.',
  overruns: 'Dépassements en attente uniquement, vue agrégée par budget.',
  payments: 'Flux agrégés par liaison, budget et période, clé composée.',
  postings: 'Mouvements des projets validés, date et source déjà résolues.',
  projects: 'Volumes et estimations par projet, vue de regroupement des tâches.',
  running: 'Cumul historique ordonné par capitalisation dans la vue.',
  tasks: 'Rattachement de la tâche et titre du projet, simple jointure.',
  wealth: 'Capitalisations agrégées par patrimoine, une ligne par stock.',
});

/** null signifie « relire intégralement ». Seul un delta local prouvé autorise une reprise. */
export function planRelecture({ changes, key, revision, jour, lots, engine }) {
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
  for (const [collection] of [...change.upserts, ...change.deletes]) {
    const table = engine.tables.get(collection);
    if (collection === 'creationRequests' && table && !tablesConnues.has(table)) continue;
    if (!tablesConnues.has(table) || table.startsWith('REG_')) return null;
    tables.add(table);
  }
  const relire = new Set();
  for (const table of tables) for (const nom of parTable.get(table) ?? []) relire.add(nom);
  if (relire.size === noms.length) return null;
  const conserves = Object.fromEntries(noms.filter((n) => !relire.has(n)).map((n) => [n, lots[n]]));
  return { noms: noms.filter((n) => relire.has(n)), conserves };
}
