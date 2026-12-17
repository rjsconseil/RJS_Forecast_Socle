// Lectures nommées du middleware Budget (voir socle/data/lectures.mjs). Chacune a son lot SQL du même nom dans
// socle/data/engines/sql/03-lectures.sql ; le calcul sur brouillon ci-dessous rend exactement les mêmes lignes.
import { arrondi, lie, objets, sansEspacesDeBord, somme } from '../../socle/data/lectures-regles.mjs';
import { PER_YEAR, occurrenceDates, occurrenceKey, parseOccurrenceKey } from './recurrence.mjs';
import { memo } from '../../socle/indexes.mjs';
import { projectAccountingDate, projectFundingSource, projectMoveCents } from './funding-rules.mjs';
import { forecast_depassement_en_attente, forecast_mouvement_compte, forecast_mouvement_regle, forecast_mouvement_valide_projet,
  forecast_recurrence_active, forecast_recurrence_annulee } from '../../socle/data/filtres.mjs';

const PAGES_MOUVEMENTS = ['/api/bpm/register', '/api/bpm/lines', '/api/bpm/centers', '/api/bpm/incomes', '/api/bpm/due',
  '/api/bpm/project-flows', '/api/bpm/spending-caps', '/api/bpm/caps-review'];
const PAGES_PROJETS = ['/api/bpm/projects', '/api/bpm/life-projects', '/api/bpm/tasks'];
const PAGES_CYCLE = ['/api/bpm/projection', '/api/bpm/history', '/api/bpm/financial-outlook', '/api/bpm/summary',
  '/api/bpm/closing', '/api/bpm/closures', '/api/bpm/dashboard', '/api/bpm/figures'];
const PAGES_BILANS = ['/api/bpm/bilans'];
const PAGES_PILOTAGE = ['/api/bpm/life-management'];

/** Récurrence encore active au jour donné (filtre standard forecast_recurrence_active). */
const active = (r, jour) => forecast_recurrence_active(r.cancelledAt, r.endDate, jour);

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
    cles: (state) => objets(state.operations).filter((o) => forecast_mouvement_compte(o.status)).map((o) => o.id),
    ligne(state, id) {
      const o = state.operations?.[id];
      if (!o || !forecast_mouvement_compte(o.status)) return undefined;
      const b = lie(state.budgets, o.budgetId, o.userId);
      const realized = forecast_mouvement_regle(o.status);
      return {
        id: o.id,
        displayLabel: sansEspacesDeBord(o.label),
        displayAmountCents: (realized ? o.realizedAmountCents ?? o.amountCents : o.amountCents) ?? null,
        costCenterLabel: lie(state.costCenters, o.costCenterId, o.userId)?.label ?? null,
        categoryLabel: lie(state.chargeCategories, o.categoryId, o.userId)?.label ?? null,
        effectiveAccountingDate: o.accountingDate ?? o.realizedDate ?? null,
        differenceCents: realized && o.realizedAmountCents != null && o.amountCents != null ? o.realizedAmountCents - o.amountCents : null,
        budgetName: b?.name ?? null,
        role: b?.role ?? null,
        taskTitle: lie(state.tasks, o.taskId, o.userId)?.title ?? null,
        costCenterRef: o.costCenterId ?? (o.standardCostCenter != null ? 'std:' + o.standardCostCenter : null),
      };
    },
  },
  {
    // Un mouvement validé d'un projet de la vie : date d'imputation, source de financement, coût signé.
    nom: 'postings',
    cle: 'id',
    pages: [...PAGES_MOUVEMENTS, ...PAGES_PROJETS, ...PAGES_BILANS, ...PAGES_CYCLE, ...PAGES_PILOTAGE],
    cles: (state) => objets(state.operations).map((o) => o.id),
    ligne(state, id) {
      const o = state.operations?.[id];
      const b = o && lie(state.budgets, o.budgetId, o.userId);
      if (!b || !forecast_mouvement_valide_projet(o.status, b.role, o.direction, o.accountingDate, o.realizedDate,
        b.allocationCents, b.allocationDate, o.independentIncome)) return undefined;
      return {
        id: o.id,
        budgetId: o.budgetId,
        effectiveAccountingDate: projectAccountingDate(o) ?? null,
        effectiveFundingSource: projectFundingSource(o, b),
        projectMoveCents: projectMoveCents(o, b),
      };
    },
  },
  {
    // Une récurrence active : sa moyenne mensuelle (arrondie par ligne) et les totaux mensuels de son budget.
    nom: 'monthly',
    cle: 'id',
    pages: ['/api/bpm/budget-type', '/api/bpm/recurrences', ...PAGES_CYCLE, ...PAGES_PILOTAGE],
    cles: (state) => objets(state.recurrences).map((r) => r.id),
    ligne(state, id, jour) {
      const r = state.recurrences?.[id];
      if (!r || !active(r, jour)) return undefined;
      const moyenne = (x) => (PER_YEAR[x.cadence] && x.amountCents != null ? arrondi((x.amountCents * PER_YEAR[x.cadence]) / 12) : null);
      const memeBudget = objets(state.recurrences).filter((x) => x.budgetId === r.budgetId && x.userId === r.userId && active(x, jour));
      const total = (direction) => somme(memeBudget.filter((x) => x.direction === direction).map(moyenne)) ?? 0;
      return { id: r.id, budgetId: r.budgetId ?? null, monthlyAverageCents: moyenne(r), incomeCents: total('income'), chargeCents: total('charge') };
    },
  },
  {
    // Un budget : le total des dépassements encore en attente de décision.
    nom: 'overruns',
    cle: 'budgetId',
    pages: [...PAGES_PROJETS, ...PAGES_PILOTAGE],
    cles: (state) => objets(state.budgets).map((b) => b.id),
    ligne(state, budgetId) {
      const b = state.budgets?.[budgetId];
      if (!b) return undefined;
      const pending = objets(state.projectOverruns).filter((x) => x.budgetId === b.id && x.userId === b.userId && forecast_depassement_en_attente(x.status));
      return { budgetId: b.id, pendingOverrunCents: somme(pending.map((x) => x.amountCents)) ?? 0 };
    },
  },
  {
    // Une occurrence attendue d'une récurrence non annulée, pas encore devenue un mouvement, dans la fenêtre préparée.
    nom: 'echeances',
    cle: 'id',
    pages: PAGES_ECHEANCES,
    cles(state, jour) {
      const { debut, fin } = fenetreEcheances(jour);
      const reglees = occurrencesReglees(state);
      const cles = [];
      for (const r of objets(state.recurrences)) {
        if (forecast_recurrence_annulee(r.cancelledAt) || r.userId == null) continue;
        for (const d of occurrenceDates(r, debut, fin)) if (!reglees.has(occurrenceKey(r.id, d))) cles.push(occurrenceKey(r.id, d));
      }
      return cles;
    },
    ligne(state, id, jour) {
      const k = parseOccurrenceKey(id);
      const r = k && state.recurrences?.[k.recurrenceId];
      if (!r || r.userId == null || forecast_recurrence_annulee(r.cancelledAt)) return undefined;
      const { debut, fin } = fenetreEcheances(jour);
      if (k.date < debut || k.date > fin || occurrencesReglees(state).has(id)) return undefined;
      if (occurrenceDates(r, k.date, k.date).length !== 1) return undefined;
      return { id, recurrenceId: r.id, budgetId: r.budgetId ?? null, occurrenceDate: k.date };
    },
  },
];
