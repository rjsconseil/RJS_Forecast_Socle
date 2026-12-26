// Lectures nommées de BPM (voir socle/data/lectures.mjs) : lots SQL `cycles`, `allocations`, `payments`, `periodes`
// et ceux des bilans (`bilans`, `bilansProjets`, `bilansPostes`, `bilansTotaux`, `bilansRegistre`), ceux de la clôture (`cloturePoints`, `cloture`, `clotureImpacts`), ceux du projet de vie (`vieCycle`, `vieNatures`, `vieATraiter`, `vieResultats`, `vieProjets`), ceux des projets financés par le budget de vie (`vieSynthese`, `vieFinancement`, `reglementsCycles`), ceux des postes et plafonds (`postes`, `postesTotaux`), ceux des perspectives (`impactBudgets`, `perspectives`) (base-de-donnees/objets/, une procédure par lecture). Les lignes sont calculées par la base, jamais en JavaScript.

/** Clé d'une ligne de règlements (`payments`) : `<cycle>|<budget>|<début>|<fin>`. */
export const clePaiements = (cycleLinkId, budgetId, periodStart, periodEnd) => [cycleLinkId, budgetId, periodStart, periodEnd].join('|');

/** Clé d'une période de cycle dans la lecture `periodes`. */
export const clePeriode = (cycleLinkId, periodKey) => `${cycleLinkId}@${periodKey}`;

/** Routes BPM qui lisent l'état du cycle (toutes sauf les listes sans cycle : cost-centers, goals, recurrences). */
const PAGES_PERIODES = [
  '/api/mon-projet-de-vie/cycle/clock', '/api/mon-projet-de-vie/dashboard', '/api/mon-projet-de-vie/figures', '/api/mon-projet-de-vie/summary', '/api/mon-projet-de-vie/register',
  '/api/mon-projet-de-vie/project-flows', '/api/mon-projet-de-vie/reglements-par-cycle', '/api/mon-projet-de-vie/financial-outlook', '/api/mon-projet-de-vie/lines',
  '/api/mon-projet-de-vie/centers', '/api/mon-projet-de-vie/incomes', '/api/mon-projet-de-vie/history', '/api/mon-projet-de-vie/impact', '/api/mon-projet-de-vie/budget-type',
  '/api/mon-projet-de-vie/due', '/api/mon-projet-de-vie/events', '/api/mon-projet-de-vie/directives', '/api/mon-projet-de-vie/projection', '/api/mon-projet-de-vie/life-management',
  '/api/mon-projet-de-vie/setup', '/api/mon-projet-de-vie/spending-caps', '/api/mon-projet-de-vie/caps-review', '/api/mon-projet-de-vie/periods', '/api/mon-projet-de-vie/closures',
  '/api/mon-projet-de-vie/preparation', '/api/mon-projet-de-vie/bilans', '/api/mon-projet-de-vie/meteo', '/api/mon-projet-de-vie/closing', '/api/mon-projet-de-vie/life-projects',
  '/api/mon-projet-de-vie/projects', '/api/mon-projet-de-vie/tasks', '/api/calendar', '/api/admin/metrics', '/api/admin/calculs-de-base',
];

/** Routes qui lisent la synthèse ou l'historique financé des projets de la vie (pages projets, pilotage, calendrier, métriques). */
const PAGES_VIE_PROJETS = [
  '/api/mon-projet-de-vie/projects', '/api/mon-projet-de-vie/life-projects', '/api/mon-projet-de-vie/tasks', '/api/mon-projet-de-vie/reglements-par-cycle',
  '/api/mon-projet-de-vie/life-management', '/api/mon-projet-de-vie/meteo', '/api/mon-projet-de-vie/figures', '/api/mon-projet-de-vie/dashboard', '/api/mon-projet-de-vie/summary',
  '/api/calendar', '/api/admin/metrics', '/api/admin/calculs-de-base',
];

/** Routes qui lisent les postes et plafonds du budget de vie (postes, entrées, plafonds, métriques `bpm.plafonds*`). */
const PAGES_POSTES = [
  '/api/mon-projet-de-vie/centers', '/api/mon-projet-de-vie/incomes', '/api/mon-projet-de-vie/spending-caps', '/api/mon-projet-de-vie/caps-review',
  '/api/mon-projet-de-vie/figures', '/api/mon-projet-de-vie/dashboard', '/api/mon-projet-de-vie/summary', '/api/mon-projet-de-vie/directives', '/api/mon-projet-de-vie/financial-outlook',
  '/api/mon-projet-de-vie/life-management', '/api/mon-projet-de-vie/meteo', '/api/admin/metrics', '/api/admin/calculs-de-base',
];

