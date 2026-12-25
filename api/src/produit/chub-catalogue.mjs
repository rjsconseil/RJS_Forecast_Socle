// Catalogue exécutable intégral des demandes uniques CHUB (Central HUB) — Tome 10 (Chantier P2).
// Aligne 100 % des capacités back-office du site sur des demandes normalisées `CHUB.<DOMAINE>.<ACTION>` :
//   - 9 routes spéciales HTTP (Session/Auth × 6, Runtime admin, Catalogue CHUB, Flux SSE) ;
//   - 278 routes de l'intégralité des 13 modules (N0 users/administration/object-management, N1 core,
//     N2 cycle/calendar/navigation/financement/budget/patrimoine/applications, N3 bpm/famille) ;
//   - + 2 spécialisations à paramètre fixe `CHUB.INTERFACE.{CONFIGURER,REINITIALISER}` = 289 demandes.
// Vérifié mécaniquement à 100 % par `scripts/controle-chub.mjs` et `api/test/chub-bus.test.mjs`.

import { FICHES, chargerPiece } from '../../../shared/moteur/m_inscriptions.mjs';

const d = (demande, domaine, acteur, methode, route, exposition, options = {}) => Object.freeze({
  demande,
  domaine,
  acteur,
  methode,
  route,
  exposition,
  effet: options.effet ?? (methode === 'GET' ? 'lecture' : 'mutation'),
  transport: options.transport ?? 'json',
  publique: Boolean(options.publique),
  paramsChemin: Object.freeze([...route.matchAll(/:(\w+)/g)].map((m) => m[1])),
  idempotence: Boolean(options.idempotence),
  idempotenceEtat: Boolean(options.idempotenceEtat),
  revision: Boolean(options.revision),
  exigeUtilisateur: Boolean(options.exigeUtilisateur),
  exigerCleChub: Boolean(options.exigerCleChub),
  exigerRevisionChub: Boolean(options.exigerRevisionChub),
  parametresFixes: options.parametresFixes ? Object.freeze(options.parametresFixes) : null,
  aliasParams: options.aliasParams ? Object.freeze(options.aliasParams) : null,
  projection: options.projection ? Object.freeze(options.projection) : null,
});

/**
 * Les demandes d'une application : `[code, méthode, route, options]` devient `CHUB.<APPLICATION>.<code>` sur `/api/<application><route>`.
 * Le nom, l'adresse et l'exposition se déduisent de son identifiant.
 */
const demandesDe = (fiche, demandes) => demandes.map(([code, methode, route, options]) =>
  d(`CHUB.${fiche.id.toUpperCase().replaceAll('-', '_')}.${code}`, fiche.id, fiche.id, methode, `/api/${fiche.id}${route}`, fiche.id, options));
const AVEC_DEMANDES = FICHES.filter((f) => f.demandes);
const demandesDesApplications = (await Promise.all(AVEC_DEMANDES.map(async (f) => demandesDe(f, await chargerPiece(f.demandes))))).flat();

const PROJECTION_ALERTES_PLAFONDS = Object.freeze({ dupliquerClasse1: Object.freeze(['capAlerts']) });
const PROJECTION_INTERFACE = Object.freeze({ conserverClasse1: Object.freeze(['interfaces[].code']) });
const PROJECTION_AA_LISTE = Object.freeze({ conserverClasse1: Object.freeze(['items[].code']) });
const PROJECTION_AA_ITEM = Object.freeze({ conserverClasse1: Object.freeze(['item.code']) });
const PROJECTION_AA_DETAIL = Object.freeze({ conserverClasse1: Object.freeze(['code']) });

/**
 * Étiquettes d'exposition : où une demande sert dans le site. Toutes sont comptées au catalogue, même celle
 * qu'aucune demande ne porte (`astra` depuis que « Mon projet de vie » emploie aussi ces six capacités).
 */
export const CHUB_EXPOSITIONS = Object.freeze(['chub', 'socle', 'admin', 'mpv+astra', 'astra', 'bo-bpm', 'aa', ...AVEC_DEMANDES.map((f) => f.id)]);

