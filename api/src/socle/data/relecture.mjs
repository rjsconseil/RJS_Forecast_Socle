// Graphe produit par l'installateur à partir de PARAM_procedures et des dépendances
// des SELECT. Le modèle décrit le SQL réel, sans seconde liste métier en JavaScript.
import { DEPENDANCES_LECTURES, lecturesAffectees } from '../../../../shared/dependances-lectures.mjs';
import { SYSTEM_PARTITION } from './engines/tables.mjs';

const catalogue = Object.keys(DEPENDANCES_LECTURES);
const tablesConnues = new Set(Object.values(DEPENDANCES_LECTURES).flatMap(d => d.tablesLues));

/**
 * Les SELECT simples restent des projections sans curseur supplémentaire.
 * Les deux séries dépendant du jour gardent la fenêtre SQL de la base.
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
  // Privilégie le graphe vivant calculé par PostgreSQL à l'ouverture (`PARAM_procedures` + `outils."FUNC_graphe_sql"`),
  // avec repli sur le cliché statique (`DEPENDANCES_LECTURES`) pour les tests unitaires sans moteur PG.
  const depLive = engine.catalogues?.dependancesLectures ?? null;
  const graphe = depLive?.graphe ?? DEPENDANCES_LECTURES;
  const connus = depLive?.tablesConnues ?? tablesConnues;
  const noms = engine.screenNames;
  const tailleAttendue = depLive ? Object.keys(graphe).length : catalogue.length;
  if (noms?.length !== tailleAttendue || new Set(noms).size !== tailleAttendue ||
      !noms.every(n => Object.hasOwn(graphe, n) && lots[n] instanceof Map)) return null;

  const tables = new Set();
  for (const [collection] of [...change.upserts, ...change.deletes]) {
    const table = engine.tables.get(collection);
    // Les reçus et le journal sont techniques. Aucune lecture métier ne les consulte.
    if (collection === 'creationRequests' && table && !connus.has(table)) continue;
    if (!connus.has(table) || table.startsWith('REG_')) return null;
    tables.add(table);
  }
  const relire = new Set();
  if (depLive) {
    for (const table of tables) for (const nom of depLive.parTable.get(table) ?? []) relire.add(nom);
  } else {
    for (const nom of lecturesAffectees(tables)) relire.add(nom);
  }
  if (relire.size === noms.length) return null;
  const conserves = Object.fromEntries(noms.filter(n => !relire.has(n)).map(n => [n, lots[n]]));
  return { noms: noms.filter(n => relire.has(n)), conserves };
}
