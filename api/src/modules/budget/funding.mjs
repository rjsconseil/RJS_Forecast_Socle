// Réservations de moyens des projets de la vie — middleware Budget (niveau 2).
// Enveloppes, parts et autorisations ne créent aucun flux financier. Seuls les mouvements des tâches
// validés sont imputés, sur leur date comptable et selon leur source cycle/patrimoine.
import { today } from '../../socle/clock.mjs';
import { objectsWith } from '../../socle/indexes.mjs';
import { DomainError } from '../../socle/errors.mjs';
import { lectureEnVigueur } from '../../socle/data/lectures.mjs';
import { sharesOf, overrunsOf, requestsOf, openRequest, fundingFigures } from './funding-rules.mjs';
export * from './funding-rules.mjs';


/**
 * Chiffres de financement d'une tâche dans son projet, calculés par PostgreSQL via le moteur générique FN_
 * (`PROC_FN_ventilations`, lecture `fnVentilations`) : part, engagé, réglé, reste, jauge, charges prévues non réglées
 * et part inutilisée d'une tâche terminée (à rendre à l'enveloppe).
 */
export function taskFunding(state, fig, taskId) {
  const useFn = Boolean(fig.envelopeId);
  const t = useFn
    ? lectureEnVigueur(state, 'fnVentilations').get(`${fig.envelopeId}|${taskId}`)
    : lectureEnVigueur(state, 'financementTaches').get(`${fig.budgetId}|${taskId}`);
  if (!t) throw new DomainError('LOTS_ABSENTS', `Le financement de la tâche ${taskId} n'a pas été calculé par la base pour cet état.`, { lecture: useFn ? 'fnVentilations' : 'financementTaches', budgetId: fig.budgetId, envelopeId: fig.envelopeId ?? null, taskId });
  const figures = {
    /** Mode choisi par le projet, et le montant à montrer : « Budget restant » (temps restant) ou « Budget consommé » (taux × heures). */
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
    // La tâche dépasse sa part quand son temps est dépassé ou quand ses achats réglés passent au-delà de la part.
    over: t.over,
    unbounded: t.unbounded,
    paidBeforeCents: t.paidBeforeCents,
    unusedCents: t.unusedCents,
    ...(useFn ? { budgetGaugeCents: t.budgetGaugeCents, effectiveSpentCents: t.effectiveSpentCents } : {}),
  };
  // Gardes des commandes : demande ouverte de la tâche et ce qu'elle porterait au-delà du plafond du projet ; part pas
  // encore planifiée en charges (hors des réponses de l'API).
  for (const k of ['requestCents', 'requestOverCeilingCents', 'requestTopUpOverCeilingCents', 'notPlannedCents']) Object.defineProperty(figures, k, { value: t[k] });
  return figures;
}

/**
 * Ce qu'abandonner un projet changerait, sans rien écrire : lu par l'aperçu de la fiche et par la commande, qui
 * appliquent la même règle [P], calculée par la base (lectures `financement` et `financementAbandon`).
 * - L'enveloppe est ramenée à ce que le projet a réglé (jamais sous les dépassements déjà facturés) ; le reste,
 *   avec les dépassements autorisés devenus inutiles, revient au budget de vie.
 * - Les dépassements autorisés mais pas encore facturés ne sont gardés qu'à hauteur des règlements au-delà de
 *   l'enveloppe ; les demandes de part et de dépassement en attente sont annulées.
 * - Chaque part de tâche est ramenée à ce que la tâche a réglé ; les retours pas encore déclenchés sont retirés.
 * - Les charges et entrées prévues non réglées sont annulées ; les récurrences s'arrêtent. Le réglé reste.
 */
export function abandonPlan(state, b, now = today()) {
  const fig = fundingFigures(state, b);
  const useFn = Boolean(fig.envelopeId);
  const fnSorts = useFn ? lectureEnVigueur(state, 'fnAbandon').par('envelopeId', fig.envelopeId) : [];
  // Correspondance chronologique exacte (même ordre ORDER BY coalesce(decidedAt, requestedAt), createdAt que FUNC_FN_abandon)
  // entre `FN_envelope_overruns` et le miroir `MP_project_overruns` le temps de la transition vers F5.
  const approvedLegacy = overrunsOf(state, b.id)
    .filter((o) => o.status === 'approved')
    .slice()
    .sort((a, c) => (a.decidedAt ?? a.requestedAt ?? '').localeCompare(c.decidedAt ?? c.requestedAt ?? '') || (a.createdAt ?? '').localeCompare(c.createdAt ?? ''));
  const sorts = useFn
    ? fnSorts.map((row, idx) => ({ ...row, legacyId: approvedLegacy[idx]?.id ?? null }))
    : lectureEnVigueur(state, 'financementAbandon').par('budgetId', b.id).map((row) => ({ ...row, legacyId: row.id }));
  const trimmed = sorts.find((x) => x.trimmed) ?? null;
  const sharesAfter = Object.fromEntries(
    Object.keys(sharesOf(b))
      .map((taskId) => [taskId, fig.byTask[taskId]?.paidCents ?? 0])
      .filter(([, cents]) => cents > 0),
  );
  const plannedIds = objectsWith(state.operations, 'budgetId', b.id).filter((o) => o.status === 'planned').map((o) => o.id);
  const recurrenceIds = objectsWith(state.recurrences, 'budgetId', b.id).filter((r) => !r.cancelledAt && (!r.endDate || r.endDate >= now)).map((r) => r.id);
  const requestIds = requestsOf(state, b.id).filter(openRequest).map((x) => x.id);
  const pendingOverrunIds = overrunsOf(state, b.id).filter((x) => x.status === 'pending').map((x) => x.id);
  return {
    regime: fig.regime,
    paidCents: fig.paidCents,
    allocationBeforeCents: fig.regime ? b.allocationCents : null,
    allocationAfterCents: fig.guards.allocationAfterAbandonCents,
    /** Ce qui revient au budget de vie : enveloppe non consommée et dépassements autorisés devenus inutiles. */
    releasedCents: fig.guards.releasedByAbandonCents,
    sharesAfter,
    trimmedOverrun: trimmed?.legacyId ? { id: trimmed.legacyId, amountCents: trimmed.keptCents } : null,
    cancelledOverrunIds: sorts.filter((x) => x.cancelled && x.legacyId).map((x) => x.legacyId),
    fnTrimmedOverrun: useFn && trimmed ? { id: trimmed.id, amountCents: trimmed.keptCents } : null,
    fnCancelledOverrunIds: useFn ? fnSorts.filter((x) => x.cancelled).map((x) => x.id) : [],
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
  const request = x.taskBudgetRequestId ? state.taskBudgetRequests?.[x.taskBudgetRequestId] : null;
  return { id: x.id, revision: x.revision, amountCents: x.amountCents, reason: x.reason, taskId: x.taskId ?? null, taskTitle: x.taskTitle ?? null, requestCents: request?.amountCents ?? null };
}

/** Demande de dépassement en attente du projet, et si l'autoriser couvre la part nécessaire à la tâche. */
export function pendingFor(state, fig, taskId, neededCents) {
  const pending = pendingOf(state, fig);
  return { pendingOverrun: pending, pendingCovers: !!pending && pending.taskId === taskId && (pending.requestCents ?? 0) >= neededCents };
}
