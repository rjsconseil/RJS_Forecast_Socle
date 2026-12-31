// Demandes CHUB propres à l'application N3 « Mon projet de vie » (89 capacités : 74 exposées à l'écran, 15 back-office).
// Déclarées ici et assemblées automatiquement dans `api/src/produit/chub-catalogue.mjs` via `shared/applications/mon-projet-de-vie.json`,
// sur le même modèle exact que `famille` et `financer`. Aucune demande métier personnelle n'est codée en dur dans CHUB.
const PROJECTION_ALERTES_PLAFONDS = Object.freeze({ dupliquerClasse1: Object.freeze(['capAlerts']) });
const BO = 'mon-projet-de-vie-bo';

export default [
  // Domaine 1 — Initialisation, Préparation & Composition (4)
  { demande: 'CHUB.COMPOSITION.PREPARATION.LIRE', domaine: 'composition', methode: 'GET', route: '/preparation', exposition: BO },
  { demande: 'CHUB.COMPOSITION.PREPARER', domaine: 'composition', methode: 'POST', route: '/prepare', exposition: BO, idempotence: true },
  { demande: 'CHUB.DEMARRAGE.PROFIL.LIRE', domaine: 'composition', methode: 'GET', route: '/setup' },
  { demande: 'CHUB.DEMARRAGE.EXECUTER', domaine: 'composition', methode: 'POST', route: '/setup', exposition: BO, idempotence: true, revision: true },

  // Domaine 2 — Cycle, Horloge & Périodes (5)
  { demande: 'CHUB.CYCLE.HORLOGE.LIRE', domaine: 'cycle', methode: 'GET', route: '/cycle/clock', exposition: BO },
  { demande: 'CHUB.CYCLE.OUVRIR', domaine: 'cycle', methode: 'POST', route: '/cycle/open', idempotenceEtat: true },
  { demande: 'CHUB.CYCLE.CONFIGURER', domaine: 'cycle', methode: 'PUT', route: '/cycle', revision: true },
  { demande: 'CHUB.CYCLE.PERIODES.LISTER', domaine: 'cycle', methode: 'GET', route: '/periods', exposition: BO },
  { demande: 'CHUB.CYCLE.PERIODE_PAR_DATE.LIRE', domaine: 'cycle', methode: 'GET', route: '/periods/by-date', exposition: BO },

  // Domaine 3 — Pilotage, Tableau de bord, Chiffres & Météo (8)
  { demande: 'CHUB.PILOTAGE.TABLEAU_BORD.LIRE', domaine: 'pilotage', methode: 'GET', route: '/dashboard' },
  { demande: 'CHUB.PILOTAGE.SYNTHESE.LIRE', domaine: 'pilotage', methode: 'GET', route: '/summary' },
  { demande: 'CHUB.PILOTAGE.CHIFFRE.LIRE', domaine: 'pilotage', methode: 'GET', route: '/figures/:key' },
  { demande: 'CHUB.PILOTAGE.GESTION_VIE.LIRE', domaine: 'pilotage', methode: 'GET', route: '/life-management' },
  { demande: 'CHUB.PILOTAGE.METEO.LIRE', domaine: 'pilotage', methode: 'GET', route: '/meteo' },
  { demande: 'CHUB.PILOTAGE.DIRECTIVES.LIRE', domaine: 'pilotage', methode: 'GET', route: '/directives' },
  { demande: 'CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE', domaine: 'pilotage', methode: 'GET', route: '/financial-outlook' },
  { demande: 'CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE', domaine: 'pilotage', methode: 'GET', route: '/impact', exposition: BO },

  // Domaine 4 — Mouvements, Registre, Échéances & Budget type (10)
  { demande: 'CHUB.MOUVEMENTS.REGISTRE.LIRE', domaine: 'mouvements', methode: 'GET', route: '/register' },
  { demande: 'CHUB.MOUVEMENTS.LIGNE.DETAIL', domaine: 'mouvements', methode: 'GET', route: '/lines/:id' },
  { demande: 'CHUB.MOUVEMENTS.REVENUS.LIRE', domaine: 'mouvements', methode: 'GET', route: '/incomes', exposition: BO },
  { demande: 'CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE', domaine: 'mouvements', methode: 'GET', route: '/due', exposition: BO },
  { demande: 'CHUB.BUDGET.TYPE.LIRE', domaine: 'mouvements', methode: 'GET', route: '/budget-type' },
  { demande: 'CHUB.BUDGET.RECURRENCES.LISTER', domaine: 'mouvements', methode: 'GET', route: '/recurrences', exposition: BO },
  { demande: 'CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE', domaine: 'mouvements', methode: 'GET', route: '/project-flows' },
  { demande: 'CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE', domaine: 'mouvements', methode: 'GET', route: '/reglements-par-cycle' },
  { demande: 'CHUB.MOUVEMENTS.HISTORIQUE.LIRE', domaine: 'mouvements', methode: 'GET', route: '/history' },
  { demande: 'CHUB.MOUVEMENTS.APERCU.SIMULER', domaine: 'mouvements', methode: 'POST', route: '/operations/preview', effet: 'apercu', projection: PROJECTION_ALERTES_PLAFONDS },
  {
    demande: 'CHUB.MOUVEMENTS.IMPORT.APERCEVOIR',
    domaine: 'mouvements',
    methode: 'POST',
    route: '/operations/import/preview',
    effet: 'apercu',
    schema: {
      entree: {
        type: 'object',
        required: ['contenu'],
        additionalProperties: false,
        properties: {
          contenu: { type: 'string', minLength: 1 },
          format: { type: 'string', enum: ['auto', 'csv', 'ofx'] },
          budgetId: { type: ['string', 'null'] },
          defaultCostCenterRef: { type: ['string', 'null'] },
          reglesCategorisation: {
            type: 'array',
            maxItems: 100,
            items: {
              type: 'object',
              required: ['motif', 'costCenterRef'],
              additionalProperties: false,
              properties: {
                motif: { type: 'string', minLength: 1, maxLength: 80 },
                costCenterRef: { type: 'string', minLength: 1, maxLength: 80 },
                direction: { type: 'string', enum: ['charge', 'income'] },
              },
            },
          },
        },
      },
    },
  },

  // Domaine 5 — Saisie & Cycle de vie des Opérations et Récurrences (11)
  { demande: 'CHUB.ENTREE.CREER', domaine: 'operations', methode: 'POST', route: '/operations', idempotence: true, projection: PROJECTION_ALERTES_PLAFONDS },
  {
    demande: 'CHUB.MOUVEMENTS.IMPORT.EXECUTER',
    domaine: 'operations',
    methode: 'POST',
    route: '/operations/import',
    idempotence: true,
    exigerCleChub: true,
    projection: PROJECTION_ALERTES_PLAFONDS,
    schema: {
      entree: {
        type: 'object',
        additionalProperties: false,
        properties: {
          requestKey: { type: 'string', minLength: 8, maxLength: 200 },
          contenu: { type: 'string', minLength: 1 },
          format: { type: 'string', enum: ['auto', 'csv', 'ofx'] },
          budgetId: { type: ['string', 'null'] },
          defaultCostCenterRef: { type: ['string', 'null'] },
          status: { type: 'string', enum: ['planned', 'realized'] },
          ignorerDoublons: { type: 'boolean' },
          ignorerDoublonsProbables: { type: 'boolean' },
          reglesCategorisation: {
            type: 'array',
            maxItems: 100,
            items: {
              type: 'object',
              required: ['motif', 'costCenterRef'],
              additionalProperties: false,
              properties: {
                motif: { type: 'string', minLength: 1, maxLength: 80 },
                costCenterRef: { type: 'string', minLength: 1, maxLength: 80 },
                direction: { type: 'string', enum: ['charge', 'income'] },
              },
            },
          },
          lignes: {
            type: 'array',
            maxItems: 500,
            items: {
              type: 'object',
              required: ['date', 'direction', 'label', 'amount'],
              properties: {
                date: { type: 'string', format: 'date' },
                direction: { type: 'string', enum: ['charge', 'income'] },
                label: { type: 'string', minLength: 1, maxLength: 140 },
                amount: { type: 'number', minimum: 0.01 },
                costCenterRef: { type: ['string', 'null'] },
                fitId: { type: ['string', 'null'] },
                malgreDoublon: { type: 'boolean' },
              },
            },
          },
        },
      },
    },
  },
  { demande: 'CHUB.OPERATION.MODIFIER', domaine: 'operations', methode: 'PUT', route: '/operations/:id', revision: true, projection: PROJECTION_ALERTES_PLAFONDS },
  { demande: 'CHUB.OPERATION.REGLER', domaine: 'operations', methode: 'POST', route: '/operations/:id/realize', revision: true, projection: PROJECTION_ALERTES_PLAFONDS },
  { demande: 'CHUB.OPERATION.ANNULER_REGLEMENT', domaine: 'operations', methode: 'POST', route: '/operations/:id/cancel-realization', revision: true },
  { demande: 'CHUB.OPERATION.ANNULER', domaine: 'operations', methode: 'POST', route: '/operations/:id/cancel', revision: true },
  { demande: 'CHUB.RECURRENCE.MODIFIER', domaine: 'operations', methode: 'PUT', route: '/recurrences/:id', revision: true, projection: PROJECTION_ALERTES_PLAFONDS },
  { demande: 'CHUB.RECURRENCE.REGLER_ECHEANCE', domaine: 'operations', methode: 'POST', route: '/recurrences/:id/settle', idempotence: true, aliasParams: { id: 'recurrenceId' }, projection: PROJECTION_ALERTES_PLAFONDS },
  { demande: 'CHUB.RECURRENCE.ECARTER_ECHEANCE', domaine: 'operations', methode: 'POST', route: '/recurrences/:id/skip', idempotence: true, aliasParams: { id: 'recurrenceId' } },
  { demande: 'CHUB.RECURRENCE.RETABLIR_ECHEANCE', domaine: 'operations', methode: 'POST', route: '/recurrences/:id/restore', revision: true, aliasParams: { id: 'recurrenceId' } },
  { demande: 'CHUB.RECURRENCE.ANNULER', domaine: 'operations', methode: 'POST', route: '/recurrences/:id/cancel', revision: true },

  // Domaine 6 — Postes & Plafonds de dépenses (8)
  { demande: 'CHUB.POSTES.CATALOGUE.LIRE', domaine: 'postes', methode: 'GET', route: '/cost-centers' },
  { demande: 'CHUB.POSTES.CREER', domaine: 'postes', methode: 'POST', route: '/cost-centers', idempotence: true },
  { demande: 'CHUB.POSTES.SYNTHESE.LIRE', domaine: 'postes', methode: 'GET', route: '/centers' },
  { demande: 'CHUB.POSTES.DETAIL.LIRE', domaine: 'postes', methode: 'GET', route: '/centers/:ref' },
  { demande: 'CHUB.PLAFONDS.LIRE', domaine: 'postes', methode: 'GET', route: '/spending-caps' },
  { demande: 'CHUB.PLAFONDS.REVUE.LIRE', domaine: 'postes', methode: 'GET', route: '/caps-review', exposition: BO },
  { demande: 'CHUB.PLAFONDS.APERCU.SIMULER', domaine: 'postes', methode: 'POST', route: '/caps/preview', effet: 'apercu' },
  { demande: 'CHUB.PLAFONDS.DEFINIR', domaine: 'postes', methode: 'PUT', route: '/caps', revision: true },

  // Domaine 7 — Clôture de cycle & Bilans historiques (9)
  { demande: 'CHUB.CLOTURE.PARCOURS.LIRE', domaine: 'cloture', methode: 'GET', route: '/closing' },
  { demande: 'CHUB.CLOTURE.RESUME_CADRE.LIRE', domaine: 'cloture', methode: 'GET', route: '/closing/brief' },
  { demande: 'CHUB.CLOTURE.DECIDER', domaine: 'cloture', methode: 'POST', route: '/closing/decisions', revision: true, exigerRevisionChub: true },
  { demande: 'CHUB.CLOTURE.FINALISER', domaine: 'cloture', methode: 'POST', route: '/closing/finalize', idempotence: true },
  { demande: 'CHUB.CLOTURE.APERCU.LIRE', domaine: 'cloture', methode: 'GET', route: '/closures/preview', exposition: BO },
  { demande: 'CHUB.CLOTURES.LISTER', domaine: 'cloture', methode: 'GET', route: '/closures' },
  { demande: 'CHUB.CLOTURE.DIRECTE.EXECUTER', domaine: 'cloture', methode: 'POST', route: '/closures', exposition: BO, idempotence: true },
  { demande: 'CHUB.BILANS.LISTER', domaine: 'cloture', methode: 'GET', route: '/bilans' },
  { demande: 'CHUB.BILANS.DETAIL.LIRE', domaine: 'cloture', methode: 'GET', route: '/bilans/:periodKey' },

  // Domaine 8 — Patrimoine, Vision, Projection, Objectifs datés & Actifs (15)
  { demande: 'CHUB.PATRIMOINE.MODIFIER', domaine: 'patrimoine', methode: 'PUT', route: '/patrimoine', revision: true },
  { demande: 'CHUB.PATRIMOINE.DETAIL.LIRE', domaine: 'patrimoine', methode: 'GET', route: '/patrimoine/detail' },
  { demande: 'CHUB.PATRIMOINE.ACTIFS.LISTER', domaine: 'patrimoine', methode: 'GET', route: '/patrimoine/assets' },
  { demande: 'CHUB.PATRIMOINE.ACTIFS.LIRE', domaine: 'patrimoine', methode: 'GET', route: '/patrimoine/assets/:id', aliasParams: { id: 'assetId' } },
  { demande: 'CHUB.PATRIMOINE.ACTIFS.CREER', domaine: 'patrimoine', methode: 'POST', route: '/patrimoine/assets', idempotence: true },
  { demande: 'CHUB.PATRIMOINE.ACTIFS.MODIFIER', domaine: 'patrimoine', methode: 'PUT', route: '/patrimoine/assets/:id', revision: true, aliasParams: { id: 'assetId' } },
  { demande: 'CHUB.PATRIMOINE.ACTIFS.REEVALUER', domaine: 'patrimoine', methode: 'POST', route: '/patrimoine/assets/:id/revalue', revision: true, aliasParams: { id: 'assetId' } },
  { demande: 'CHUB.PATRIMOINE.ACTIFS.CEDER', domaine: 'patrimoine', methode: 'POST', route: '/patrimoine/assets/:id/dispose', revision: true, aliasParams: { id: 'assetId' } },
  { demande: 'CHUB.VISION.MODIFIER', domaine: 'patrimoine', methode: 'PUT', route: '/vision', revision: true },
  { demande: 'CHUB.PROJECTION.CALCULER', domaine: 'patrimoine', methode: 'GET', route: '/projection' },
  { demande: 'CHUB.OBJECTIFS.PROVISIONS.LIRE', domaine: 'patrimoine', methode: 'GET', route: '/events', exposition: BO },
  { demande: 'CHUB.OBJECTIFS.LISTER', domaine: 'patrimoine', methode: 'GET', route: '/goals' },
  { demande: 'CHUB.OBJECTIFS.CREER', domaine: 'patrimoine', methode: 'POST', route: '/goals', idempotence: true },
  { demande: 'CHUB.OBJECTIFS.MODIFIER', domaine: 'patrimoine', methode: 'PUT', route: '/goals/:id', revision: true },
  { demande: 'CHUB.OBJECTIFS.SUPPRIMER', domaine: 'patrimoine', methode: 'POST', route: '/goals/:id/remove', revision: true },

  // Domaine 9 — Projets de la vie, Tâches & Financement (20)
  { demande: 'CHUB.PROJETS.VUE_ENSEMBLE.LIRE', domaine: 'projets', methode: 'GET', route: '/projects' },
  { demande: 'CHUB.PROJETS.CREER', domaine: 'projets', methode: 'POST', route: '/projects', idempotence: true },
  { demande: 'CHUB.PROJETS.ADOPTER_NOYAU', domaine: 'projets', methode: 'POST', route: '/projects/adopt', idempotence: true },
  { demande: 'CHUB.PROJETS.DETAIL.LIRE', domaine: 'projets', methode: 'GET', route: '/projects/:id', aliasParams: { id: 'coreProjectId' } },
  { demande: 'CHUB.PROJETS.BRANCHES_VIE.LISTER', domaine: 'projets', methode: 'GET', route: '/life-projects', exposition: BO },
  { demande: 'CHUB.PROJETS.BRANCHE_VIE.CREER', domaine: 'projets', methode: 'POST', route: '/life-projects', exposition: BO, idempotence: true },
  { demande: 'CHUB.TACHES.VUE_ENSEMBLE.LIRE', domaine: 'projets', methode: 'GET', route: '/tasks' },
  { demande: 'CHUB.TACHES.CREER', domaine: 'projets', methode: 'POST', route: '/tasks', idempotence: true },
  { demande: 'CHUB.PROJET.ENVELOPPE.ALLOUER', domaine: 'projets', methode: 'PUT', route: '/project-budgets/:id/allocation', revision: true, aliasParams: { id: 'budgetId' } },
  { demande: 'CHUB.PROJET.REGLES_COUT.MODIFIER', domaine: 'projets', methode: 'PUT', route: '/project-budgets/:id/task-cost', revision: true, aliasParams: { id: 'budgetId' } },
  { demande: 'CHUB.TACHE.PART.DEFINIR', domaine: 'projets', methode: 'PUT', route: '/project-budgets/:id/shares/:taskId', revision: true, aliasParams: { id: 'budgetId' } },
  { demande: 'CHUB.TACHE.PART.LIBERER', domaine: 'projets', methode: 'POST', route: '/project-budgets/:id/shares/:taskId/release', revision: true, aliasParams: { id: 'budgetId' } },
  { demande: 'CHUB.TACHE.RETOUR.CONFIGURER', domaine: 'projets', methode: 'PUT', route: '/project-budgets/:id/returns/:taskId', revision: true, aliasParams: { id: 'budgetId' } },
  { demande: 'CHUB.TACHE.BUDGET.DEMANDER', domaine: 'projets', methode: 'POST', route: '/project-budgets/:id/requests/:taskId', idempotence: true, aliasParams: { id: 'budgetId' } },
  { demande: 'CHUB.TACHE.BUDGET.DECIDER', domaine: 'projets', methode: 'POST', route: '/task-budget-requests/:id/decision', revision: true, aliasParams: { id: 'requestId' } },
  { demande: 'CHUB.PROJET.DEPASSEMENT.DEMANDER', domaine: 'projets', methode: 'POST', route: '/project-budgets/:id/overruns', idempotence: true, aliasParams: { id: 'budgetId' } },
  { demande: 'CHUB.PROJET.DEPASSEMENT.DECIDER', domaine: 'projets', methode: 'POST', route: '/overruns/:id/decision', revision: true, aliasParams: { id: 'overrunId' } },
  { demande: 'CHUB.PROJET.DEPASSEMENTS.FACTURER', domaine: 'projets', methode: 'POST', route: '/overruns/bill', idempotence: true, exigerCleChub: true },
  { demande: 'CHUB.PROJET.ABANDONNER', domaine: 'projets', methode: 'POST', route: '/project-budgets/:id/abandon', revision: true, aliasParams: { id: 'budgetId' } },
  { demande: 'CHUB.PROJET.REPRENDRE', domaine: 'projets', methode: 'POST', route: '/project-budgets/:id/resume', revision: true, aliasParams: { id: 'budgetId' } },
];
