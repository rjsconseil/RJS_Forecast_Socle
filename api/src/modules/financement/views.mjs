// Vues en lecture seule du middleware transverse Financement (zone FN_).
// Aucun calcul JavaScript, aucun accès direct aux collections de l'état : lecture exclusive par
// Object Management (`om.by`, `om.list`, `om.get`) et par les lectures SQL nommées (`fnEnveloppes`,
// `fnVentilations`, `fnAbandon`).
import {
  ENVELOPE_STATUS_LABELS,
  OVERRUN_REASON_LABELS,
  OVERRUN_STATUS_LABELS,
  REQUEST_STATUS_LABELS,
  envelopeRulesOf,
  isActiveReturn,
  isEnvelopeAbandoned,
  isOpenRequest,
  isOverrunPending,
  taskCostModeOf,
} from './api.mjs';
import { abandonRowsOf, envelopeRowOf, sourcesOfEnvelope, ventilationsOfEnvelope } from './lectures.mjs';
import { targetAdapterOf } from './targets.mjs';

export function overrunView(overrun) {
  if (!overrun) return null;
  return {
    ...overrun,
    statusLabel: OVERRUN_STATUS_LABELS[overrun.status] ?? overrun.status,
    reasonLabel: OVERRUN_REASON_LABELS[overrun.reason] ?? overrun.reason,
  };
}

export function requestView(request) {
  if (!request) return null;
  return {
    ...request,
    statusLabel: REQUEST_STATUS_LABELS[request.status] ?? request.status,
  };
}

export function returnView(ret) {
  if (!ret) return null;
  return {
    ...ret,
    active: isActiveReturn(ret),
    triggered: Boolean(ret.createdEntryId),
  };
}

export function overrunsOfEnvelope(state, om, envelopeId) {
  return om
    .by(state, 'envelopeOverrun', 'envelopeId', envelopeId)
    .slice()
    .sort((a, b) => (a.requestedAt ?? a.createdAt ?? '').localeCompare(b.requestedAt ?? b.createdAt ?? '') || a.id.localeCompare(b.id));
}

export function requestsOfEnvelope(state, om, envelopeId) {
  return om
    .by(state, 'envelopeRequest', 'envelopeId', envelopeId)
    .slice()
    .sort((a, b) => (a.requestedAt ?? a.createdAt ?? '').localeCompare(b.requestedAt ?? b.createdAt ?? '') || a.id.localeCompare(b.id));
}

export function returnsOfEnvelope(state, om, envelopeId) {
  return om
    .by(state, 'envelopeReturn', 'envelopeId', envelopeId)
    .slice()
    .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.id.localeCompare(b.id));
}

/**
 * Chiffres de financement d'une enveloppe (centimes) calculés par PostgreSQL (`PROC_FN_enveloppes` et
 * `PROC_FN_ventilations`). Les gardes de commandes sont exposées sur la propriété non énumérable `guards`.
 */
export function envelopeFigures(state, om, envelope) {
  const f = envelopeRowOf(state, envelope.id);
  const overruns = overrunsOfEnvelope(state, om, envelope.id);
  const pending = overruns.find(isOverrunPending) ?? null;
  const ventilations = ventilationsOfEnvelope(state, envelope.id);
  const byRequester = {};
  for (const v of ventilations) {
    byRequester[v.requesterId] = {
      requesterType: v.requesterType,
      requesterId: v.requesterId,
      shareCents: v.shareCents,
      engagedCents: v.engagedCents,
      paidCents: v.paidCents,
      openCents: v.openCents,
      unbounded: v.unbounded,
      paidBeforeCents: v.paidBeforeCents,
      restMode: v.restMode,
      restCents: v.restCents,
      spentCostCents: v.spentCostCents,
      remainingCents: v.remainingCents,
      cashRemainingCents: v.cashRemainingCents,
      over: v.over,
      unusedCents: v.unusedCents,
      requestCents: v.requestCents,
      hasCharges: v.hasCharges,
      hasPaidBefore: v.hasPaidBefore,
      notPlannedCents: v.notPlannedCents,
      budgetGaugeCents: v.budgetGaugeCents,
      effectiveSpentCents: v.effectiveSpentCents,
      computedGaugeCents: v.computedGaugeCents,
    };
  }
  const rules = envelopeRulesOf(envelope);
  const fig = {
    envelopeId: envelope.id,
    targetType: envelope.targetType,
    funderType: envelope.funderType ?? null,
    funderId: envelope.funderId ?? null,
    status: envelope.status,
    statusLabel: ENVELOPE_STATUS_LABELS[envelope.status] ?? envelope.status,
    revision: envelope.revision,
    fundingSource: f.fundingSource,
    fundingSourceLocked: f.fundingSourceLocked,
    regime: f.regime,
    taskFundingRequired: rules.taskFundingRequired,
    essential: rules.essential,
    allocationCents: f.allocationCents,
    allocationDate: f.allocationDate,
    initialAllocationCents: f.initialAllocationCents,
    approvedOverrunCents: f.approvedOverrunCents,
    billedOverrunCents: f.billedOverrunCents,
    pendingOverrun: overrunView(pending),
    ceilingCents: f.ceilingCents,
    sharesCents: f.sharesCents,
    availableCents: f.availableCents,
    engagedCents: f.engagedCents,
    paidCents: f.paidCents,
    remainingCents: f.remainingCents,
    toPayCents: f.toPayCents,
    uncommittedCents: f.uncommittedCents,
    pendingRequestsCents: f.pendingRequestsCents,
    paidBeforeAllocationCents: f.paidBeforeAllocationCents,
    unsharedChargesCents: f.unsharedChargesCents,
    state: f.state,
    deficit: f.deficit,
    nextBillingDate: f.nextBillingDate,
    allSubItemsDone: f.allSubItemsDone,
    returnsCount: f.returnsCount,
    byRequester,
    taskCost: {
      mode: taskCostModeOf(envelope),
      hourlyRateCents: rules.hourlyRateCents,
    },
    abandoned: isEnvelopeAbandoned(envelope)
      ? { at: envelope.abandonedAt ?? null, reason: envelope.abandonReason ?? null, ...(envelope.abandonment ?? {}) }
      : null,
  };
  Object.defineProperty(fig, 'guards', {
    value: Object.freeze({
      sharesOverCeilingCents: f.sharesOverCeilingCents,
      paidOverCeilingCents: f.paidOverCeilingCents,
      minAllocationForSharesCents: f.minAllocationForSharesCents,
      minAllocationForPaidCents: f.minAllocationForPaidCents,
      allocationAfterBillingCents: f.allocationAfterBillingCents,
      allocationAfterAbandonCents: f.allocationAfterAbandonCents,
      abandonNeedCents: f.abandonNeedCents,
      releasedByAbandonCents: f.releasedByAbandonCents,
      gapCents: f.gapCents,
      keepCents: f.keepCents,
      giveBackCents: f.giveBackCents,
      allSubItemsDone: f.allSubItemsDone,
    }),
  });
  return fig;
}

