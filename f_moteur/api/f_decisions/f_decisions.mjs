// MOTEUR DE FINANCEMENT F9 — Décisions : demander une part ou un dépassement, l'accorder ou le refuser, le facturer.
//
// Une demande accordée ne prend que ce qui reste sous le plafond de l'enveloppe ; ce qui manque devient un dépassement, qui attend l'accord du
// financeur. Ce qu'il manque se lit dans la base (F_EXT_5_items), jamais ici.
const F_ANSWERS = ['approve', 'refuse', 'cancel'];

export function f_mount({ registry, objects, calculations, time, envelopes, allocation }) {
  const { vocabulary, codes: { overrunStatus, overrunReason, requestStatus, billingMode }, fail, checks, format, text } = registry;
  const { viewOf, userOf } = objects;

  // ---------- lire ----------

  const isOverrun = (group) => (overrun) => vocabulary.is('overrunStatus', overrun?.status, group);
  const isOverrunPending = isOverrun('pending');
  const isOverrunApproved = isOverrun('approved');
  const isOpenRequest = (request) => vocabulary.is('requestStatus', request?.status, 'open');
  const isRequestPending = (request) => request?.status === requestStatus.pending;
  const isRequestAwaitingFunder = (request) => request?.status === requestStatus.awaitingFunder;

  // Le jour de la demande, puis l'heure où elle a été écrite : deux demandes du même jour gardent leur ordre.
  const askedOn = ({ requestedAt, createdAt, id }) => [requestedAt ?? createdAt ?? '', createdAt ?? '', id];
  const oldestFirst = (a, b) => askedOn(a).map((value, i) => value.localeCompare(askedOn(b)[i])).find(Boolean) ?? 0;
  const overrunsOf = (view, envelopeId) => [...objects.by(view, 'envelopeOverrun', 'envelopeId', envelopeId)].sort(oldestFirst);
  const requestsOf = (view, envelopeId) => [...objects.by(view, 'envelopeRequest', 'envelopeId', envelopeId)].sort(oldestFirst);

  const overrunView = (overrun) => (overrun ? { ...overrun, statusLabel: vocabulary.label('overrunStatus', overrun.status), reasonLabel: vocabulary.label('overrunReason', overrun.reason) } : null);
  const requestView = (request) => (request ? { ...request, statusLabel: vocabulary.label('requestStatus', request.status) } : null);

  /** Ce qu'un règlement prend sur son sous-élément et sur son enveloppe, relu par la base juste après son écriture. */
  const settlementOf = (view, movementId) => calculations.row(view, 'settlements', movementId);

  // ---------- gestes, dans une écriture en cours ----------

  /** Champs d'un dépassement accordé : facturé à la fin de la période, ou acquis tout de suite quand la règle de l'enveloppe le dit. */
  function approvalPatch(view, userId, envelope) {
    const decidedAt = time.today();
    const billed = envelopes.rulesOf(envelope).overrunBillingMode !== billingMode.none;
    const period = billed ? time.periodOf(view, userId, decidedAt) : null;
    return { status: overrunStatus.approved, decidedAt, billingDate: period?.end ?? null, periodKey: period?.key ?? null };
  }

  /** Demande un dépassement ; `approve` : accordé dans le même geste. */
  function buildOverrun(tx, envelope, { requestId = null, requesterType = null, requesterId = null, reason, amountCents, note = null, approve = false, requestedBy = null }) {
    return objects.create(tx, 'envelopeOverrun', {
      envelopeId: envelope.id, requestId, requesterType, requesterId, periodKey: null, amountCents, status: overrunStatus.pending, reason, note,
      requestedAt: time.today(), decidedAt: null, billingDate: null, billedAt: null, cancelledAt: null,
      ...(requestedBy ? { requestedBy } : {}),
      ...(envelopes.rulesOf(envelope).allowMultiplePendingOverruns ? { allowConcurrent: true } : {}),
      ...(approve ? { ...approvalPatch(viewOf(tx), userOf(tx), envelope), ...(requestedBy ? { decidedBy: requestedBy } : {}) } : {}),
      ...envelopes.markOf(envelope),
    });
  }

  /** Ouvre une demande sans la contrôler contre celles qui existent : c'est l'affaire de qui la compose. */
  function buildRequest(tx, envelope, { requesterType, requesterId, amountCents, reason = null, note = null, status = requestStatus.pending, requestedAt = time.today(), decidedAt = null, overrunId = null }) {
    return objects.create(tx, 'envelopeRequest', {
      envelopeId: envelope.id, overrunId, requesterType: checks.requiredId('requesterType', requesterType), requesterId: checks.requiredId('requesterId', requesterId),
      amountCents, status, reason, note, requestedAt, decidedAt, ...envelopes.markOf(envelope),
    });
  }

  const updateOf = (kind) => (tx, id, patch, { shared = false } = {}) => objects.update(tx, objects.owned(viewOf(tx), kind, id, userOf(tx), { shared }), patch);
  const updateOverrun = updateOf('envelopeOverrun');
  const updateRequest = updateOf('envelopeRequest');

  // ---------- demandes ----------

  const readAnswer = (input) => checks.choice('decision', input.decision, F_ANSWERS);
  const readNote = (input) => checks.text('note', input.note, { max: 1000 }) || null;
  const readRequest = (ctx, id) => objects.read(ctx, (view, userId) => objects.owned(view, 'envelopeRequest', id, userId));

  /**
   * F_EXT_L_createRequest — un sous-élément demande une part de l'enveloppe.
   * @param {{ userId: string }} ctx
   * @param {string} envelopeId
   * @param {{ requesterType?: string, requesterId?: string, amount?: number, reason?: string, note?: string, requestKey?: string }} [input]
   */
  async function createRequest(ctx, envelopeId, input = {}) {
    const saved = await objects.command('createEnvelopeRequest', ctx, input, (tx, userId) => {
      const view = viewOf(tx);
      const envelope = envelopes.ownedEnvelope(view, envelopeId, userId);
      const requesterType = checks.requiredId('requesterType', input.requesterType);
      const requesterId = checks.requiredId('requesterId', input.requesterId);
      if (requestsOf(view, envelope.id).some((r) => isOpenRequest(r) && r.requesterType === requesterType && r.requesterId === requesterId)) {
        fail('UNIQUENESS_VIOLATION', 'request.alreadyOpen', { envelopeId: envelope.id, requesterType, requesterId });
      }
      const request = buildRequest(tx, envelope, {
        requesterType, requesterId, amountCents: checks.money('amount', input.amount, { positive: true }),
        reason: checks.text('reason', input.reason, { max: 200 }) || null, note: readNote(input),
      });
      return { requestId: request.id, envelopeId: envelope.id };
    }, { creation: true });
    return { ...saved, request: requestView(await readRequest(ctx, saved.requestId)) };
  }

  /** Ce que devient une demande : accordée sous le plafond, en attente du financeur au-delà, refusée ou annulée. */
  function requestDecision(tx, request, input, userId) {
    const view = viewOf(tx);
    const envelope = envelopes.ownedEnvelope(view, request.envelopeId, userId);
    if (!isOpenRequest(request)) fail('FORBIDDEN_BY_RULE', 'request.alreadyDecided', { requestId: request.id, status: request.status });
    const answer = readAnswer(input);
    const decidedAt = time.today();
    if (answer !== 'approve') {
      const linked = request.overrunId ? objects.get(view, 'envelopeOverrun', request.overrunId) : null;
      if (isOverrunPending(linked)) objects.update(tx, linked, { status: overrunStatus.refused, decidedAt });
      return { status: answer === 'cancel' ? requestStatus.cancelled : requestStatus.refused, decidedAt };
    }
    if (!isRequestPending(request)) fail('FORBIDDEN_BY_RULE', 'request.overrunFirst', { requestId: request.id, overrunId: request.overrunId });
    const seen = 'expectedEnvelopeRevision' in input ? input.expectedEnvelopeRevision : input.expectedRevisions?.[envelope.id];
    if (seen !== undefined) objects.checkRevision(envelope, checks.revision(seen));
    if (!envelopes.inRegime(envelope)) fail('FORBIDDEN_BY_RULE', 'request.noAllocation', { envelopeId: envelope.id });
    const missing = allocation.itemOf(view, envelope.id, request.requesterId)?.requestOverCeilingCents ?? 0;
    if (missing <= 0) return { status: requestStatus.approved, decidedAt };
    const { requesterType, requesterId, note } = request;
    const overrun = buildOverrun(tx, envelope, { requestId: request.id, requesterType, requesterId, reason: overrunReason.allocation, amountCents: missing, note });
    return { status: requestStatus.awaitingFunder, overrunId: overrun.id };
  }

  const tellApproved = (tx, request) => envelopes.tell(tx, objects.get(viewOf(tx), 'envelope', request.envelopeId), 'onRequestApproved', request);

  /**
   * F_EXT_L_decideRequest
   * @param {{ userId: string }} ctx
   * @param {string} id
   * @param {{ decision?: string, expectedRevision?: number, expectedEnvelopeRevision?: number, expectedRevisions?: Record<string, number> }} [input]
   */
  async function decideRequest(ctx, id, input = {}) {
    await objects.mutate('decideEnvelopeRequest', ctx, input, {
      kind: 'envelopeRequest',
      id,
      revision: ({ expectedRevision, expectedRevisions }) => expectedRevision ?? expectedRevisions?.[id],
      fields: (tx, request, userId) => requestDecision(tx, request, input, userId),
      after(tx, request) {
        if (request.status === requestStatus.approved) tellApproved(tx, request);
        return { requestId: id, overrunId: request.overrunId ?? null };
      },
    });
    return objects.read(ctx, (view, userId) => {
      const request = objects.owned(view, 'envelopeRequest', id, userId);
      return { request: requestView(request), overrun: request.overrunId ? overrunView(objects.get(view, 'envelopeOverrun', request.overrunId)) : null };
    });
  }

  // ---------- dépassements ----------

  /**
   * F_EXT_L_createOverrun
   * @param {{ userId: string }} ctx
   * @param {string} envelopeId
   * @param {{ requesterType?: string, requesterId?: string, amount?: number, reason?: string, note?: string, approve?: boolean, requestKey?: string }} [input]
   */
  async function createOverrun(ctx, envelopeId, input = {}) {
    const saved = await objects.command('createEnvelopeOverrun', ctx, input, (tx, userId) => {
      const envelope = envelopes.ownedEnvelope(viewOf(tx), envelopeId, userId);
      if (!envelopes.inRegime(envelope)) fail('FORBIDDEN_BY_RULE', 'overrun.noAllocation', { envelopeId: envelope.id });
      const overrun = buildOverrun(tx, envelope, {
        requesterType: checks.optionalId('requesterType', input.requesterType), requesterId: checks.optionalId('requesterId', input.requesterId),
        reason: checks.choice('reason', input.reason, vocabulary.codes('overrunReason')), amountCents: checks.money('amount', input.amount, { positive: true }),
        note: readNote(input), approve: checks.yesNo('approve', input.approve),
      });
      return { overrunId: overrun.id, envelopeId: envelope.id };
    }, { creation: true });
    return { ...saved, overrun: overrunView(await objects.read(ctx, (view, userId) => objects.owned(view, 'envelopeOverrun', saved.overrunId, userId))) };
  }

  /** La demande qui attendait ce dépassement suit sa décision. Rend une phrase quand l'accord ne suffit plus. */
  function settleRequest(tx, overrun) {
    const view = viewOf(tx);
    const request = overrun.requestId ? objects.get(view, 'envelopeRequest', overrun.requestId) : null;
    if (!isRequestAwaitingFunder(request)) return null;
    const { decidedAt } = overrun;
    if (!isOverrunApproved(overrun)) {
      objects.update(tx, request, { status: overrun.status === overrunStatus.cancelled ? requestStatus.cancelled : requestStatus.refused, decidedAt });
      return null;
    }
    const missing = allocation.itemOf(view, overrun.envelopeId, request.requesterId)?.requestTopUpOverCeilingCents ?? 0;
    if (missing <= 0) {
      tellApproved(tx, objects.update(tx, request, { status: requestStatus.approved, decidedAt }));
      return null;
    }
    // La ventilation a changé pendant l'attente : la demande revient à qui tient l'enveloppe.
    const { ceilingCents } = envelopes.rowOf(view, overrun.envelopeId);
    objects.update(tx, request, { status: requestStatus.pending, overrunId: null });
    return text('overrun.toReview', { amount: format.money(overrun.amountCents), ceiling: format.money(ceilingCents), missing: format.money(missing) });
  }

  /**
   * F_EXT_L_decideOverrun
   * @param {{ userId: string }} ctx
   * @param {string} id
   * @param {{ decision?: string, expectedRevision?: number }} [input]
   */
  async function decideOverrun(ctx, id, input = {}) {
    const { notice } = await objects.mutate('decideEnvelopeOverrun', ctx, input, {
      kind: 'envelopeOverrun',
      id,
      revision: ({ expectedRevision }) => expectedRevision,
      fields(tx, overrun, userId) {
        if (!isOverrunPending(overrun)) fail('FORBIDDEN_BY_RULE', 'overrun.alreadyDecided', { overrunId: id, status: overrun.status });
        const envelope = envelopes.ownedEnvelope(viewOf(tx), overrun.envelopeId, userId);
        const answer = readAnswer(input);
        if (answer === 'approve') return approvalPatch(viewOf(tx), userId, envelope);
        const decidedAt = time.today();
        return answer === 'cancel' ? { status: overrunStatus.cancelled, decidedAt, cancelledAt: decidedAt } : { status: overrunStatus.refused, decidedAt };
      },
      after: (tx, overrun) => ({ overrunId: id, notice: settleRequest(tx, overrun) }),
    });
    return objects.read(ctx, (view, userId) => {
      const overrun = objects.owned(view, 'envelopeOverrun', id, userId);
      return { overrun: overrunView(overrun), request: overrun.requestId ? requestView(objects.get(view, 'envelopeRequest', overrun.requestId)) : null, notice };
    });
  }

  /**
   * F_EXT_L_billOverruns — fait entrer dans leur enveloppe les dépassements accordés dont le jour de facturation est venu.
   * @param {{ userId: string }} ctx
   * @param {{ envelopeId?: string, requestKey?: string }} [input] `envelopeId` : cette enveloppe seulement
   */
  async function billOverruns(ctx, input = {}) {
    const { replayed, envelopeIds, billed } = await objects.command('billEnvelopeOverruns', ctx, input, (tx, userId) => {
      const view = viewOf(tx);
      const billedAt = time.today();
      const only = checks.optionalId('envelopeId', input.envelopeId);
      if (only) envelopes.ownedEnvelope(view, only, userId, { allowInactive: true });
      const toBill = ({ envelopeId }) => envelopes.rulesOf(objects.get(view, 'envelope', envelopeId)).overrunBillingMode !== billingMode.none;
      const approved = objects.list(view, 'envelopeOverrun', (o) => o.userId === userId && !o.shared && isOverrunApproved(o) && (!only || o.envelopeId === only)).filter(toBill);
      const due = approved.filter((o) => !o.billingDate || o.billingDate <= billedAt);
      if (!due.length) {
        const [nextBillingDate = null] = approved.map((o) => o.billingDate).sort();
        fail('FORBIDDEN_BY_RULE', nextBillingDate ? 'overrun.billableOn' : 'overrun.nothingToBill', { nextBillingDate }, nextBillingDate ? { date: format.date(nextBillingDate) } : {});
      }
      // La base dit le nouveau montant de chaque enveloppe, avant que rien ne soit écrit.
      const amounts = new Map(due.map((o) => [o.envelopeId, envelopes.rowOf(view, o.envelopeId).allocationAfterBillingCents]));
      for (const [envelopeId, amountCents] of amounts) envelopes.tell(tx, objects.update(tx, objects.get(view, 'envelope', envelopeId), { amountCents }), 'syncEnvelope');
      for (const overrun of due) objects.update(tx, overrun, { status: overrunStatus.billed, billedAt });
      return { billed: due.map((o) => o.id), envelopeIds: [...amounts.keys()] };
    }, { creation: Boolean(input.requestKey) });
    return { ...(replayed === undefined ? {} : { replayed }), envelopeIds, billedIds: billed };
  }

  return {
    isOverrunPending, isOverrunApproved, isOverrunBilled: isOverrun('billed'), isOverrunEngaged: isOverrun('engaged'),
    isOpenRequest, isRequestPending, isRequestAwaitingFunder,
    overrunsOf, requestsOf, overrunView, requestView, settlementOf,
    approvalPatch, buildOverrun, updateOverrun, buildRequest, updateRequest,
    createRequest, decideRequest, createOverrun, decideOverrun, billOverruns,
    guards: {
      F_EXT_G_onePendingOverrun(tx, { envelopeId }) {
        const view = viewOf(tx);
        const pendingOverrun = overrunsOf(view, envelopeId).find(isOverrunPending);
        if (!pendingOverrun || envelopes.rulesOf(objects.get(view, 'envelope', envelopeId)).allowMultiplePendingOverruns) return;
        fail('UNIQUENESS_VIOLATION', 'overrun.alreadyPending', { envelopeId, pendingOverrun: overrunView(pendingOverrun) }, { amount: format.money(pendingOverrun.amountCents) });
      },
    },
  };
}
