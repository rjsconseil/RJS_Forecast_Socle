// Réservations de moyens des projets de la vie — middleware Budget (niveau 2).
// Enveloppes, parts et autorisations ne créent aucun flux financier. Seuls les mouvements des tâches
// validés sont imputés, sur leur date comptable et selon leur source cycle/patrimoine.
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { objectsWith } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { DomainError } from '../../../../m_moteur/api/m_errors.mjs';
import { lectureEnVigueur } from '../../../../m_moteur/api/m_readings/m_readings.mjs';
import { envelopeOf, fundingFigures, openRequest, overrunsOf, requestsOf, sharesOf } from './funding-rules.mjs';
import { isOverrunPending } from '../financement/api.mjs';
import { PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
export * from './funding-rules.mjs';

/**
 * Chiffres de financement d'une tâche dans son projet, calculés par PostgreSQL via le moteur générique FN_
 * (`PROC_FN_ventilations`, lecture `fnVentilations`) : part, engagé, réglé, reste, jauge, charges prévues non réglées
 * et part inutilisée d'une tâche terminée (à rendre à l'enveloppe).
 */
export function taskFunding(state, fig, taskId) {
  const t = fig.envelopeId ? lectureEnVigueur(state, 'fnVentilations').get(`${fig.envelopeId}|${taskId}`) : null;
  if (!t) throw new DomainError('LOTS_ABSENTS', `Le financement de la tâche ${taskId} n'a pas été calculé par la base pour cet état.`, { lecture: 'fnVentilations', budgetId: fig.budgetId, envelopeId: fig.envelopeId ?? null, taskId });
  const figures = {
    restMode: t.restMode,
    restCents: t.restCents,
    spentCostCents: t.spentCostCents,
    timeRemainingPct: t.timeRemainingPct,
    timeRemainingCents: t.timeRemainingCents,
    timeConsumptionPercent: t.timeConsumptionPercent,
    timeConsumedCents: t.timeConsumedCents,
    workConsumptionPercent: t.workConsumptionPercent,
    purchaseConsumptionPercent: t.purchaseConsumptionPercent,
    purchaseEquivalentHours: t.purchaseEquivalentHours,
    cashRemainingCents: t.cashRemainingCents,
    shareCents: t.shareCents,
    engagedCents: t.engagedCents,
    paidCents: t.paidCents,
    openCents: t.openCents,
    remainingCents: t.remainingCents,
    over: t.over,
    unbounded: t.unbounded,
    paidBeforeCents: t.paidBeforeCents,
    unusedCents: t.unusedCents,
    budgetGaugeCents: t.budgetGaugeCents,
    effectiveSpentCents: t.effectiveSpentCents,
  };
  for (const k of ['requestCents', 'requestOverCeilingCents', 'requestTopUpOverCeilingCents', 'notPlannedCents']) Object.defineProperty(figures, k, { value: t[k] });
  return figures;
}

/**
 * Ce qu'abandonner un projet changerait, sans rien écrire : lu par l'aperçu de la fiche et par la commande, qui
 * appliquent la même règle [P], calculée par la base (`PROC_FN_enveloppes` et `PROC_FN_abandon`).
 */
export function abandonPlan(state, b, now = today()) {
  const fig = fundingFigures(state, b);
  const env = envelopeOf(state, b);
  const sorts = lectureEnVigueur(state, 'fnAbandon').par('envelopeId', fig.envelopeId);
  const trimmed = sorts.find((x) => x.trimmed) ?? null;
  const sharesAfter = Object.fromEntries(
    Object.keys(sharesOf(state, b))
      .map((taskId) => [taskId, fig.byTask[taskId]?.paidCents ?? 0])
      .filter(([, cents]) => cents > 0),
  );
  const plannedIds = objectsWith(state.operations, 'budgetId', b.id).filter((o) => PREDICATS_ETATS.estMouvementOuvert(o.status)).map((o) => o.id);
  const recurrenceIds = objectsWith(state.recurrences, 'budgetId', b.id).filter((r) => !r.cancelledAt && (!r.endDate || r.endDate >= now)).map((r) => r.id);
  const requestIds = requestsOf(state, b.id).filter(openRequest).map((x) => x.id);
  const pendingOverrunIds = overrunsOf(state, b.id).filter(isOverrunPending).map((x) => x.id);
  return {
    regime: fig.regime,
    paidCents: fig.paidCents,
    allocationBeforeCents: fig.regime ? env?.amountCents ?? null : null,
    allocationAfterCents: fig.guards.allocationAfterAbandonCents,
    releasedCents: fig.guards.releasedByAbandonCents,
    sharesAfter,
    trimmedOverrun: trimmed ? { id: trimmed.id, amountCents: trimmed.keptCents } : null,
    cancelledOverrunIds: sorts.filter((x) => x.cancelled).map((x) => x.id),
    pendingOverrunIds,
    requestIds,
    plannedIds,
    recurrenceIds,
    toPayCents: fig.toPayCents,
  };
}

/** Aperçu d'un abandon, tel que la fiche le présente avant confirmation. */
export const abandonPreview = (plan) => ({
  paidCents: plan.paidCents,
  allocationBeforeCents: plan.allocationBeforeCents,
  allocationAfterCents: plan.allocationAfterCents,
  releasedCents: plan.releasedCents,
  cancelledEntries: plan.plannedIds.length,
  stoppedRecurrences: plan.recurrenceIds.length,
  cancelledRequests: plan.requestIds.length,
  cancelledOverruns: plan.pendingOverrunIds.length + plan.cancelledOverrunIds.length,
  toPayCents: plan.toPayCents,
});

export function pendingOf(state, fig) {
  const x = fig.pendingOverrun;
  if (!x) return null;
  const reqId = x.requestId ?? x.taskBudgetRequestId ?? null;
  const request = reqId ? objectsWith(state.envelopeRequests, 'id', reqId)[0] ?? null : null;
  return {
    id: x.id,
    revision: x.revision,
    amountCents: x.amountCents,
    reason: x.reason,
    taskId: x.taskId ?? null,
    taskTitle: x.taskTitle ?? null,
    requestCents: request?.amountCents ?? null,
  };
}

/** Demande de dépassement en attente du projet, et si l'autoriser couvre la part nécessaire à la tâche. */
export function pendingFor(state, fig, taskId, neededCents) {
  const pending = pendingOf(state, fig);
  return { pendingOverrun: pending, pendingCovers: !!pending && pending.taskId === taskId && (pending.requestCents ?? 0) >= neededCents };
}
