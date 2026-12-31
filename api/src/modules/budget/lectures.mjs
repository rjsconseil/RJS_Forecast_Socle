// Lectures nommées du middleware Budget (voir socle/data/lectures.mjs). Chacune est servie par une procédure
// PROC_MB_*, PROC_MQ_* ou PROC_MP_* de base-de-donnees/objets/. Les lignes sont calculées par la base, jamais en JavaScript.
import { occurrenceKey } from './recurrence.mjs';
import { memo } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { lectureEnVigueur } from '../../../../m_moteur/api/m_readings/m_readings.mjs';
import { DomainError } from '../../../../m_moteur/api/m_errors.mjs';

// P1 : Budget ne déclare que ses propres routes, les routes du noyau (`core`, déclaré dans `dependsOn`) qu'il
// enrichit via `extensions.coreProjectContext`, et les routes d'inspection N0 où il fournit ses contrôles/vues.
// Les consommateurs de niveau supérieur (ex. BPM N3) déclarent leurs pages dans `consommationsLectures`.
const PAGES_PROPRES_ET_EXTENSIONS = ['/api/budget', '/api/projects', '/api/tasks'];
const PAGES_OM = ['/api/om/checks', '/api/om/objects', '/api/om/debug', '/api/om/export.zip'];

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

export const budgetLectures = [
  {
    // Un mouvement non annulé, prêt à afficher : libellé, montant affiché, écart, poste, budget, tâche.
    nom: 'operations',
    cle: 'id',
    pages: [],
  },
  {
    // Un mouvement validé d'un projet de la vie : date d'imputation, source de financement, coût signé.
    nom: 'postings',
    cle: 'id',
    pages: [],
  },
  {
    // Une récurrence active : sa moyenne mensuelle (arrondie par ligne) et les totaux mensuels de son budget.
    nom: 'monthly',
    cle: 'id',
    pages: [],
  },
  {
    // Un budget : le total des dépassements encore en attente de décision.
    nom: 'overruns',
    cle: 'id',
    pages: [],
  },
  {
    // Une occurrence attendue d'une récurrence non annulée, pas encore devenue un mouvement, dans la fenêtre préparée.
    nom: 'echeances',
    cle: 'id',
    pages: [],
  },
  {
    // Sommes d'un budget sur une période de cycle (PROC_MB_sommes_periodes) : clé `<budget>|<début>|<fin>`.
    nom: 'sommesPeriodes',
    cle: 'id',
    pages: [...PAGES_PROPRES_ET_EXTENSIONS, ...PAGES_OM],
  },
  {
    // Objectif d'excédent d'un budget de vie, par cycle (PROC_MB_progression_excedent) : clé `<budget>|<cycle>`.
    nom: 'progressionExcedent',
    cle: 'id',
    pages: [],
  },
  // Budget partagé (partage/), une procédure PROC_MB_partage_* chacune : flux, cycles, postes, comptes des participants,
  // remboursements d'équilibre et bilans annuels.
  ...['partageEcheances', 'partageCycles', 'partagePostes', 'partageMembres', 'partageEquilibre', 'partageAnnees'].map((nom) => ({ nom, cle: 'id', pages: [], reserve: 'seules' })),
];

/** Lectures des dépendances (`financement`) consommées par les routes de Budget et son extension `coreProjectContext`. */
export const budgetConsommationsLectures = [
  { nom: 'fnEnveloppes', pages: PAGES_PROPRES_ET_EXTENSIONS },
  { nom: 'fnVentilations', pages: PAGES_PROPRES_ET_EXTENSIONS },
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