export const CHUB_CATALOGUE = Object.freeze([
  // Domaine 0 — Branchement, Coquille neutre & Introspection CHUB (4)
  d('CHUB.INTERFACE.RESOUDRE', 'interface', 'administration', 'GET', '/api/chub/interface', 'chub', { publique: true, projection: PROJECTION_INTERFACE }),
  d('CHUB.INTERFACE.CONFIGURER', 'interface', 'administration', 'PUT', '/api/admin/parameters/:key', 'chub', { revision: true, parametresFixes: { key: 'chub.interfaceActive' } }),
  d('CHUB.INTERFACE.REINITIALISER', 'interface', 'administration', 'POST', '/api/admin/parameters/:key/reset', 'chub', { revision: true, parametresFixes: { key: 'chub.interfaceActive' } }),
  d('CHUB.CATALOGUE.LIRE', 'interface', 'chub', 'GET', '/api/chub/catalogue', 'chub'),

  // Domaine 0b — Session, Authentification & Temps réel SSE (7)
  d('CHUB.SESSION.ETAT.LIRE', 'session', 'auth', 'GET', '/api/auth/status', 'socle', { publique: true }),
  d('CHUB.SESSION.INSCRIRE', 'session', 'auth', 'POST', '/api/auth/register', 'socle', { idempotence: true, publique: true }),
  d('CHUB.SESSION.CONNECTER', 'session', 'auth', 'POST', '/api/auth/login', 'socle', { publique: true }),
  d('CHUB.SESSION.DECONNECTER', 'session', 'auth', 'POST', '/api/auth/logout', 'socle', { publique: true }),
  d('CHUB.SESSION.DECONNECTER_PARTOUT', 'session', 'auth', 'POST', '/api/auth/logout-all', 'socle'),
  d('CHUB.SESSION.IDENTIFIANTS.MODIFIER', 'session', 'auth', 'POST', '/api/auth/credentials', 'socle'),
  d('CHUB.TEMPS_REEL.ABONNER', 'temps-reel', 'chub', 'GET', '/api/chub/flux', 'chub', { effet: 'flux', transport: 'flux' }),

  // Domaine 1 — Initialisation, Préparation & Composition BPM N3 (4)
  d('CHUB.COMPOSITION.PREPARATION.LIRE', 'composition', 'bpm', 'GET', '/api/bpm/preparation', 'bo-bpm'),
  d('CHUB.COMPOSITION.PREPARER', 'composition', 'bpm', 'POST', '/api/bpm/prepare', 'bo-bpm', { idempotence: true }),
  d('CHUB.DEMARRAGE.PROFIL.LIRE', 'composition', 'bpm', 'GET', '/api/bpm/setup', 'mpv+astra'),
  d('CHUB.DEMARRAGE.EXECUTER', 'composition', 'bpm', 'POST', '/api/bpm/setup', 'bo-bpm', { idempotence: true, revision: true }),

  // Domaine 2 — Cycle, Horloge & Périodes BPM N3 + Middleware Cycle N2 (6)
  d('CHUB.CYCLE.HORLOGE.LIRE', 'cycle', 'bpm', 'GET', '/api/bpm/cycle/clock', 'bo-bpm'),
  d('CHUB.CYCLE.OUVRIR', 'cycle', 'bpm', 'POST', '/api/bpm/cycle/open', 'mpv+astra', { idempotenceEtat: true }),
  d('CHUB.CYCLE.CONFIGURER', 'cycle', 'bpm', 'PUT', '/api/bpm/cycle', 'mpv+astra', { revision: true }),
  d('CHUB.CYCLE.PERIODES.LISTER', 'cycle', 'bpm', 'GET', '/api/bpm/periods', 'bo-bpm'),
  d('CHUB.CYCLE.PERIODE_PAR_DATE.LIRE', 'cycle', 'bpm', 'GET', '/api/bpm/periods/by-date', 'bo-bpm'),
  d('CHUB.CYCLE.MW.LIRE', 'cycle', 'cycle', 'GET', '/api/cycle', 'mw-n2'),

  // Domaine 3 — Pilotage, Tableau de bord, Chiffres & Météo BPM N3 (8)
  d('CHUB.PILOTAGE.TABLEAU_BORD.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/dashboard', 'mpv+astra'),
  d('CHUB.PILOTAGE.SYNTHESE.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/summary', 'mpv+astra'),
  d('CHUB.PILOTAGE.CHIFFRE.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/figures/:key', 'mpv+astra'),
  d('CHUB.PILOTAGE.GESTION_VIE.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/life-management', 'mpv+astra'),
  d('CHUB.PILOTAGE.METEO.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/meteo', 'mpv+astra'),
  d('CHUB.PILOTAGE.DIRECTIVES.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/directives', 'mpv+astra'),
  d('CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/financial-outlook', 'mpv+astra'),
  d('CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE', 'pilotage', 'bpm', 'GET', '/api/bpm/impact', 'bo-bpm'),

  // Domaine 4 — Mouvements, Registre, Échéances & Budget type BPM N3 (10)
  d('CHUB.MOUVEMENTS.REGISTRE.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/register', 'mpv+astra'),
  d('CHUB.MOUVEMENTS.LIGNE.DETAIL', 'mouvements', 'bpm', 'GET', '/api/bpm/lines/:id', 'mpv+astra'),
  d('CHUB.MOUVEMENTS.REVENUS.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/incomes', 'bo-bpm'),
  d('CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/due', 'bo-bpm'),
  d('CHUB.BUDGET.TYPE.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/budget-type', 'mpv+astra'),
  d('CHUB.BUDGET.RECURRENCES.LISTER', 'mouvements', 'bpm', 'GET', '/api/bpm/recurrences', 'bo-bpm'),
  d('CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/project-flows', 'mpv+astra'),
  d('CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/reglements-par-cycle', 'mpv+astra'),
  d('CHUB.MOUVEMENTS.HISTORIQUE.LIRE', 'mouvements', 'bpm', 'GET', '/api/bpm/history', 'mpv+astra'),
  d('CHUB.MOUVEMENTS.APERCU.SIMULER', 'mouvements', 'bpm', 'POST', '/api/bpm/operations/preview', 'mpv+astra', { effet: 'apercu', projection: PROJECTION_ALERTES_PLAFONDS }),

  // Domaine 5 — Saisie & Cycle de vie des Opérations et Récurrences BPM N3 (10)
  d('CHUB.ENTREE.CREER', 'operations', 'bpm', 'POST', '/api/bpm/operations', 'mpv+astra', { idempotence: true, projection: PROJECTION_ALERTES_PLAFONDS }),
  d('CHUB.OPERATION.MODIFIER', 'operations', 'bpm', 'PUT', '/api/bpm/operations/:id', 'mpv+astra', { revision: true, projection: PROJECTION_ALERTES_PLAFONDS }),
  d('CHUB.OPERATION.REGLER', 'operations', 'bpm', 'POST', '/api/bpm/operations/:id/realize', 'mpv+astra', { revision: true, projection: PROJECTION_ALERTES_PLAFONDS }),
  d('CHUB.OPERATION.ANNULER_REGLEMENT', 'operations', 'bpm', 'POST', '/api/bpm/operations/:id/cancel-realization', 'mpv+astra', { revision: true }),
  d('CHUB.OPERATION.ANNULER', 'operations', 'bpm', 'POST', '/api/bpm/operations/:id/cancel', 'mpv+astra', { revision: true }),
  d('CHUB.RECURRENCE.MODIFIER', 'operations', 'bpm', 'PUT', '/api/bpm/recurrences/:id', 'mpv+astra', { revision: true, projection: PROJECTION_ALERTES_PLAFONDS }),
  d('CHUB.RECURRENCE.REGLER_ECHEANCE', 'operations', 'bpm', 'POST', '/api/bpm/recurrences/:id/settle', 'mpv+astra', { idempotence: true, aliasParams: { id: 'recurrenceId' }, projection: PROJECTION_ALERTES_PLAFONDS }),
  d('CHUB.RECURRENCE.ECARTER_ECHEANCE', 'operations', 'bpm', 'POST', '/api/bpm/recurrences/:id/skip', 'mpv+astra', { idempotence: true, aliasParams: { id: 'recurrenceId' } }),
  d('CHUB.RECURRENCE.RETABLIR_ECHEANCE', 'operations', 'bpm', 'POST', '/api/bpm/recurrences/:id/restore', 'mpv+astra', { revision: true, aliasParams: { id: 'recurrenceId' } }),
  d('CHUB.RECURRENCE.ANNULER', 'operations', 'bpm', 'POST', '/api/bpm/recurrences/:id/cancel', 'mpv+astra', { revision: true }),

  // Domaine 6 — Postes & Plafonds de dépenses BPM N3 (8)
  d('CHUB.POSTES.CATALOGUE.LIRE', 'postes', 'bpm', 'GET', '/api/bpm/cost-centers', 'mpv+astra'),
  d('CHUB.POSTES.CREER', 'postes', 'bpm', 'POST', '/api/bpm/cost-centers', 'mpv+astra', { idempotence: true }),
  d('CHUB.POSTES.SYNTHESE.LIRE', 'postes', 'bpm', 'GET', '/api/bpm/centers', 'mpv+astra'),
  d('CHUB.POSTES.DETAIL.LIRE', 'postes', 'bpm', 'GET', '/api/bpm/centers/:ref', 'mpv+astra'),
  d('CHUB.PLAFONDS.LIRE', 'postes', 'bpm', 'GET', '/api/bpm/spending-caps', 'mpv+astra'),
  d('CHUB.PLAFONDS.REVUE.LIRE', 'postes', 'bpm', 'GET', '/api/bpm/caps-review', 'bo-bpm'),
  d('CHUB.PLAFONDS.APERCU.SIMULER', 'postes', 'bpm', 'POST', '/api/bpm/caps/preview', 'mpv+astra', { effet: 'apercu' }),
  d('CHUB.PLAFONDS.DEFINIR', 'postes', 'bpm', 'PUT', '/api/bpm/caps', 'mpv+astra', { revision: true }),

  // Domaine 7 — Clôture de cycle & Bilans historiques BPM N3 (9)
  d('CHUB.CLOTURE.PARCOURS.LIRE', 'cloture', 'bpm', 'GET', '/api/bpm/closing', 'mpv+astra'),
  d('CHUB.CLOTURE.RESUME_CADRE.LIRE', 'cloture', 'bpm', 'GET', '/api/bpm/closing/brief', 'mpv+astra'),
  d('CHUB.CLOTURE.DECIDER', 'cloture', 'bpm', 'POST', '/api/bpm/closing/decisions', 'mpv+astra', { revision: true, exigerRevisionChub: true }),
  d('CHUB.CLOTURE.FINALISER', 'cloture', 'bpm', 'POST', '/api/bpm/closing/finalize', 'mpv+astra', { idempotence: true }),
  d('CHUB.CLOTURE.APERCU.LIRE', 'cloture', 'bpm', 'GET', '/api/bpm/closures/preview', 'bo-bpm'),
  d('CHUB.CLOTURES.LISTER', 'cloture', 'bpm', 'GET', '/api/bpm/closures', 'mpv+astra'),
  d('CHUB.CLOTURE.DIRECTE.EXECUTER', 'cloture', 'bpm', 'POST', '/api/bpm/closures', 'bo-bpm', { idempotence: true }),
  d('CHUB.BILANS.LISTER', 'cloture', 'bpm', 'GET', '/api/bpm/bilans', 'mpv+astra'),
  d('CHUB.BILANS.DETAIL.LIRE', 'cloture', 'bpm', 'GET', '/api/bpm/bilans/:periodKey', 'mpv+astra'),

  // Domaine 8 — Patrimoine, Vision, Projection, Objectifs datés & Actifs BPM N3 (15)
  d('CHUB.PATRIMOINE.MODIFIER', 'patrimoine', 'bpm', 'PUT', '/api/bpm/patrimoine', 'mpv+astra', { revision: true }),
  d('CHUB.PATRIMOINE.DETAIL.LIRE', 'patrimoine', 'bpm', 'GET', '/api/bpm/patrimoine/detail', 'mpv+astra'),
  d('CHUB.PATRIMOINE.ACTIFS.LISTER', 'patrimoine', 'bpm', 'GET', '/api/bpm/patrimoine/assets', 'mpv+astra'),
  d('CHUB.PATRIMOINE.ACTIFS.LIRE', 'patrimoine', 'bpm', 'GET', '/api/bpm/patrimoine/assets/:id', 'mpv+astra', { aliasParams: { id: 'assetId' } }),
  d('CHUB.PATRIMOINE.ACTIFS.CREER', 'patrimoine', 'bpm', 'POST', '/api/bpm/patrimoine/assets', 'mpv+astra', { idempotence: true }),
  d('CHUB.PATRIMOINE.ACTIFS.MODIFIER', 'patrimoine', 'bpm', 'PUT', '/api/bpm/patrimoine/assets/:id', 'mpv+astra', { revision: true, aliasParams: { id: 'assetId' } }),
  d('CHUB.PATRIMOINE.ACTIFS.REEVALUER', 'patrimoine', 'bpm', 'POST', '/api/bpm/patrimoine/assets/:id/revalue', 'mpv+astra', { revision: true, aliasParams: { id: 'assetId' } }),
  d('CHUB.PATRIMOINE.ACTIFS.CEDER', 'patrimoine', 'bpm', 'POST', '/api/bpm/patrimoine/assets/:id/dispose', 'mpv+astra', { revision: true, aliasParams: { id: 'assetId' } }),
  d('CHUB.VISION.MODIFIER', 'patrimoine', 'bpm', 'PUT', '/api/bpm/vision', 'mpv+astra', { revision: true }),
  d('CHUB.PROJECTION.CALCULER', 'patrimoine', 'bpm', 'GET', '/api/bpm/projection', 'mpv+astra'),
  d('CHUB.OBJECTIFS.PROVISIONS.LIRE', 'patrimoine', 'bpm', 'GET', '/api/bpm/events', 'bo-bpm'),
  d('CHUB.OBJECTIFS.LISTER', 'patrimoine', 'bpm', 'GET', '/api/bpm/goals', 'mpv+astra'),
  d('CHUB.OBJECTIFS.CREER', 'patrimoine', 'bpm', 'POST', '/api/bpm/goals', 'mpv+astra', { idempotence: true }),
  d('CHUB.OBJECTIFS.MODIFIER', 'patrimoine', 'bpm', 'PUT', '/api/bpm/goals/:id', 'mpv+astra', { revision: true }),
  d('CHUB.OBJECTIFS.SUPPRIMER', 'patrimoine', 'bpm', 'POST', '/api/bpm/goals/:id/remove', 'mpv+astra', { revision: true }),

  // Domaine 9 — Projets de la vie, Tâches & Financement BPM N3 (20)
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
  d('CHUB.PROJET.DEPASSEMENTS.FACTURER', 'projets', 'bpm', 'POST', '/api/bpm/overruns/bill', 'mpv+astra', { idempotence: true, exigerCleChub: true }),
  d('CHUB.PROJET.ABANDONNER', 'projets', 'bpm', 'POST', '/api/bpm/project-budgets/:id/abandon', 'mpv+astra', { revision: true, aliasParams: { id: 'budgetId' } }),
  d('CHUB.PROJET.REPRENDRE', 'projets', 'bpm', 'POST', '/api/bpm/project-budgets/:id/resume', 'mpv+astra', { revision: true, aliasParams: { id: 'budgetId' } }),

  // Domaine 10 — Profils utilisateurs N0 (`users`, 4)
  d('CHUB.PROFILS.LISTER', 'profils', 'users', 'GET', '/api/users', 'socle'),
  d('CHUB.PROFILS.TYPES.LIRE', 'profils', 'users', 'GET', '/api/users/types', 'socle', { publique: true }),
  d('CHUB.PROFILS.CREER', 'profils', 'users', 'POST', '/api/users', 'socle', { idempotence: true }),
  d('CHUB.PROFILS.MODIFIER', 'profils', 'users', 'PUT', '/api/users/:id', 'socle', { revision: true }),

  // Domaine 11 — Administration, Réglages, Préférences & Contrôles N0 (`administration`, 47 dont runtime)
  d('CHUB.ADMIN.MODULES.LISTER', 'administration', 'administration', 'GET', '/api/admin/modules', 'admin'),
  d('CHUB.ADMIN.MODULE.LIRE', 'administration', 'administration', 'GET', '/api/admin/modules/:moduleId', 'admin'),
  d('CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR', 'administration', 'administration', 'PUT', '/api/admin/modules/:moduleId/apps/:appId/parameters/:key', 'admin', { revision: true }),
  d('CHUB.ADMIN.MODULE.APP_PARAM.REINITIALISER', 'administration', 'administration', 'POST', '/api/admin/modules/:moduleId/apps/:appId/parameters/:key/reset', 'admin', { revision: true }),
  d('CHUB.ADMIN.PARAMETRES.LISTER', 'administration', 'administration', 'GET', '/api/admin/parameters', 'admin'),
  d('CHUB.ADMIN.PARAMETRE.LIRE', 'administration', 'administration', 'GET', '/api/admin/parameters/:key', 'admin'),
  d('CHUB.ADMIN.PARAMETRE.MODIFIER', 'administration', 'administration', 'PUT', '/api/admin/parameters/:key', 'admin', { revision: true }),
  d('CHUB.ADMIN.PARAMETRE.REINITIALISER', 'administration', 'administration', 'POST', '/api/admin/parameters/:key/reset', 'admin', { revision: true }),
  d('CHUB.ADMIN.RUNTIME.LIRE', 'administration', 'administration', 'GET', '/api/admin/runtime', 'admin'),
  d('CHUB.ADMIN.DROITS.LISTER', 'administration', 'administration', 'GET', '/api/admin/reglages/droits', 'admin'),
  d('CHUB.ADMIN.DROITS.MODIFIER', 'administration', 'administration', 'PUT', '/api/admin/reglages/droits/:userId', 'admin', { revision: true }),
  d('CHUB.ADMIN.REGLAGES.JOURNAL.LIRE', 'administration', 'administration', 'GET', '/api/admin/reglages/journal', 'admin'),
  d('CHUB.ADMIN.REGLAGES.EXPORTER', 'administration', 'administration', 'GET', '/api/admin/reglages/export', 'admin'),
  d('CHUB.ADMIN.REGLAGES.IMPORTER', 'administration', 'administration', 'POST', '/api/admin/reglages/import', 'admin'),
  d('CHUB.ADMIN.REGLAGES.POINTS.LISTER', 'administration', 'administration', 'GET', '/api/admin/reglages/points', 'admin'),
  d('CHUB.ADMIN.REGLAGES.POINTS.CREER', 'administration', 'administration', 'POST', '/api/admin/reglages/points', 'admin'),
  d('CHUB.ADMIN.REGLAGES.POINTS.RESTAURER', 'administration', 'administration', 'POST', '/api/admin/reglages/points/:id/restore', 'admin'),
  d('CHUB.ADMIN.REGLAGES.POINTS.SUPPRIMER', 'administration', 'administration', 'POST', '/api/admin/reglages/points/:id/delete', 'admin'),
  d('CHUB.ADMIN.CALCULS_DE_BASE.LIRE', 'administration', 'administration', 'GET', '/api/admin/calculs-de-base', 'admin'),
  d('CHUB.ADMIN.CONTROLE_ECRANS.LIRE', 'administration', 'administration', 'GET', '/api/admin/controle-ecrans', 'admin'),
  d('CHUB.ADMIN.REGLAGES.SAISIES.LIRE', 'administration', 'administration', 'GET', '/api/admin/reglages/saisies', 'admin'),
  d('CHUB.ADMIN.CHAMPS_FIGES.LIRE', 'administration', 'administration', 'GET', '/api/admin/champs-figes', 'admin'),
  d('CHUB.ADMIN.CHAMPS_FIGES.CORRIGER', 'administration', 'administration', 'POST', '/api/admin/champs-figes/:champ/corriger', 'admin', { revision: true }),
  d('CHUB.ADMIN.REGLAGES.SOURCES.LIRE', 'administration', 'administration', 'GET', '/api/admin/reglages/sources', 'admin'),
  d('CHUB.ADMIN.REGLAGES.CARTE.LIRE', 'administration', 'administration', 'GET', '/api/admin/reglages/carte', 'admin'),
  d('CHUB.ADMIN.FORMATS.LIRE', 'administration', 'administration', 'GET', '/api/admin/formats', 'admin'),
  d('CHUB.ADMIN.METRIQUES.LIBELLES.LIRE', 'administration', 'administration', 'GET', '/api/admin/metric-labels', 'admin'),
  d('CHUB.ADMIN.METRIQUES.LISTER', 'administration', 'administration', 'GET', '/api/admin/metrics', 'admin'),
  d('CHUB.ADMIN.METRIQUES.DETAIL.LIRE', 'administration', 'administration', 'GET', '/api/admin/metrics/:key', 'admin'),
  d('CHUB.ADMIN.METRIQUES.APERCU.SIMULER', 'administration', 'administration', 'POST', '/api/admin/metrics/:key/preview', 'admin', { effet: 'apercu' }),
  d('CHUB.ADMIN.JOURNAL.LIRE', 'administration', 'administration', 'GET', '/api/admin/journal', 'admin'),
  d('CHUB.ADMIN.ERREURS.LIRE', 'administration', 'administration', 'GET', '/api/admin/errors', 'admin'),
  d('CHUB.ADMIN.NUITS.LIRE', 'administration', 'administration', 'GET', '/api/admin/nuits', 'admin'),
  d('CHUB.REGLAGES.MES_DROITS.LIRE', 'administration', 'administration', 'GET', '/api/reglages/mes-droits', 'socle'),
  d('CHUB.REGLAGES.BOOTSTRAP.LIRE', 'administration', 'administration', 'GET', '/api/reglages/bootstrap', 'socle'),
  d('CHUB.REGLAGES.SEUILS.LIRE', 'administration', 'administration', 'GET', '/api/reglages/seuils', 'socle'),
  d('CHUB.REGLAGES.CHAMPS_OBLIGATOIRES.LIRE', 'administration', 'administration', 'GET', '/api/reglages/champs-obligatoires', 'socle'),
  d('CHUB.REGLAGES.VOCABULAIRE.LIRE', 'administration', 'administration', 'GET', '/api/reglages/vocabulaire', 'socle'),
  d('CHUB.REGLAGES.TEXTES.LIRE', 'administration', 'administration', 'GET', '/api/reglages/textes', 'socle'),
  d('CHUB.REGLAGES.RJSF_TEXTE.LIRE', 'administration', 'administration', 'GET', '/api/reglages/rjsf-texte', 'socle'),
  d('CHUB.REGLAGES.LISTES.LIRE', 'administration', 'administration', 'GET', '/api/reglages/listes', 'socle'),
  d('CHUB.REGLAGES.CALCULS.LIRE', 'administration', 'administration', 'GET', '/api/reglages/calculs', 'socle'),
  d('CHUB.REGLAGES.FORMATS.LIRE', 'administration', 'administration', 'GET', '/api/reglages/formats', 'socle'),
  d('CHUB.REGLAGES.APPARENCE.LIRE', 'administration', 'administration', 'GET', '/api/reglages/apparence', 'socle'),
  d('CHUB.REGLAGES.PREFERENCES.LIRE', 'administration', 'administration', 'GET', '/api/reglages/preferences', 'socle'),
  d('CHUB.REGLAGES.PREFERENCES.JOURNAL.LIRE', 'administration', 'administration', 'GET', '/api/reglages/preferences/journal', 'socle'),
  d('CHUB.REGLAGES.PREFERENCES.MODIFIER', 'administration', 'administration', 'PUT', '/api/reglages/preferences/:key', 'socle', { revision: true }),
  d('CHUB.REGLAGES.PREFERENCES.RESTAURER', 'administration', 'administration', 'POST', '/api/reglages/preferences/restaurer', 'socle'),
  d('CHUB.REGLAGES.NOMS_CHIFFRES.LIRE', 'administration', 'administration', 'GET', '/api/reglages/noms-des-chiffres', 'socle'),

  // Domaine 12 — Inspection Object Management & Recette N0 (`object-management`, 11)
  d('CHUB.OM.OBJETS.LISTER', 'inspection', 'object-management', 'GET', '/api/om/objects', 'admin'),
  d('CHUB.OM.OBJETS.DETAIL.LIRE', 'inspection', 'object-management', 'GET', '/api/om/objects/:id', 'admin'),
  d('CHUB.OM.NATURES.LISTER', 'inspection', 'object-management', 'GET', '/api/om/kinds', 'admin'),
  d('CHUB.OM.CONTROLES.LIRE', 'inspection', 'object-management', 'GET', '/api/om/checks', 'admin'),
  d('CHUB.OM.DIAGNOSTIC.LIRE', 'inspection', 'object-management', 'GET', '/api/om/debug', 'admin'),
  d('CHUB.OM.CSV.LISTER', 'inspection', 'object-management', 'GET', '/api/om/csv', 'admin'),
  d('CHUB.OM.EXPORT.CSV', 'inspection', 'object-management', 'GET', '/api/om/csv/:file', 'admin', { effet: 'telechargement', transport: 'telechargement' }),
  d('CHUB.OM.EXPORT.ZIP', 'inspection', 'object-management', 'GET', '/api/om/export.zip', 'admin', { effet: 'telechargement', transport: 'telechargement' }),
  d('CHUB.OM.ARCHITECTURE.LIRE', 'inspection', 'object-management', 'GET', '/api/om/architecture', 'admin'),
  d('CHUB.RECETTE.REINITIALISER', 'inspection', 'object-management', 'POST', '/api/_recette/reset', 'admin'),
  d('CHUB.RECETTE.DATE.DEFINIR', 'inspection', 'object-management', 'PUT', '/api/_recette/today', 'admin'),

  // Domaine 13 — Noyau Projets & Tâches N1 (`core`, 12)
  d('CHUB.NOYAU.PROJETS.LISTER', 'noyau', 'core', 'GET', '/api/projects', 'mw-n1'),
  d('CHUB.NOYAU.PROJETS.CREER', 'noyau', 'core', 'POST', '/api/projects', 'mw-n1', { idempotence: true }),
  d('CHUB.NOYAU.PROJETS.DETAIL.LIRE', 'noyau', 'core', 'GET', '/api/projects/:id', 'mw-n1'),
  d('CHUB.NOYAU.PROJETS.MODIFIER', 'noyau', 'core', 'PUT', '/api/projects/:id', 'mw-n1', { revision: true }),
  d('CHUB.NOYAU.TACHES.LISTER', 'noyau', 'core', 'GET', '/api/tasks', 'mw-n1'),
  d('CHUB.NOYAU.TACHES.CREER', 'noyau', 'core', 'POST', '/api/tasks', 'mw-n1', { idempotence: true }),
  d('CHUB.NOYAU.TACHES.DETAIL.LIRE', 'noyau', 'core', 'GET', '/api/tasks/:id', 'mw-n1'),
  d('CHUB.NOYAU.TACHES.MODIFIER', 'noyau', 'core', 'PUT', '/api/tasks/:id', 'mw-n1', { revision: true }),
  d('CHUB.NOYAU.TACHES.STATUT.MODIFIER', 'noyau', 'core', 'POST', '/api/tasks/:id/status', 'mw-n1', { revision: true }),
  d('CHUB.NOYAU.TACHES.RATTACHER', 'noyau', 'core', 'POST', '/api/tasks/:id/attach', 'mw-n1', { revision: true }),
  d('CHUB.NOYAU.TACHES.DETACHER', 'noyau', 'core', 'POST', '/api/tasks/:id/detach', 'mw-n1', { revision: true }),
  d('CHUB.NOYAU.TACHES.TEMPS.MODIFIER', 'noyau', 'core', 'POST', '/api/tasks/:id/time', 'mw-n1', { revision: true }),

  // Domaine 14 — Middleware Calendrier N2 (`calendar`, 6)
  d('CHUB.CALENDRIER.LISTER', 'calendrier', 'calendar', 'GET', '/api/calendar', 'mw-n2'),
  d('CHUB.CALENDRIER.CATALOGUE.LIRE', 'calendrier', 'calendar', 'GET', '/api/calendar/catalog', 'mw-n2'),
  d('CHUB.CALENDRIER.APERCU.SIMULER', 'calendrier', 'calendar', 'POST', '/api/calendar/preview', 'mw-n2', { effet: 'apercu' }),
  d('CHUB.CALENDRIER.LIRE', 'calendrier', 'calendar', 'GET', '/api/calendar/:id', 'mw-n2'),
  d('CHUB.CALENDRIER.PREFERENCES.MODIFIER', 'calendrier', 'calendar', 'PUT', '/api/calendar/:id/preferences', 'mw-n2'),
  d('CHUB.CALENDRIER.FORMATS.MODIFIER', 'calendrier', 'calendar', 'PUT', '/api/calendar/formats', 'mw-n2'),

  // Domaine 15 — Middleware Navigation N2 (`navigation`, 3)
  d('CHUB.NAVIGATION.SECTIONS.LIRE', 'navigation', 'navigation', 'GET', '/api/navigation/sections', 'socle'),
  d('CHUB.NAVIGATION.REGLAGES.LIRE', 'navigation', 'navigation', 'GET', '/api/navigation/settings', 'socle'),
  d('CHUB.NAVIGATION.REGLAGES.MODIFIER', 'navigation', 'navigation', 'PUT', '/api/navigation/settings', 'admin', { revision: true }),

  // Domaine 16 — Middleware Financement Transverse N2 (`financement`, 15)
  d('CHUB.FINANCEMENT.CIBLES.LISTER', 'financement', 'financement', 'GET', '/api/financement/targets', 'mw-n2'),
  d('CHUB.FINANCEMENT.ENVELOPPES.LISTER', 'financement', 'financement', 'GET', '/api/financement/envelopes', 'mw-n2'),
  d('CHUB.FINANCEMENT.ENVELOPPES.CREER', 'financement', 'financement', 'POST', '/api/financement/envelopes', 'mw-n2', { idempotence: true }),
  d('CHUB.FINANCEMENT.ENVELOPPES.DETAIL.LIRE', 'financement', 'financement', 'GET', '/api/financement/envelopes/:id', 'mw-n2'),
  d('CHUB.FINANCEMENT.ENVELOPPES.MODIFIER', 'financement', 'financement', 'PUT', '/api/financement/envelopes/:id', 'mw-n2', { revision: true }),
  d('CHUB.FINANCEMENT.ENVELOPPES.ABANDONNER', 'financement', 'financement', 'POST', '/api/financement/envelopes/:id/abandon', 'mw-n2', { revision: true }),
  d('CHUB.FINANCEMENT.ENVELOPPES.LIBERER', 'financement', 'financement', 'POST', '/api/financement/envelopes/:id/release', 'mw-n2', { revision: true }),
  d('CHUB.FINANCEMENT.ENVELOPPES.REPRENDRE', 'financement', 'financement', 'POST', '/api/financement/envelopes/:id/resume', 'mw-n2', { revision: true }),
  d('CHUB.FINANCEMENT.ENVELOPPES.CLOTURER', 'financement', 'financement', 'POST', '/api/financement/envelopes/:id/close', 'mw-n2', { revision: true }),
  d('CHUB.FINANCEMENT.DEMANDES.CREER', 'financement', 'financement', 'POST', '/api/financement/envelopes/:id/requests', 'mw-n2', { idempotence: true, aliasParams: { id: 'envelopeId' } }),
  d('CHUB.FINANCEMENT.DEMANDES.DECIDER', 'financement', 'financement', 'POST', '/api/financement/requests/:id/decide', 'mw-n2', { revision: true, aliasParams: { id: 'requestId' } }),
  d('CHUB.FINANCEMENT.DEPASSEMENTS.CREER', 'financement', 'financement', 'POST', '/api/financement/envelopes/:id/overruns', 'mw-n2', { idempotence: true, aliasParams: { id: 'envelopeId' } }),
  d('CHUB.FINANCEMENT.DEPASSEMENTS.DECIDER', 'financement', 'financement', 'POST', '/api/financement/overruns/:id/decide', 'mw-n2', { revision: true, aliasParams: { id: 'overrunId' } }),
  d('CHUB.FINANCEMENT.DEPASSEMENTS.FACTURER', 'financement', 'financement', 'POST', '/api/financement/overruns/bill', 'mw-n2', { idempotence: true, exigerCleChub: true }),
  d('CHUB.FINANCEMENT.RETOURS.CONFIGURER', 'financement', 'financement', 'PUT', '/api/financement/envelopes/:id/returns', 'mw-n2', { revision: true, aliasParams: { id: 'envelopeId' } }),
  d('CHUB.FINANCEMENT.RETOURS.DECLENCHER', 'financement', 'financement', 'POST', '/api/financement/returns/:id/trigger', 'mw-n2', { revision: true, aliasParams: { id: 'returnId' } }),

  // Domaine 17 — Middleware Budget N2 (`budget`, 17)
  d('CHUB.BUDGET.MW.BUDGETS.LISTER', 'budget-mw', 'budget', 'GET', '/api/budget/budgets', 'mw-n2'),
  d('CHUB.BUDGET.MW.BUDGETS.DETAIL.LIRE', 'budget-mw', 'budget', 'GET', '/api/budget/budgets/:id', 'mw-n2'),
  d('CHUB.BUDGET.MW.POSTES.LISTER', 'budget-mw', 'budget', 'GET', '/api/budget/cost-centers', 'mw-n2'),
  d('CHUB.BUDGET.MW.POSTES.CREER', 'budget-mw', 'budget', 'POST', '/api/budget/cost-centers', 'mw-n2', { idempotence: true }),
  d('CHUB.BUDGET.MW.OPERATIONS.CREER', 'budget-mw', 'budget', 'POST', '/api/budget/operations', 'mw-n2', { idempotence: true }),
  d('CHUB.BUDGET.MW.OPERATIONS.MODIFIER', 'budget-mw', 'budget', 'PUT', '/api/budget/operations/:id', 'mw-n2', { revision: true }),
  d('CHUB.BUDGET.MW.OPERATIONS.REGLER', 'budget-mw', 'budget', 'POST', '/api/budget/operations/:id/realize', 'mw-n2', { revision: true }),
  d('CHUB.BUDGET.MW.OPERATIONS.ANNULER_REGLEMENT', 'budget-mw', 'budget', 'POST', '/api/budget/operations/:id/cancel-realization', 'mw-n2', { revision: true }),
  d('CHUB.BUDGET.MW.OPERATIONS.ANNULER', 'budget-mw', 'budget', 'POST', '/api/budget/operations/:id/cancel', 'mw-n2', { revision: true }),
  d('CHUB.BUDGET.MW.RECURRENCES.LISTER', 'budget-mw', 'budget', 'GET', '/api/budget/recurrences', 'mw-n2'),
  d('CHUB.BUDGET.MW.RECURRENCES.CREER', 'budget-mw', 'budget', 'POST', '/api/budget/recurrences', 'mw-n2', { idempotence: true }),
  d('CHUB.BUDGET.MW.RECURRENCES.MODIFIER', 'budget-mw', 'budget', 'PUT', '/api/budget/recurrences/:id', 'mw-n2', { revision: true }),
  d('CHUB.BUDGET.MW.RECURRENCES.REGLER_ECHEANCE', 'budget-mw', 'budget', 'POST', '/api/budget/recurrences/:id/settle', 'mw-n2', { idempotence: true, aliasParams: { id: 'recurrenceId' } }),
  d('CHUB.BUDGET.MW.PLAFONDS.DEFINIR', 'budget-mw', 'budget', 'PUT', '/api/budget/budgets/:id/caps', 'mw-n2', { revision: true, aliasParams: { id: 'budgetId' } }),
  d('CHUB.BUDGET.MW.CATEGORIES.LISTER', 'budget-mw', 'budget', 'GET', '/api/budget/categories', 'mw-n2'),
  d('CHUB.BUDGET.MW.CATEGORIES.CREER', 'budget-mw', 'budget', 'POST', '/api/budget/categories', 'mw-n2', { idempotence: true }),
  d('CHUB.BUDGET.MW.CATEGORIES.MODIFIER', 'budget-mw', 'budget', 'PUT', '/api/budget/categories/:id', 'mw-n2', { revision: true }),

  // Domaine 18 — Middleware Patrimoine N2 (`patrimoine`, 2)
  d('CHUB.PATRIMOINE.MW.LISTER', 'patrimoine-mw', 'patrimoine', 'GET', '/api/patrimoine', 'mw-n2'),
  d('CHUB.PATRIMOINE.MW.MODIFIER', 'patrimoine-mw', 'patrimoine', 'PUT', '/api/patrimoine/:id', 'mw-n2', { revision: true }),

  // Domaine 19 — Middleware Applications Autonomes N2 (`applications`, 8)
  d('CHUB.AA.CATALOGUE.LIRE', 'applications', 'applications', 'GET', '/api/aa', 'aa'),
  d('CHUB.AA.REGLAGES.LIRE', 'applications', 'applications', 'GET', '/api/reglages/applications', 'aa'),
  d('CHUB.AA.CALCULS.SIMULER', 'applications', 'applications', 'POST', '/api/aa/:app/calculs', 'aa', { effet: 'apercu' }),
  d('CHUB.AA.INSTANCIER', 'applications', 'applications', 'POST', '/api/aa/:app/instanciation', 'aa', { idempotenceEtat: true }),
  d('CHUB.AA.COLLECTION.LISTER', 'applications', 'applications', 'GET', '/api/aa/:app/:collection', 'aa', { projection: PROJECTION_AA_LISTE }),
  d('CHUB.AA.COLLECTION.CREER', 'applications', 'applications', 'POST', '/api/aa/:app/:collection', 'aa', { idempotence: true, projection: PROJECTION_AA_ITEM }),
  d('CHUB.AA.COLLECTION.DETAIL.LIRE', 'applications', 'applications', 'GET', '/api/aa/:app/:collection/:id', 'aa', { projection: PROJECTION_AA_DETAIL }),
  d('CHUB.AA.COLLECTION.MODIFIER', 'applications', 'applications', 'PUT', '/api/aa/:app/:collection/:id', 'aa', { revision: true, projection: PROJECTION_AA_ITEM }),

  // Domaine 20 et suivants — Les demandes propres à chaque application inscrite, au nom de son module.
  ...demandesDesApplications,
]);
