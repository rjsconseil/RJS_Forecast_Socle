// Arbitrage produit RJS Forecast des 12 lectures SELECT directes (sans procédure stockée).
// Hors moteur : vérifié contre M_lectures par api/test/relecture-unite-sql.test.mjs.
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