export const bpmLectures = [
  {
    // Une liaison de cycle : le bilan statistique de ses clôtures (cumul, compte des résultats, extrêmes).
    nom: 'cycles',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/life-management', '/api/mon-projet-de-vie/projection', '/api/mon-projet-de-vie/meteo'],
  },
  {
    // Une clôture : les projets dotés dans la période, d'après son bilan enregistré (nombre, montant, trois premiers noms).
    nom: 'allocations',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/bilans'],
  },
  {
    // Un budget dans une période d'un cycle : ce qui a été réellement reçu, dépensé, et le solde (paiements bancaires seulement).
    nom: 'payments',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/impact'],
  },
  {
    // Une période d'un cycle actif, de la première à celle du jour de la lecture : identifiant (celui enregistré à
    // l'ouverture, sinon celui qu'elle recevra), enregistrée ou non, courante ou non.
    nom: 'periodes',
    cle: 'id',
    pages: PAGES_PERIODES,
  },
  {
    // Une période du cycle dont le bilan est calculé (pas enregistré à la clôture) : flux, natures, échéances,
    // décisions, plus grosse dépense, plafonds dépassés, projets dotés, résultats des autres cycles clos.
    nom: 'bilans',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/bilans', '/api/mon-projet-de-vie/meteo'],
  },
  {
    // Un projet de la vie dans le bilan d'une période, par source de financement (période|rang).
    nom: 'bilansProjets',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/bilans', '/api/mon-projet-de-vie/meteo'],
  },
  {
    // Un poste dans le bilan d'une période : plus dépensés, postes des projets, dépassements (période|sorte|rang).
    nom: 'bilansPostes',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/bilans', '/api/mon-projet-de-vie/meteo'],
  },
  {
    // Une liaison de cycle : totaux des bilans et tendance des résultats des cycles clos.
    nom: 'bilansTotaux',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/bilans', '/api/mon-projet-de-vie/meteo'],
  },
  {
    // Un projet de la vie : ce qu'il a réglé sur les cycles clos et sur les cycles ouverts des bilans.
    nom: 'bilansRegistre',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/bilans', '/api/mon-projet-de-vie/meteo'],
  },
  {
    // Un point du cycle à clore : échéance prévue, échéance écartée ou décision de financement, son état, son report.
    nom: 'cloturePoints',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/closing'],
  },
  {
    // Une liaison de cycle : comptes de la clôture (points, écarts, mouvements sans poste, jours, cycles de report).
    nom: 'cloture',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/closing'],
  },
  {
    // Une partie de ce que la clôture laisse au cycle suivant (« sorte|clé »), et le total avec son solde.
    nom: 'clotureImpacts',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/closing'],
  },
  {
    // Une période lisible du projet de vie : entrées prévues et reçues, échéances non réalisées, entrées en retard.
    nom: 'vieCycle',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/life-management', '/api/mon-projet-de-vie/meteo'],
  },
  {
    // Charges indispensables et courantes d'une période (« période|nature|poste », poste vide = total de la nature).
    nom: 'vieNatures',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/life-management', '/api/mon-projet-de-vie/meteo'],
  },
  {
    // Échéances à traiter du budget de vie et des projets qu'il finance, au jour de la lecture.
    nom: 'vieATraiter',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/life-management', '/api/mon-projet-de-vie/meteo'],
  },
  {
    // Résultats des cycles : épargne visée de chaque clôture (id de la clôture) et totaux par liaison (« total|liaison »).
    nom: 'vieResultats',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/life-management', '/api/mon-projet-de-vie/meteo'],
  },
  {
    // Projets financés : réglé de chaque projet par période (« période|budget ») et pris sur le patrimoine (« patrimoine|budget de vie »).
    nom: 'vieProjets',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/life-management', '/api/mon-projet-de-vie/meteo'],
  },
  {
    // Synthèse des projets de la vie d'un budget de vie (id = budget de vie) : enveloppes, réglé, dépassements, parts,
    // facturable, demandes en attente. Lue partout où paraît le budget du projet de vie.
    nom: 'vieSynthese',
    cle: 'id',
    pages: PAGES_VIE_PROJETS,
  },
  {
    // Financement des projets par période du cycle (« budget|période », total : « total|période »).
    nom: 'vieFinancement',
    cle: 'id',
    pages: PAGES_VIE_PROJETS,
  },
  {
    // Règlements des projets par source de financement et par période du cycle (« budget|source|période »).
    // Lue par la page Règlements par cycle.
    nom: 'reglementsCycles',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/reglements-par-cycle'],
  },
  {
    // Postes du budget de vie par période (« période|poste|sens ») : payé, reste à payer, plafonds, marges, part.
    // Lue par les pages Postes, Entrées, Plafonds et par les chiffres des plafonds (bpm.plafondsTotal, bpm.plafondsEngage).
    nom: 'postes',
    cle: 'id',
    pages: PAGES_POSTES,
  },
  {
    // Totaux des postes par période (id = période) : base des parts, reste, sommes par sens, postes plafonnés.
    nom: 'postesTotaux',
    cle: 'id',
    pages: PAGES_POSTES,
  },
  {
    // Impact de chaque budget par période (« période|budget ») : reçu, dépensé, solde, à recevoir, à payer, attendu.
    nom: 'impactBudgets',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/impact'],
  },
  {
    // Consolidation financière multi-budgets par période (Évolution D / C05) : trésorerie bancaire + comptable cycle + périmètre exclu.
    nom: 'impactConsolidation',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/impact', '/api/om/checks'],
  },
  {
    // Perspectives du budget de vie (id = budget de vie) : somme des plafonds, échéances à régler, cibles des objectifs.
    nom: 'perspectives',
    cle: 'id',
    pages: ['/api/mon-projet-de-vie/due', '/api/mon-projet-de-vie/directives', '/api/mon-projet-de-vie/projection', '/api/mon-projet-de-vie/life-management', '/api/mon-projet-de-vie/meteo'],
  },
];

