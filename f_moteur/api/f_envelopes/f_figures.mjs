// MOTEUR DE FINANCEMENT F7 — Les chiffres d'une enveloppe et sa vue complète. Rien ne se calcule ici : la base rend chaque chiffre.
import { f_pick } from '../../shared/f_fields.mjs';

/** Ce que les actions contrôlent, sans le montrer. */
const F_GUARD_FIGURES = [
  'sharesOverCeilingCents', 'paidOverCeilingCents', 'minAllocationForSharesCents', 'minAllocationForPaidCents', 'allocationAfterBillingCents',
  'allocationAfterAbandonCents', 'abandonNeedCents', 'releasedByAbandonCents', 'gapCents', 'keepCents', 'giveBackCents', 'allSubItemsDone',
];

/** @param {{ registry: any, calculations: any, rules: any, targets: any, organs: any }} parts `organs` : F8 à F10, montés après F7 */
export function f_createFigures({ registry: { vocabulary }, calculations, rules, targets, organs }) {
  /** Ligne que la base calcule pour une enveloppe. */
  const rowOf = (view, envelopeId) => calculations.row(view, 'envelopes', envelopeId);

  /** Les chiffres d'une enveloppe, en centimes. `guards`, non énumérable : ce que les actions contrôlent. */
  function envelopeFigures(view, envelope) {
    const row = rowOf(view, envelope.id);
    const inForce = rules.rulesOf(envelope);
    const pending = organs.decisions.overrunsOf(view, envelope.id).find(organs.decisions.isOverrunPending);
    const figures = {
      envelopeId: envelope.id,
      targetType: envelope.targetType,
      funderType: envelope.funderType ?? null,
      funderId: envelope.funderId ?? null,
      status: envelope.status,
      statusLabel: vocabulary.label('envelopeStatus', envelope.status),
      revision: envelope.revision,
      ...f_pick(row, ['fundingSource', 'fundingSourceLocked', 'regime']),
      taskFundingRequired: inForce.taskFundingRequired,
      essential: inForce.essential,
      projectKind: inForce.projectKind,
      ...f_pick(row, ['allocationCents', 'allocationDate', 'initialAllocationCents', 'approvedOverrunCents', 'billedOverrunCents']),
      pendingOverrun: organs.decisions.overrunView(pending),
      ...f_pick(row, [
        'ceilingCents', 'sharesCents', 'availableCents', 'engagedCents', 'paidCents', 'remainingCents', 'toPayCents', 'uncommittedCents',
        'pendingRequestsCents', 'paidBeforeAllocationCents', 'unsharedChargesCents', 'state', 'deficit', 'nextBillingDate', 'allSubItemsDone', 'returnsCount',
      ]),
      byRequester: organs.allocation.byRequester(view, envelope.id),
      taskCost: { mode: inForce.taskCostMode, hourlyRateCents: inForce.hourlyRateCents },
      spread: row.provisionPeriods ? {
        periods: row.provisionPeriods,
        perPeriodCents: row.provisionPerPeriodCents,
        startKey: row.provisionStartKey ?? null,
        provisionedCents: row.provisionedCents ?? 0,
        earmarkedCents: row.earmarkedCents ?? 0,
        periodProvisionCents: row.periodProvisionCents ?? 0,
      } : null,
      abandoned: rules.isAbandoned(envelope) ? { at: envelope.abandonedAt ?? null, reason: envelope.abandonReason ?? null, ...envelope.abandonment } : null,
    };
    return Object.defineProperty(figures, 'guards', { value: Object.freeze(f_pick(row, F_GUARD_FIGURES)) });
  }

  /** Tout ce qui se montre d'une enveloppe : elle et ses règles, ses chiffres, sa cible, ses décisions, ses retours, ses sources. */
  function envelopeDetail(view, envelope) {
    const { rules: _own, ...bare } = envelope;
    const inForce = rules.rulesOf(envelope);
    const { decisions, lifecycle, allocation } = organs;
    return {
      envelope: { ...bare, ...inForce },
      figures: envelopeFigures(view, envelope),
      target: targets.resolve(view, envelope),
      overruns: decisions.overrunsOf(view, envelope.id).map(decisions.overrunView),
      requests: decisions.requestsOf(view, envelope.id).map(decisions.requestView),
      returns: lifecycle.returnsOf(view, envelope.id).map(lifecycle.returnView),
      sources: allocation.sourcesOf(view, envelope.id),
      abandonPreview: lifecycle.abandonPreview(lifecycle.abandonPlan(view, envelope, { givesBack: inForce.releaseOnInactive })),
    };
  }

  return { rowOf, envelopeFigures, envelopeDetail };
}
