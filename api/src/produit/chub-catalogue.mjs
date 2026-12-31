// Catalogue exécutable intégral des demandes uniques CHUB (Central HUB) — Tome 10 & Lot 1.1.
// Aligne 100 % des capacités back-office du site sur des demandes normalisées `CHUB.<DOMAINE>.<ACTION>` :
//   - 9 routes spéciales HTTP (Session/Auth × 6, Runtime admin, Catalogue CHUB, Flux SSE) ;
//   - toutes les routes des modules socle (N0 users/administration/object-management, N1 core,
//     N2 cycle/calendar/navigation/financement/budget/patrimoine/applications) ;
//   - auto-assemblage 100 % symétrique de toutes les applications N3 inscrites (`shared/applications/*.json` :
//     `mon-projet-de-vie`, `famille`, `financer`, et futures applications).
// Vérifié mécaniquement à 100 % par `scripts/controle-chub.mjs` et `api/test/chub-bus.test.mjs`.

import { FICHES, chargerPiece } from '../../../m_moteur/shared/m_registrations.mjs';
import { DEMANDES_MIDDLEWARES_EXPLOITATION_N2 } from '../modules/exploitation/index.mjs';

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
  ...(options.moteur && options.moteur !== 'principal' ? { moteur: options.moteur } : {}),
  projection: options.projection ? Object.freeze(options.projection) : null,
  schema: options.schema ? Object.freeze(options.schema) : null,
});

/**
 * Les demandes d'une application inscrite (`shared/applications/<id>.json`) :
 *   - forme concise `[code, méthode, route, options?]` → `CHUB.<APPLICATION>.<code>` sur `/api/<application><route>` ;
 *   - forme déclarative `{ demande, domaine, methode, route, exposition?, ...options }` → conserve son nom canonique `CHUB.*` sur `/api/<application><route>`.
 */
const demandesDe = (fiche, demandes) => demandes.map((entree) => {
  const moteurOpt = fiche.moteur && fiche.moteur !== 'principal' ? { moteur: fiche.moteur } : {};
  if (Array.isArray(entree)) {
    const [code, methode, route, options] = entree;
    return d(`CHUB.${fiche.id.toUpperCase().replaceAll('-', '_')}.${code}`, fiche.id, fiche.id, methode, `/api/${fiche.id}${route}`, fiche.id, { ...moteurOpt, ...options });
  }
  const { demande, domaine, methode, route, exposition = fiche.id, ...options } = entree;
  return d(demande, domaine ?? fiche.id, fiche.id, methode, `/api/${fiche.id}${route}`, exposition, { ...moteurOpt, ...options });
});
const AVEC_DEMANDES = FICHES.filter((f) => f.demandes);
const demandesDesApplications = (await Promise.all(AVEC_DEMANDES.map(async (f) => demandesDe(f, await chargerPiece(f.demandes))))).flat();
const demandesMiddlewaresExploitation = DEMANDES_MIDDLEWARES_EXPLOITATION_N2.map(({
  demande, domaine, acteur, methode, route, exposition = acteur, ...options
}) => d(demande, domaine, acteur, methode, route, exposition, { ...options, moteur: 'exploitation' }));

const PROJECTION_INTERFACE = Object.freeze({ conserverClasse1: Object.freeze(['interfaces[].code']) });
const PROJECTION_AA_LISTE = Object.freeze({ conserverClasse1: Object.freeze(['items[].code']) });
const PROJECTION_AA_ITEM = Object.freeze({ conserverClasse1: Object.freeze(['item.code']) });
const PROJECTION_AA_DETAIL = Object.freeze({ conserverClasse1: Object.freeze(['code']) });

/**
 * Étiquettes d'exposition : où une demande sert dans le site (CHUB, socle, administration, applications autonomes,
 * middlewares N2 et chaque application N3 inscrite).
 */