/** Clé d'une ligne de la lecture `impactBudgets` : la période et le budget. */
export const cleImpact = (periodKey, budgetId) => `${periodKey}|${budgetId}`;

/** Clé d'une ligne de la lecture `postes` : la période, le poste et son sens. */
export const clePoste = (periodKey, ref, direction) => `${periodKey}|${ref}|${direction}`;

// Consommations BPM des lectures déclarées par ses dépendances (core, financement, budget, patrimoine) :
// P1 sens unique — les couches N1/N2 ignorent totalement les routes `/api/bpm/*`, `/api/calendar` et `/api/admin/*`.
const PAGES_BPM_MOUVEMENTS = [
  '/api/mon-projet-de-vie/register', '/api/mon-projet-de-vie/lines', '/api/mon-projet-de-vie/centers', '/api/mon-projet-de-vie/incomes', '/api/mon-projet-de-vie/due',
  '/api/mon-projet-de-vie/project-flows', '/api/mon-projet-de-vie/spending-caps', '/api/mon-projet-de-vie/caps-review',
];
const PAGES_BPM_PROJETS = ['/api/mon-projet-de-vie/projects', '/api/mon-projet-de-vie/life-projects', '/api/mon-projet-de-vie/tasks'];
const PAGES_BPM_CYCLE = [
  '/api/mon-projet-de-vie/projection', '/api/mon-projet-de-vie/history', '/api/mon-projet-de-vie/financial-outlook', '/api/mon-projet-de-vie/summary',
  '/api/mon-projet-de-vie/closing', '/api/mon-projet-de-vie/closures', '/api/mon-projet-de-vie/dashboard', '/api/mon-projet-de-vie/figures',
];
const PAGES_BPM_BILANS = ['/api/mon-projet-de-vie/bilans'];
const PAGES_BPM_PILOTAGE = ['/api/mon-projet-de-vie/life-management'];
const PAGES_BPM_ECHEANCES = [
  ...PAGES_BPM_MOUVEMENTS, ...PAGES_BPM_PROJETS, ...PAGES_BPM_BILANS, ...PAGES_BPM_CYCLE, ...PAGES_BPM_PILOTAGE,
  '/api/mon-projet-de-vie/impact', '/api/mon-projet-de-vie/budget-type', '/api/mon-projet-de-vie/recurrences', '/api/mon-projet-de-vie/reglements-par-cycle',
  '/api/mon-projet-de-vie/meteo', '/api/calendar',
];
const PAGES_BPM_FINANCEMENT = [
  ...PAGES_BPM_PROJETS, ...PAGES_BPM_PILOTAGE, ...PAGES_BPM_BILANS, ...PAGES_BPM_CYCLE,
  '/api/mon-projet-de-vie/register', '/api/mon-projet-de-vie/lines', '/api/mon-projet-de-vie/due', '/api/mon-projet-de-vie/project-flows', '/api/mon-projet-de-vie/reglements-par-cycle',
  '/api/mon-projet-de-vie/directives', '/api/mon-projet-de-vie/meteo',
  '/api/calendar', '/api/admin/metrics', '/api/admin/calculs-de-base',
];
const PAGES_BPM_SOMMES = [
  ...PAGES_BPM_FINANCEMENT, '/api/mon-projet-de-vie/centers', '/api/mon-projet-de-vie/incomes', '/api/mon-projet-de-vie/spending-caps', '/api/mon-projet-de-vie/caps-review',
  '/api/mon-projet-de-vie/impact', '/api/mon-projet-de-vie/events',
];

