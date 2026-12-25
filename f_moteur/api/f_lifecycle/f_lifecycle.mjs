// MOTEUR DE FINANCEMENT F10 — Cycle de vie : libérer, abandonner, reprendre ou clôturer une enveloppe, et programmer les retours qu'elle attend.
import { f_pick } from '../../shared/f_fields.mjs';

export function f_mount({ registry, objects, calculations, time, envelopes, decisions }) {
  const { vocabulary, codes: { envelopeStatus, overrunStatus, requestStatus, returnCadence, billingMode }, fail, checks, text } = registry;
  const { viewOf, userOf } = objects;
  const forbid = (message, details) => fail('FORBIDDEN_BY_RULE', message, details);
  const expectedRevision = (input) => input.expectedRevision;

  // ---------- retours programmés ----------

  const isActiveReturn = (ret) => Boolean(ret) && !ret.cancelledAt;
  const isTriggeredReturn = (ret) => Boolean(ret?.createdEntryId);
  const isAwaitedReturn = (ret) => isActiveReturn(ret) && !isTriggeredReturn(ret);
  const returnView = (ret) => (ret ? { ...ret, active: isActiveReturn(ret), triggered: isTriggeredReturn(ret) } : null);
  const returnsOf = (view, envelopeId) => [...objects.by(view, 'envelopeReturn', 'envelopeId', envelopeId)]
    .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.id.localeCompare(b.id));
  /** Une enveloppe n'attend qu'un retour par origine. */
  const returnFrom = (view, envelopeId, { sourceType, sourceId }) => returnsOf(view, envelopeId).find((x) => x.sourceType === sourceType && x.sourceId === sourceId) ?? null;
  const newReturn = (envelope, fields) => ({ envelopeId: envelope.id, ...fields, createdEntryType: null, createdEntryId: null, triggeredAt: null, cancelledAt: null, ...envelopes.markOf(envelope) });

  function assertAwaited(ret) {
    if (isTriggeredReturn(ret)) forbid('return.alreadyTriggered', { returnId: ret.id, createdEntryId: ret.createdEntryId });
    if (!isActiveReturn(ret)) forbid('return.cancelled', { returnId: ret.id });
  }

  /** L'écriture qu'un retour a créée chez l'hôte. */
  const triggeredFields = (/** @type {Record<string, any>} */ { createdEntryType, createdEntryId, triggeredAt }) => ({
    createdEntryType: checks.requiredId('createdEntryType', createdEntryType),
    createdEntryId: checks.requiredId('createdEntryId', createdEntryId),
    triggeredAt: checks.date('triggeredAt', triggeredAt) ?? time.today(),
  });

  /** Programme un retour, ou change celui de la même origine ; un retour annulé redevient attendu. */
  function upsertReturn(tx, envelope, { sourceType, sourceId, label, amountCents, cadence = returnCadence.once }) {
    const existing = returnFrom(viewOf(tx), envelope.id, { sourceType, sourceId });
    return existing
      ? objects.update(tx, existing, { label, amountCents, cadence, cancelledAt: null })
      : objects.create(tx, 'envelopeReturn', newReturn(envelope, { sourceType, sourceId, label, amountCents, cadence }));
  }

  function cancelReturn(tx, id, cancelledAt = time.today()) {
    const ret = objects.owned(viewOf(tx), 'envelopeReturn', id, userOf(tx));
    return isActiveReturn(ret) ? objects.update(tx, ret, { cancelledAt }) : ret;
  }

  function markReturnTriggered(tx, ret, entry) {
    assertAwaited(ret);
    return objects.update(tx, ret, triggeredFields(entry));
  }

  const readReturn = (ctx, id) => objects.read(ctx, (view, userId) => returnView(objects.owned(view, 'envelopeReturn', id, userId)));

  /**
   * F_EXT_L_setReturn — programme ou change le retour d'une origine ; sans montant, l'annule.
   * @param {{ userId: string }} ctx
   * @param {string} envelopeId
   * @param {{ sourceType?: string, sourceId?: string, amount?: number | null, label?: string, cadence?: string, expectedRevision?: number }} [input]
   *   `expectedRevision` : la version de l'enveloppe
   */
  async function setReturn(ctx, envelopeId, input = {}) {
    const { written, returnId = null } = await objects.command('setEnvelopeReturn', ctx, input, (tx, userId) => {
      const view = viewOf(tx);
      const envelope = envelopes.ownedEnvelope(view, envelopeId, userId);
      objects.checkRevision(envelope, checks.revision(input.expectedRevision));
      const origin = { sourceType: checks.requiredId('sourceType', input.sourceType), sourceId: checks.requiredId('sourceId', input.sourceId) };
      const existing = returnFrom(view, envelope.id, origin);
      const amountCents = checks.money('amount', input.amount, { nullable: true, positive: true });
      if (isTriggeredReturn(existing)) forbid('return.locked', { field: 'amount', returnId: existing.id, createdEntryId: existing.createdEntryId });
      if (amountCents === null) return isActiveReturn(existing) ? { returnId: objects.update(tx, existing, { cancelledAt: time.today() }).id } : null;
      const label = checks.text('label', input.label, { max: 200 }) || text('return.label', { source: origin.sourceId });
      const cadence = checks.choice('cadence', input.cadence, vocabulary.codes('returnCadence'), returnCadence.once);
      return { returnId: upsertReturn(tx, envelope, { ...origin, label, amountCents, cadence }).id };
    });
    return { written, envelopeId, returnItem: returnId ? await readReturn(ctx, returnId) : null };
  }

  /**
   * F_EXT_L_triggerReturn — un retour arrive : sa cible écrit l'entrée d'argent et en rend l'identifiant ; à défaut, l'appelant le donne.
   * @param {{ userId: string }} ctx
   * @param {string} id
   * @param {{ createdEntryType?: string, createdEntryId?: string, triggeredAt?: string, expectedRevision?: number }} [input]
   */
  async function triggerReturn(ctx, id, input = {}) {
    let effects;
    await objects.mutate('triggerEnvelopeReturn', ctx, input, {
      kind: 'envelopeReturn',
      id,
      revision: expectedRevision,
      fields(tx, ret, userId) {
        const envelope = envelopes.ownedEnvelope(viewOf(tx), ret.envelopeId, userId);
        assertAwaited(ret);
        const answer = envelopes.tell(tx, envelope, 'onReturnTriggered', ret);
        effects = Array.isArray(answer?.effects) ? answer.effects : [];
        const entry = answer?.createdEntryType && answer.createdEntryId ? answer : input;
        return triggeredFields({ ...f_pick(entry, ['createdEntryType', 'createdEntryId']), triggeredAt: input.triggeredAt });
      },
      after: (_tx, ret) => ({ returnId: id, ...f_pick(ret, ['envelopeId', 'createdEntryType', 'createdEntryId']) }),
    });
    return { returnItem: await readReturn(ctx, id), effects };
  }

  // ---------- abandon ----------

  /**
   * Ce que ferait un abandon, d'après la base. `givesBack` : l'enveloppe rend d'elle-même ce qui n'est pas dépensé ; ses montants et ses
   * dépassements accordés restent donc écrits pour une reprise.
   */
  function abandonPlan(view, envelope, { givesBack = false } = {}) {
    const row = envelopes.rowOf(view, envelope.id);
    const granted = givesBack ? [] : calculations.reading(view, 'abandonment').by('envelopeId', envelope.id);
    const trimmed = granted.find((o) => o.trimmed);
    const idsOf = (list) => list.map(({ id }) => id);
    return {
      regime: row.regime,
      allocationBeforeCents: row.allocationCents,
      allocationAfterCents: givesBack ? row.allocationCents : row.allocationAfterAbandonCents,
      releasedCents: row.releasedByAbandonCents,
      abandonNeedCents: row.abandonNeedCents,
      keptOverrunIds: idsOf(granted.filter((o) => o.kept && !o.trimmed)),
      trimmedOverrun: trimmed ? { id: trimmed.id, amountCents: trimmed.keptCents } : null,
      cancelledOverrunIds: idsOf(granted.filter((o) => o.cancelled)),
      pendingOverrunIds: idsOf(decisions.overrunsOf(view, envelope.id).filter(decisions.isOverrunPending)),
      requestIds: idsOf(decisions.requestsOf(view, envelope.id).filter(decisions.isOpenRequest)),
      removableReturnIds: idsOf(returnsOf(view, envelope.id).filter(isAwaitedReturn)),
    };
  }

  /** Ce qu'un plan d'abandon change, en chiffres : montré avant l'abandon, gardé après. */
  const abandonPreview = (plan) => ({
    ...f_pick(plan, ['regime', 'allocationBeforeCents', 'allocationAfterCents', 'releasedCents']),
    cancelledOverrunCount: plan.cancelledOverrunIds.length,
    trimmedOverrunId: plan.trimmedOverrun?.id ?? null,
    trimmedOverrunCents: plan.trimmedOverrun?.amountCents ?? null,
    cancelledRequestCount: plan.requestIds.length,
    refusedPendingOverrunCount: plan.pendingOverrunIds.length,
    cancelledReturnCount: plan.removableReturnIds.length,
  });

  /** Écrit un même changement sur plusieurs objets d'un genre. */
  function updateAll(tx, kind, ids, patch) {
    for (const id of ids) objects.update(tx, objects.get(viewOf(tx), kind, id), patch);
  }

  /** Change l'état d'une enveloppe, prévient sa cible, et rend sa vue complète. */
  async function change(action, ctx, id, input, { fields, tell }) {
    await objects.mutate(action, ctx, input, {
      kind: 'envelope',
      id,
      revision: expectedRevision,
      fields,
      after(tx, envelope) {
        tell(tx, envelope);
        return { envelopeId: id };
      },
    });
    return envelopes.readEnvelope(ctx, id);
  }
  const tellChange = (tx, envelope) => envelopes.tell(tx, envelope, 'syncEnvelope');

  /**
   * F_EXT_L_abandonEnvelope — arrête l'enveloppe : ses demandes sont annulées, et elle revient à ce qui est déjà payé.
   * @param {{ userId: string }} ctx
   * @param {string} id
   * @param {{ reason?: string, expectedRevision?: number }} [input]
   */
  async function abandonEnvelope(ctx, id, input = {}) {
    const detail = await change('abandonEnvelope', ctx, id, input, {
      fields(tx, envelope) {
        if (envelopes.isAbandoned(envelope)) forbid('envelope.alreadyAbandoned', { envelopeId: id });
        if (envelopes.isClosed(envelope)) forbid('envelope.closedNotAbandonable', { envelopeId: id });
        const now = time.today();
        const plan = abandonPlan(viewOf(tx), envelope, { givesBack: envelopes.rulesOf(envelope).releaseOnInactive });
        const abandonReason = checks.text('reason', input.reason, { max: 1000 }) || null;
        updateAll(tx, 'envelopeRequest', plan.requestIds, { status: requestStatus.cancelled, decidedAt: now });
        updateAll(tx, 'envelopeOverrun', plan.pendingOverrunIds, { status: overrunStatus.refused, decidedAt: now });
        updateAll(tx, 'envelopeOverrun', plan.cancelledOverrunIds, { status: overrunStatus.cancelled, cancelledAt: now });
        if (plan.trimmedOverrun) updateAll(tx, 'envelopeOverrun', [plan.trimmedOverrun.id], { amountCents: plan.trimmedOverrun.amountCents });
        updateAll(tx, 'envelopeReturn', plan.removableReturnIds, { cancelledAt: now });
        return {
          ...(plan.regime ? { amountCents: plan.allocationAfterCents } : {}),
          status: envelopeStatus.abandoned, abandonedAt: now, abandonReason, abandonment: abandonPreview(plan),
        };
      },
      tell(tx, envelope) {
        tellChange(tx, envelope);
        envelopes.tell(tx, envelope, 'onEnvelopeAbandoned', envelope.abandonment);
      },
    });
    return { envelopeId: id, abandonment: detail.envelope.abandonment, ...detail };
  }

  /** F_EXT_L_releaseEnvelope — ce qu'elle finance est fini : l'enveloppe ne reçoit plus rien, et peut être reprise. */
  const releaseEnvelope = (ctx, id, input = {}) => change('releaseEnvelope', ctx, id, input, {
    fields(_tx, envelope) {
      if (!envelopes.isActive(envelope)) forbid('envelope.onlyActiveReleased', { envelopeId: id });
      return { status: envelopeStatus.released };
    },
    tell: tellChange,
  });

  /** F_EXT_L_resumeEnvelope — une enveloppe libérée ou abandonnée reprend. */
  const resumeEnvelope = (ctx, id, input = {}) => change('resumeEnvelope', ctx, id, input, {
    fields(_tx, envelope) {
      if (!envelopes.isStopped(envelope)) forbid('envelope.notStopped', { envelopeId: id });
      return { status: envelopeStatus.active, abandonedAt: null, abandonReason: null, abandonment: null };
    },
    tell: tellChange,
  });

  // ---------- clôture ----------

  /** Ferme ce qui attend encore autour d'une enveloppe. Un dépassement accordé et pas encore facturé l'empêche. */
  function closeAround(tx, envelope) {
    const view = viewOf(tx);
    if (envelopes.isClosed(envelope)) forbid('envelope.alreadyClosed', { envelopeId: envelope.id });
    const overruns = decisions.overrunsOf(view, envelope.id);
    const billed = envelopes.rulesOf(envelope).overrunBillingMode !== billingMode.none;
    if (billed && overruns.some(decisions.isOverrunApproved)) forbid('envelope.unbilledOverrun', { envelopeId: envelope.id });
    const now = time.today();
    for (const request of decisions.requestsOf(view, envelope.id).filter(decisions.isOpenRequest)) objects.update(tx, request, { status: requestStatus.cancelled, decidedAt: now });
    for (const overrun of overruns.filter(decisions.isOverrunPending)) objects.update(tx, overrun, { status: overrunStatus.refused, decidedAt: now });
    for (const ret of returnsOf(view, envelope.id).filter(isAwaitedReturn)) objects.update(tx, ret, { cancelledAt: now });
    return { status: envelopeStatus.closed };
  }
  const tellClosed = (tx, envelope) => envelopes.tell(tx, envelope, 'onEnvelopeClosed');

  /** Clôture une enveloppe dans l'écriture en cours, avec ce qu'elle finançait. */
  function applyCloseEnvelope(tx, envelope) {
    const closed = objects.update(tx, envelope, closeAround(tx, envelope));
    tellClosed(tx, closed);
    return closed;
  }

  /** F_EXT_L_closeEnvelope — l'enveloppe ne servira plus : elle ne se reprend pas. */
  const closeEnvelope = (ctx, id, input = {}) => change('closeEnvelope', ctx, id, input, { fields: closeAround, tell: tellClosed });

  return {
    isActiveReturn, isTriggeredReturn, returnsOf, returnView, upsertReturn, cancelReturn, markReturnTriggered, setReturn, triggerReturn,
    abandonPlan, abandonPreview, applyCloseEnvelope,
    abandonEnvelope, releaseEnvelope, resumeEnvelope, closeEnvelope,
  };
}