/**
 * Plan d'abandon générique d'une enveloppe, lu exclusivement depuis PostgreSQL (`fnEnveloppes` + `fnAbandon`)
 * et Object Management (`om.by`). `rendue` : l'enveloppe rend d'elle-même ce qui n'est pas dépensé, ses montants et ses
 * dépassements accordés restent donc écrits pour une reprise.
 */
export function abandonPlanOf(state, om, envelope, { rendue = false } = {}) {
  const fig = envelopeFigures(state, om, envelope);
  const rows = rendue ? [] : abandonRowsOf(state, envelope.id);
  const overruns = overrunsOfEnvelope(state, om, envelope.id);
  const requests = requestsOfEnvelope(state, om, envelope.id);
  const returns = returnsOfEnvelope(state, om, envelope.id);

  const keptOverrunIds = rows.filter((r) => r.kept && !r.trimmed).map((r) => r.id);
  const trimmedRow = rows.find((r) => r.trimmed) ?? null;
  const cancelledOverrunIds = rows.filter((r) => r.cancelled).map((r) => r.id);
  const pendingOverrunIds = overruns.filter(isOverrunPending).map((o) => o.id);
  const requestIds = requests.filter(isOpenRequest).map((r) => r.id);
  const removableReturnIds = returns.filter((r) => isActiveReturn(r) && !r.createdEntryId).map((r) => r.id);

  return {
    regime: fig.regime,
    allocationBeforeCents: fig.allocationCents,
    allocationAfterCents: rendue ? fig.allocationCents : fig.guards.allocationAfterAbandonCents,
    releasedCents: fig.guards.releasedByAbandonCents,
    abandonNeedCents: fig.guards.abandonNeedCents,
    keptOverrunIds,
    trimmedOverrun: trimmedRow ? { id: trimmedRow.id, amountCents: trimmedRow.keptCents } : null,
    cancelledOverrunIds,
    pendingOverrunIds,
    requestIds,
    removableReturnIds,
  };
}

/** Aperçu sérialisable du plan d'abandon (conservé dans `FN_envelopes.abandonment` et exposé en lecture). */
export function abandonPreviewOf(plan) {
  return {
    regime: plan.regime,
    allocationBeforeCents: plan.allocationBeforeCents,
    allocationAfterCents: plan.allocationAfterCents,
    releasedCents: plan.releasedCents,
    cancelledOverrunCount: plan.cancelledOverrunIds.length,
    trimmedOverrunId: plan.trimmedOverrun?.id ?? null,
    trimmedOverrunCents: plan.trimmedOverrun?.amountCents ?? null,
    cancelledRequestCount: plan.requestIds.length,
    refusedPendingOverrunCount: plan.pendingOverrunIds.length,
    cancelledReturnCount: plan.removableReturnIds.length,
  };
}

/** Vue détaillée d'une enveloppe (enveloppe + chiffres SQL + cible résolue par adaptateur + enfants FN_*). */
export function envelopeDetail(socle, state, om, envelope) {
  const adapter = targetAdapterOf(socle, envelope.targetType);
  const figures = envelopeFigures(state, om, envelope);
  const plan = abandonPlanOf(state, om, envelope, { rendue: envelopeRulesOf(envelope).releaseOnInactive });
  const { rules: _rules, ...rawEnvelope } = envelope;
  return {
    envelope: { ...rawEnvelope, ...envelopeRulesOf(envelope) },
    figures,
    target: adapter?.resolveTarget ? adapter.resolveTarget(state, envelope.userId, envelope.id, socle) : null,
    overruns: overrunsOfEnvelope(state, om, envelope.id).map(overrunView),
    requests: requestsOfEnvelope(state, om, envelope.id).map(requestView),
    returns: returnsOfEnvelope(state, om, envelope.id).map(returnView),
    sources: sourcesOfEnvelope(state, envelope.id),
    abandonPreview: abandonPreviewOf(plan),
  };
}