export const bpmConsommationsLectures = [
  // core (N1)
  { nom: 'projects', pages: [...PAGES_BPM_PROJETS, ...PAGES_BPM_PILOTAGE, '/api/mon-projet-de-vie/dashboard', '/api/mon-projet-de-vie/reglements-par-cycle', '/api/mon-projet-de-vie/meteo', '/api/calendar'] },
  { nom: 'tasks', pages: [...PAGES_BPM_PROJETS, ...PAGES_BPM_PILOTAGE, '/api/mon-projet-de-vie/meteo', '/api/calendar'] },
  // financement (N2 transverse)
  { nom: 'fnEnveloppes', pages: PAGES_BPM_FINANCEMENT },
  { nom: 'fnVentilations', pages: PAGES_BPM_FINANCEMENT },
  { nom: 'fnAbandon', pages: ['/api/mon-projet-de-vie/projects'] },
  // budget (N2 métier)
  { nom: 'operations', pages: [...PAGES_BPM_MOUVEMENTS, ...PAGES_BPM_PROJETS, ...PAGES_BPM_BILANS, ...PAGES_BPM_CYCLE, ...PAGES_BPM_PILOTAGE, '/api/mon-projet-de-vie/reglements-par-cycle', '/api/mon-projet-de-vie/meteo', '/api/calendar'] },
  { nom: 'postings', pages: [...PAGES_BPM_MOUVEMENTS, ...PAGES_BPM_PROJETS, ...PAGES_BPM_BILANS, ...PAGES_BPM_CYCLE, ...PAGES_BPM_PILOTAGE, '/api/mon-projet-de-vie/reglements-par-cycle', '/api/mon-projet-de-vie/meteo', '/api/calendar'] },
  { nom: 'monthly', pages: ['/api/mon-projet-de-vie/budget-type', '/api/mon-projet-de-vie/recurrences', '/api/mon-projet-de-vie/setup', '/api/mon-projet-de-vie/meteo', ...PAGES_BPM_CYCLE, ...PAGES_BPM_PILOTAGE] },
  { nom: 'overruns', pages: [...PAGES_BPM_PROJETS, ...PAGES_BPM_PILOTAGE, '/api/mon-projet-de-vie/reglements-par-cycle', '/api/mon-projet-de-vie/meteo', '/api/calendar'] },
  { nom: 'echeances', pages: PAGES_BPM_ECHEANCES },
  { nom: 'sommesPeriodes', pages: PAGES_BPM_SOMMES },
  { nom: 'progressionExcedent', pages: ['/api/mon-projet-de-vie/directives', '/api/mon-projet-de-vie/life-management', '/api/mon-projet-de-vie/meteo'] },
  // patrimoine (N2 métier)
  { nom: 'running', pages: [...PAGES_BPM_BILANS, ...PAGES_BPM_CYCLE, ...PAGES_BPM_PILOTAGE, ...PAGES_BPM_PROJETS, '/api/mon-projet-de-vie/reglements-par-cycle', '/api/mon-projet-de-vie/directives', '/api/mon-projet-de-vie/meteo', '/api/calendar'] },
  { nom: 'assets', pages: ['/api/mon-projet-de-vie/patrimoine/detail', '/api/mon-projet-de-vie/patrimoine/assets', '/api/mon-projet-de-vie/life-management', '/api/mon-projet-de-vie/projection'] },
  { nom: 'wealthDetail', pages: ['/api/mon-projet-de-vie/patrimoine/detail', '/api/mon-projet-de-vie/patrimoine/assets', '/api/mon-projet-de-vie/life-management'] },
];
