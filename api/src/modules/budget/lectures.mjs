// Lectures nommées du middleware Budget (voir socle/data/lectures.mjs). Chacune a son lot SQL du même nom dans
// base-de-donnees/objets/03-lectures.sql. Les lignes sont calculées par la base, jamais en JavaScript.
import { occurrenceKey } from './recurrence.mjs';
import { memo } from '../../socle/indexes.mjs';
import { lectureEnVigueur } from '../../socle/data/lectures.mjs';
import { DomainError } from '../../socle/errors.mjs';

const PAGES_MOUVEMENTS = ['/api/bpm/register', '/api/bpm/lines', '/api/bpm/centers', '/api/bpm/incomes', '/api/bpm/due',
  '/api/bpm/project-flows', '/api/bpm/spending-caps', '/api/bpm/caps-review'];
const PAGES_PROJETS = ['/api/bpm/projects', '/api/bpm/life-projects', '/api/bpm/tasks'];
const PAGES_CYCLE = ['/api/bpm/projection', '/api/bpm/history', '/api/bpm/financial-outlook', '/api/bpm/summary',
  '/api/bpm/closing', '/api/bpm/closures', '/api/bpm/dashboard', '/api/bpm/figures'];
const PAGES_BILANS = ['/api/bpm/bilans'];
const PAGES_PILOTAGE = ['/api/bpm/life-management'];

/** Jour décalé d'un nombre d'années, ramené au dernier jour du mois s'il n'existe pas (comme `date ± interval` en SQL). */
function decalerAnnees(jour, annees) {
  const [y, m, d] = jour.split('-').map(Number);
  const an = y + annees;
  const fin = new Date(Date.UTC(an, m, 0)).getUTCDate();
  return `${String(an).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(Math.min(d, fin)).padStart(2, '0')}`;
}

/** Fenêtre des échéances préparées par la base autour du jour de lecture (FUNC_MB_fenetre_debut / _fin en SQL). */
export const fenetreEcheances = (jour) => ({ debut: decalerAnnees(jour, -3), fin: decalerAnnees(jour, 3) });

/** Occurrences déjà devenues un mouvement (quel que soit son statut), par clé `<récurrence>@<date>`. */
export const occurrencesReglees = (state) => memo(state.operations, 'materialized-occurrences', (ops) => {
  const keys = new Set();
  for (const o of Object.values(ops)) if (o.recurrenceId) keys.add(occurrenceKey(o.recurrenceId, o.occurrenceDate));
  return keys;
});

/** Pages qui lisent des lignes de budget par date prévue (budgetLines). */
const PAGES_ECHEANCES = [...PAGES_MOUVEMENTS, ...PAGES_PROJETS, ...PAGES_BILANS, ...PAGES_CYCLE, ...PAGES_PILOTAGE,
  '/api/bpm/impact', '/api/bpm/budget-type', '/api/bpm/recurrences'];

/**
 * Pages qui lisent le financement des projets (fiches, synthèses, pilotage, contrôles, Mes projets, calendrier,
 * métriques) : routes ciblées au lieu du préfixe large `/api/bpm`, afin d'éviter de préparer ces lots sur les routes
 * légères (setup, cost-centers, cycle/clock, goals, recurrences…).
 */
const PAGES_FINANCEMENT = [
  ...PAGES_PROJETS, ...PAGES_PILOTAGE, ...PAGES_BILANS, ...PAGES_CYCLE,
  '/api/bpm/register', '/api/bpm/lines', '/api/bpm/due', '/api/bpm/project-flows', '/api/bpm/reglements-par-cycle',
  '/api/bpm/directives', '/api/bpm/meteo',
  '/api/budget', '/api/projects', '/api/tasks', '/api/aa', '/api/calendar',
  '/api/admin/metrics', '/api/admin/calculs-de-base',
];

/** Pages qui lisent les sommes de période (métriques bpm.*, cycle, bilans, projets, pilotage, calendrier). */
const PAGES_SOMMES = [
  ...PAGES_FINANCEMENT, '/api/bpm/centers', '/api/bpm/incomes', '/api/bpm/spending-caps', '/api/bpm/caps-review',
  '/api/bpm/impact', '/api/bpm/events',
];

