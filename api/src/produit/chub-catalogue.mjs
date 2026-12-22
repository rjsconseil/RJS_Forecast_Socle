// Catalogue exécutable produit des demandes uniques CHUB (Central HUB).
// Aligne 1-pour-1 chaque demande normalisée `CHUB.<DOMAINE>.<ACTION>` sur sa cible Back-Office
// (3 demandes Socle CHUB.INTERFACE.* + l'intégralité des 82 routes BPM N3).
// Vérifié mécaniquement par `scripts/controle-chub.mjs` et `api/test/chub-bus.test.mjs`.

const d = (demande, domaine, acteur, methode, route, exposition, options = {}) => Object.freeze({
  demande,
  domaine,
  acteur,
  methode,
  route,
  exposition,
  effet: options.effet ?? (methode === 'GET' ? 'lecture' : 'mutation'),
  paramsChemin: Object.freeze([...route.matchAll(/:(\w+)/g)].map((m) => m[1])),
  idempotence: Boolean(options.idempotence),
  revision: Boolean(options.revision),
  parametresFixes: options.parametresFixes ? Object.freeze(options.parametresFixes) : null,
  aliasParams: options.aliasParams ? Object.freeze(options.aliasParams) : null,
});

export const CHUB_CATALOGUE = Object.freeze([
  // Domaine 0 — Branchement & Coquille neutre (3)
  d('CHUB.INTERFACE.RESOUDRE', 'interface', 'administration', 'GET', '/api/chub/interface', 'chub'),
  d('CHUB.INTERFACE.CONFIGURER', 'interface', 'administration', 'PUT', '/api/admin/parameters/:key', 'chub', { revision: true, parametresFixes: { key: 'chub.interfaceActive' } }),
  d('CHUB.INTERFACE.REINITIALISER', 'interface', 'administration', 'POST', '/api/admin/parameters/:key/reset', 'chub', { revision: true, parametresFixes: { key: 'chub.interfaceActive' } }),

  // Domaine 1 — Initialisation, Préparation & Composition (4)
  d('CHUB.COMPOSITION.PREPARATION.LIRE', 'composition', 'bpm', 'GET', '/api/bpm/preparation', 'bo-bpm'),
  d('CHUB.COMPOSITION.PREPARER', 'composition', 'bpm', 'POST', '/api/bpm/prepare', 'bo-bpm', { idempotence: true }),
  d('CHUB.DEMARRAGE.PROFIL.LIRE', 'composition', 'bpm', 'GET', '/api/bpm/setup', 'mpv+astra'),
  d('CHUB.DEMARRAGE.EXECUTER', 'composition', 'bpm', 'POST', '/api/bpm/setup', 'bo-bpm', { idempotence: true }),

  // Domaine 2 — Cycle, Horloge & Périodes (5)
  d('CHUB.CYCLE.HORLOGE.LIRE', 'cycle', 'bpm', 'GET', '/api/bpm/cycle/clock', 'bo-bpm'),
  d('CHUB.CYCLE.OUVRIR', 'cycle', 'bpm', 'POST', '/api/bpm/cycle/open', 'mpv+astra'),
  d('CHUB.CYCLE.CONFIGURER', 'cycle', 'bpm', 'PUT', '/api/bpm/cycle', 'mpv+astra', { revision: true }),
  d('CHUB.CYCLE.PERIODES.LISTER', 'cycle', 'bpm', 'GET', '/api/bpm/periods', 'bo-bpm'),
  d('CHUB.CYCLE.PERIODE_PAR_DATE.LIRE', 'cycle', 'bpm', 'GET', '/api/bpm/periods/by-date', 'bo-bpm'),

  // Domaine 3 — Pilotage, Tableau de bord, Chiffres & Météo (8)
  d('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/dashboard', 'mpv+astra'),
  d('CHUB.PILOTAGE.SYNTHESE.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/summary', 'mpv+astra'),
  d('CHUB.PILOTAGE.CHIFFRE.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/figures/:key', 'bo-bpm'),
  d('CHUB.PILOTAGE.GESTION_VIE.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/life-management', 'mpv+astra'),
  d('CHUB.PILOTAGE.METEO.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/meteo', 'astra'),
  d('CHUB.PILOTAGE.DIRECTIVES.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/directives', 'astra'),
  d('CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/financial-outlook', 'astra'),
  d('CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/impact', 'bo-bpm'),

  // Domaine 4 — Mouvements, Registre, Échéances & Budget type (10)
  d('CHUB.MOUVEMENTS.REGISTRE.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/register', 'mpv+astra'),
  d('CHUB.MOUVEMENTS.LIGNE.DETAIL', 'mouvements', 'bpm', 'GET', '/api/bpm/lines/:id', 'mpv+astra'),
  d('CHUB.MOUVEMENTS.REVENUS.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/incomes', 'bo-bpm'),
  d('CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/due', 'bo-bpm'),
  d('CHUB.BUDGET.TYPE.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/budget-type', 'mpv+astra'),
  d('CHUB.BUDGET.RECURRENCES.LISTER', 'mouvements', 'bpm', 'GET', '/api/bpm/recurrences', 'bo-bpm'),
  d('CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/project-flows', 'mpv+astra'),
  d('CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/reglements-par-cycle', 'mpv+astra'),
  d('CHUB.MOUVEMENTS.HISTORIQUE.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/history', 'mpv+astra'),
  d('CHUB.MOUVEMENTS.APERCU.SIMULER', 'mouvements', 'bpm', 'POST', '/api/bpm/operations/preview', 'mpv+astra', { effet: 'apercu' }),

  // Domaine 5 — Saisie & Cycle de vie des Opérations et Récurrences (10)
  d('CHUB.ENTREE.CREER', 'operations', 'bpm', 'POST', '/api/bpm/operations', 'mpv+astra', { idempotence: true }),
  d('CHUB.OPERATION.MODIFIER', 'operations', 'bpm', 'PUT', '/api/bpm/operations/:id', 'mpv+astra', { revision: true }),
  d('CHUB.OPERATION.REGLER', 'operations', 'bpm', 'POST', '/api/bpm/operations/:id/realize', 'mpv+astra', { revision: true }),
  d('CHUB.OPERATION.ANNULER_REGLEMENT', 'operations', 'bpm', 'POST', '/api/bpm/operations/:id/cancel-realization', 'mpv+astra', { revision: true }),
  d('CHUB.OPERATION.ANNULER', 'operations', 'bpm', 'POST', '/api/bpm/operations/:id/cancel', 'mpv+astra', { revision: true }),
  d('CHUB.RECURRENCE.MODIFIER', 'operations', 'bpm', 'PUT', '/api/bpm/recurrences/:id', 'mpv+astra', { revision: true }),
  d('CHUB.RECURRENCE.REGLER_ECHEANCE', 'operations', 'bpm', 'POST', '/api/bpm/recurrences/:id/settle', 'mpv+astra', { idempotence: true, aliasParams: { id: 'recurrenceId' } }),
  d('CHUB.RECURRENCE.ECARTER_ECHEANCE', 'operations', 'bpm', 'POST', '/api/bpm/recurrences/:id/skip', 'mpv+astra', { idempotence: true, aliasParams: { id: 'recurrenceId' } }),
  d('CHUB.RECURRENCE.RETABLIR_ECHEANCE', 'operations', 'bpm', 'POST', '/api/bpm/recurrences/:id/restore', 'mpv+astra', { revision: true, aliasParams: { id: 'recurrenceId' } }),
  d('CHUB.RECURRENCE.ANNULER', 'operations', 'bpm', 'POST', '/api/bpm/recurrences/:id/cancel', 'mpv+astra', { revision: true }),

  // Domaine 6 — Postes & Plafonds de dépenses (8)
  d('CHUB.POSTES.CATALOGUE.LIRE', 'postes', 'bpm', 'GET', '/api/bpm/cost-centers', 'mpv+astra'),
  d('CHUB.POSTES.CREER', 'postes', 'bpm', 'POST', '/api/bpm/cost-centers', 'mpv+astra', { idempotence: true }),
  d('CHUB.POSTES.SYNTHESE.LIRE', 'postes', 'bpm', 'GET', '/api/bpm/centers', 'mpv+astra'),
  d('CHUB.POSTES.DETAIL.LIRE', 'postes', 'bpm', 'GET', '/api/bpm/centers/:ref', 'mpv+astra'),
  d('CHUB.PLAFONDS.LIRE', 'postes', 'bpm', 'GET', '/api/bpm/spending-caps', 'mpv+astra'),
  d('CHUB.PLAFONDS.REVUE.LIRE', 'postes', 'bpm', 'GET', '/api/bpm/caps-review', 'bo-bpm'),
  d('CHUB.PLAFONDS.APERCU.SIMULER', 'postes', 'bpm', 'POST', '/api/bpm/caps/preview', 'mpv+astra', { effet: 'apercu' }),
  d('CHUB.PLAFONDS.DEFINIR', 'postes', 'bpm', 'PUT', '/api/bpm/caps', 'mpv+astra', { revision: true }),

  // Domaine 7 — Clôture de cycle & Bilans historiques (9)
  d('CHUB.CLOTURE.PARCOURS.LIRE', 'cloture', 'bpm', 'GET', '/api/bpm/closing', 'mpv+astra'),
  d('CHUB.CLOTURE.RESUME_CADRE.LIRE', 'cloture', 'bpm', 'GET', '/api/bpm/closing/brief', 'mpv+astra'),
  d('CHUB.CLOTURE.DECIDER', 'cloture', 'bpm', 'POST', '/api/bpm/closing/decisions', 'mpv+astra'),
  d('CHUB.CLOTURE.FINALISER', 'cloture', 'bpm', 'POST', '/api/bpm/closing/finalize', 'mpv+astra', { idempotence: true }),
  d('CHUB.CLOTURE.APERCU.LIRE', 'cloture', 'bpm', 'GET', '/api/bpm/closures/preview', 'bo-bpm'),
  d('CHUB.CLOTURES.LISTER', 'cloture', 'bpm', 'GET', '/api/bpm/closures', 'mpv+astra'),
  d('CHUB.CLOTURE.DIRECTE.EXECUTER', 'cloture', 'bpm', 'POST', '/api/bpm/closures', 'bo-bpm', { idempotence: true }),
  d('CHUB.BILANS.LISTER', 'cloture', 'bpm', 'GET', '/api/bpm/bilans', 'mpv+astra'),
  d('CHUB.BILANS.DETAIL.LIRE', 'cloture', 'bpm', 'GET', '/api/bpm/bilans/:periodKey', 'mpv+astra'),

  // Domaine 8 — Patrimoine, Vision, Projection & Objectifs datés (8)
  d('CHUB.PATRIMOINE.MODIFIER', 'patrimoine', 'bpm', 'PUT', '/api/bpm/patrimoine', 'astra', { revision: true }),
  d('CHUB.VISION.MODIFIER', 'patrimoine', 'bpm', 'PUT', '/api/bpm/vision', 'astra', { revision: true }),
  d('CHUB.PROJECTION.CALCULER', 'patrimoine', 'bpm', 'GET', '/api/bpm/projection', 'mpv+astra'),
  d('CHUB.OBJECTIFS.PROVISIONS.LIRE', 'patrimoine', 'bpm', 'GET', '/api/bpm/events', 'bo-bpm'),
  d('CHUB.OBJECTIFS.LISTER', 'patrimoine', 'bpm', 'GET', '/api/bpm/goals', 'mpv+astra'),
  d('CHUB.OBJECTIFS.CREER', 'patrimoine', 'bpm', 'POST', '/api/bpm/goals', 'mpv+astra', { idempotence: true }),
  d('CHUB.OBJECTIFS.MODIFIER', 'patrimoine', 'bpm', 'PUT', '/api/bpm/goals/:id', 'mpv+astra', { revision: true }),
  d('CHUB.OBJECTIFS.SUPPRIMER', 'patrimoine', 'bpm', 'POST', '/api/bpm/goals/:id/remove', 'mpv+astra', { revision: true }),

  // Domaine 9 — Projets de la vie, Tâches & Financement (20)
  d('CHUB.PROJETS.VUE_ENSEMBLE.LIRE', 'projets', 'bpm', 'GET', '/api/bpm/projects', 'mpv+astra'),
  d('CHUB.PROJETS.CREER', 'projets', 'bpm', 'POST', '/api/bpm/projects', 'mpv+astra', { idempotence: true }),
  d('CHUB.PROJETS.ADOPTER_NOYAU', 'projets', 'bpm', 'POST', '/api/bpm/projects/adopt', 'mpv+astra', { idempotence: true }),
  d('CHUB.PROJETS.DETAIL.LIRE', 'projets', 'bpm', 'GET', '/api/bpm/projects/:id', 'mpv+astra', { aliasParams: { id: 'coreProjectId' } }),
  d('CHUB.PROJETS.BRANCHES_VIE.LISTER', 'projets', 'bpm', 'GET', '/api/bpm/life-projects', 'bo-bpm'),
  d('CHUB.PROJETS.BRANCHE_VIE.CREER', 'projets', 'bpm', 'POST', '/api/bpm/life-projects', 'bo-bpm', { idempotence: true }),
  d('CHUB.TACHES.VUE_ENSEMBLE.LIRE', 'projets', 'bpm', 'GET', '/api/bpm/tasks', 'mpv+astra'),
  d('CHUB.TACHES.CREER', 'projets', 'bpm', 'POST', '/api/bpm/tasks', 'mpv+astra', { idempotence: true }),
  d('CHUB.PROJET.ENVELOPPE.ALLOUER', 'projets', 'bpm', 'PUT', '/api/bpm/project-budgets/:id/allocation', 'mpv+astra', { revision: true, aliasParams: { id: 'budgetId' } }),
  d('CHUB.PROJET.REGLES_COUT.MODIFIER', 'projets', 'bpm', 'PUT', '/api/bpm/project-budgets/:id/task-cost', 'mpv+astra', { revision: true, aliasParams: { id: 'budgetId' } }),
  d('CHUB.TACHE.PART.DEFINIR', 'projets', 'bpm', 'PUT', '/api/bpm/project-budgets/:id/shares/:taskId', 'mpv+astra', { revision: true, aliasParams: { id: 'budgetId' } }),
  d('CHUB.TACHE.PART.LIBERER', 'projets', 'bpm', 'POST', '/api/bpm/project-budgets/:id/shares/:taskId/release', 'mpv+astra', { revision: true, aliasParams: { id: 'budgetId' } }),
  d('CHUB.TACHE.RETOUR.CONFIGURER', 'projets', 'bpm', 'PUT', '/api/bpm/project-budgets/:id/returns/:taskId', 'mpv+astra', { revision: true, aliasParams: { id: 'budgetId' } }),
  d('CHUB.TACHE.BUDGET.DEMANDER', 'projets', 'bpm', 'POST', '/api/bpm/project-budgets/:id/requests/:taskId', 'mpv+astra', { idempotence: true, aliasParams: { id: 'budgetId' } }),
  d('CHUB.TACHE.BUDGET.DECIDER', 'projets', 'bpm', 'POST', '/api/bpm/task-budget-requests/:id/decision', 'mpv+astra', { revision: true, aliasParams: { id: 'requestId' } }),
  d('CHUB.PROJET.DEPASSEMENT.DEMANDER', 'projets', 'bpm', 'POST', '/api/bpm/project-budgets/:id/overruns', 'mpv+astra', { idempotence: true, aliasParams: { id: 'budgetId' } }),
  d('CHUB.PROJET.DEPASSEMENT.DECIDER', 'projets', 'bpm', 'POST', '/api/bpm/overruns/:id/decision', 'mpv+astra', { revision: true, aliasParams: { id: 'overrunId' } }),
  d('CHUB.PROJET.DEPASSEMENTS.FACTURER', 'projets', 'bpm', 'POST', '/api/bpm/overruns/bill', 'mpv+astra'),
  d('CHUB.PROJET.ABANDONNER', 'projets', 'bpm', 'POST', '/api/bpm/project-budgets/:id/abandon', 'mpv+astra', { revision: true, aliasParams: { id: 'budgetId' } }),
  d('CHUB.PROJET.REPRENDRE', 'projets', 'bpm', 'POST', '/api/bpm/project-budgets/:id/resume', 'mpv+astra', { revision: true, aliasParams: { id: 'budgetId' } }),
]);