export const CHUB_EXPOSITIONS = Object.freeze([
  'chub', 'socle', 'admin', 'aa', 'mw-n2',
  ...new Set([...demandesMiddlewaresExploitation, ...demandesDesApplications].map((e) => e.exposition)),
]);

export const CHUB_CATALOGUE = Object.freeze([
  // Domaine 0 — Branchement, Coquille neutre & Introspection CHUB (6)
  d('CHUB.INTERFACE.RESOUDRE', 'interface', 'administration', 'GET', '/api/chub/interface', 'chub', { publique: true, projection: PROJECTION_INTERFACE }),
  d('CHUB.INTERFACE.CONFIGURER', 'interface', 'administration', 'PUT', '/api/admin/parameters/:key', 'chub', { revision: true, parametresFixes: { key: 'chub.interfaceActive' } }),
  d('CHUB.INTERFACE.REINITIALISER', 'interface', 'administration', 'POST', '/api/admin/parameters/:key/reset', 'chub', { revision: true, parametresFixes: { key: 'chub.interfaceActive' } }),
  d('CHUB.CATALOGUE.LIRE', 'interface', 'chub', 'GET', '/api/chub/catalogue', 'chub'),
  d('CHUB.CATALOGUE.SCHEMAS.LIRE', 'interface', 'chub', 'GET', '/api/chub/schemas', 'chub'),
  d('CHUB.CATALOGUE.OPENAPI.LIRE', 'interface', 'chub', 'GET', '/api/chub/openapi', 'chub'),

  // Domaine 0b — Session, Authentification & Temps réel SSE (7)
  d('CHUB.SESSION.ETAT.LIRE', 'session', 'auth', 'GET', '/api/auth/status', 'socle', { publique: true }),
  d('CHUB.SESSION.INSCRIRE', 'session', 'auth', 'POST', '/api/auth/register', 'socle', { idempotence: true, publique: true }),
  d('CHUB.SESSION.CONNECTER', 'session', 'auth', 'POST', '/api/auth/login', 'socle', { publique: true }),
  d('CHUB.SESSION.DECONNECTER', 'session', 'auth', 'POST', '/api/auth/logout', 'socle', { publique: true }),
  d('CHUB.SESSION.DECONNECTER_PARTOUT', 'session', 'auth', 'POST', '/api/auth/logout-all', 'socle'),
  d('CHUB.SESSION.IDENTIFIANTS.MODIFIER', 'session', 'auth', 'POST', '/api/auth/credentials', 'socle'),
  d('CHUB.SESSION.TOTP.PREPARER', 'session', 'auth', 'POST', '/api/auth/totp/setup', 'socle'),
  d('CHUB.SESSION.TOTP.ACTIVER', 'session', 'auth', 'POST', '/api/auth/totp/enable', 'socle', {
    schema: {
      entree: {
        type: 'object',
        required: ['code'],
        additionalProperties: false,
        properties: { code: { type: 'string', minLength: 6, maxLength: 16 } },
      },
    },
  }),
  d('CHUB.SESSION.TOTP.DESACTIVER', 'session', 'auth', 'POST', '/api/auth/totp/disable', 'socle', {
    schema: {
      entree: {
        type: 'object',
        required: ['password'],
        additionalProperties: false,
        properties: {
          password: { type: 'string', minLength: 1, maxLength: 200 },
          code: { type: 'string', maxLength: 32 },
        },
      },
    },
  }),
  d('CHUB.TEMPS_REEL.ABONNER', 'temps-reel', 'chub', 'GET', '/api/chub/flux', 'chub', { effet: 'flux', transport: 'flux' }),

  // Middleware Cycle N2 (`cycle`, 1)
  d('CHUB.CYCLE.MW.LIRE', 'cycle', 'cycle', 'GET', '/api/cycle', 'mw-n2'),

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

  // Domaine 20 et suivants — Middlewares N2 d'exploitation (`api/src/modules/exploitation/index.mjs`) et applications N3 inscrites.
  ...demandesMiddlewaresExploitation,
  ...demandesDesApplications,
]);
