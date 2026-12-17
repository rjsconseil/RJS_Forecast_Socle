// Lectures nommées du middleware Budget (voir socle/data/lectures.mjs). Chacune a son lot SQL du même nom dans
// socle/data/engines/sql/03-lectures.sql. Les lignes sont calculées par la base, jamais en JavaScript.
import { occurrenceKey } from './recurrence.mjs';
import { memo } from '../../socle/indexes.mjs';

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

/** Fenêtre des échéances préparées par la base autour du jour de lecture (forecast_fenetre_debut / _fin en SQL). */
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
];