export const budgetLectures = [
  {
    // Un mouvement non annulé, prêt à afficher : libellé, montant affiché, écart, poste, budget, tâche.
    nom: 'operations',
    cle: 'id',
    pages: [...PAGES_MOUVEMENTS, ...PAGES_PROJETS, ...PAGES_BILANS, ...PAGES_CYCLE, ...PAGES_PILOTAGE],
  },
  {
    // Un mouvement validé d'un projet de la vie : date d'imputation, source de financement, coût signé.
    nom: 'postings',
    cle: 'id',
    pages: [...PAGES_MOUVEMENTS, ...PAGES_PROJETS, ...PAGES_BILANS, ...PAGES_CYCLE, ...PAGES_PILOTAGE],
  },
  {
    // Une récurrence active : sa moyenne mensuelle (arrondie par ligne) et les totaux mensuels de son budget.
    nom: 'monthly',
    cle: 'id',
    pages: ['/api/bpm/budget-type', '/api/bpm/recurrences', ...PAGES_CYCLE, ...PAGES_PILOTAGE],
  },
  {
    // Un budget : le total des dépassements encore en attente de décision.
    nom: 'overruns',
    cle: 'budgetId',
    pages: [...PAGES_PROJETS, ...PAGES_PILOTAGE],
  },
  {
    // Une occurrence attendue d'une récurrence non annulée, pas encore devenue un mouvement, dans la fenêtre préparée.
    nom: 'echeances',
    cle: 'id',
    pages: PAGES_ECHEANCES,
  },
  {
    // Financement d'un projet standard : enveloppe, dépassements, parts, engagé, réglé, reste, état (PROC_MP_financement).
    nom: 'financement',
    cle: 'id',
    pages: PAGES_FINANCEMENT,
  },
  {
    // Financement d'une tâche d'un projet standard : part, engagé, réglé, budget restant, temps (PROC_MP_financement_taches).
    nom: 'financementTaches',
    cle: 'id',
    pages: PAGES_FINANCEMENT,
  },
  {
    // Abandon d'un projet : sort de chaque dépassement accordé (PROC_MP_financement_abandon).
    // Lu uniquement sur la fiche projet (`GET /api/bpm/projects/:id`) et lors de la commande d'abandon.
    nom: 'financementAbandon',
    cle: 'id',
    pages: ['/api/bpm/projects'],
  },
  {
    // Un règlement validé sur une enveloppe : son poids sur sa tâche et son projet (PROC_MP_financement_reglements).
    // Lu par les gardes d'un règlement, juste après son écriture : aucune page ne l'affiche.
    nom: 'financementReglements',
    cle: 'id',
    pages: [],
  },
  {
    // Sommes d'un budget sur une période de cycle (PROC_MB_sommes_periodes) : clé `<budget>|<début>|<fin>`.
    nom: 'sommesPeriodes',
    cle: 'id',
    pages: PAGES_SOMMES,
  },
  {
    // Objectif d'excédent d'un budget de vie, par cycle (PROC_MB_progression_excedent) : clé `<budget>|<cycle>`.
    nom: 'progressionExcedent',
    cle: 'id',
    pages: ['/api/bpm/directives', '/api/bpm/life-management', '/api/bpm/meteo'],
  },
];

/** Clé d'une ligne de `sommesPeriodes` : le budget et la période (sans période : jusqu'au jour de la lecture). */
export const cleSommes = (budgetId, period, jour) => `${budgetId}|${period?.start ?? ''}|${period?.end ?? jour}`;

/**
 * Sommes d'un budget sur une période de cycle (sans période : jusqu'au jour des lots), calculées par la base (lecture
 * `sommesPeriodes`, procédure PROC_MB_sommes_periodes).
 */
export function sommesDe(state, budgetId, period) {
  const lecture = lectureEnVigueur(state, 'sommesPeriodes');
  const ligne = lecture.get(cleSommes(budgetId, period, lecture.jour));
  if (!ligne) throw new DomainError('LOTS_ABSENTS', `Les sommes du budget ${budgetId} n'ont pas été calculées par la base pour cette période.`, { lecture: 'sommesPeriodes', budgetId, periodStart: period?.start ?? null });
  return ligne;
}
