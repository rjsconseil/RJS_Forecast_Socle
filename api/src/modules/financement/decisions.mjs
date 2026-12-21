// Demandes de financement, arbitrage des dépassements et facturation à échéance.
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { centsTexte, date as formatDate } from '../../moteur/m_reglages/m_format_chiffres.mjs';
import { booleen, expectedRevisionOf, money, oneOf, text } from '../../moteur/m_validation.mjs';
import {
  OVERRUN_REASONS,
  inEnvelopeRegime,
  isOpenRequest,
  isOverrunApproved,
  isOverrunPending,
  isRequestAwaitingLife,
  isRequestPending,
} from './api.mjs';
import { ventilationOf } from './lectures.mjs';
import { targetAdapterOf } from './targets.mjs';
import { envelopeFigures, overrunView, requestView, requestsOfEnvelope } from './views.mjs';
import { optionalIdentifier, requiredIdentifier } from './builders.mjs';

export function createDecisions(socle, { ownedEnvelope, approvalPatch, builders: { buildOverrun } }) {
  const { om } = socle;

  /** @param {{requesterType?: string, requesterId?: string, amount?: number|string, reason?: string, note?: string}} [input] */
  async function createRequest(ctx, envelopeId, input = {}) {
    const r = await om.command(
      'createEnvelopeRequest',
      ctx,
      input,
      (tx) => {
        const env = ownedEnvelope(tx.draft, tx.userId, envelopeId);
        const requesterType = requiredIdentifier('requesterType', input.requesterType);
        const requesterId = requiredIdentifier('requesterId', input.requesterId);
        const hasOpen = requestsOfEnvelope(tx.draft, om, env.id).some(
          (x) => x.requesterType === requesterType && x.requesterId === requesterId && isOpenRequest(x),
        );
        if (hasOpen) {
          fail('UNIQUENESS_VIOLATION', 'Ce sous-élément a déjà une demande en attente sur cette enveloppe.', {
            envelopeId: env.id,
            requesterType,
            requesterId,
          });
        }
        const amountCents = money('amount', input.amount, { positive: true });
        const req = om.create(tx, 'envelopeRequest', {
          envelopeId: env.id,
          overrunId: null,
          requesterType,
          requesterId,
          amountCents,
          status: 'pending',
          reason: text('reason', input.reason, { max: 200 }) || null,
          note: text('note', input.note, { max: 1000 }) || null,
          requestedAt: today(),
          decidedAt: null,
        });
        return { requestId: req.id, envelopeId: env.id };
      },
      { creation: true },
    );
    const state = socle.stateOf(ctx);
    return { ...r, request: requestView(om.owned(state, 'envelopeRequest', r.requestId, ctx.userId)) };
  }

  /** @param {{decision?: string, expectedEnvelopeRevision?: number, expectedRevision?: number}} [input] */
  async function decideRequest(ctx, id, input = {}) {
    let createdOverrunId = null;
    await om.command('decideEnvelopeRequest', ctx, input, (tx) => {
      const req = om.owned(tx.draft, 'envelopeRequest', id, tx.userId);
      om.checkRevision(req, expectedRevisionOf(input));
      const env = ownedEnvelope(tx.draft, tx.userId, req.envelopeId);
      if (!isOpenRequest(req)) fail('FORBIDDEN_BY_RULE', 'Cette demande est déjà traitée.', { requestId: id, status: req.status });
      const decision = oneOf('decision', input.decision, ['approve', 'refuse', 'cancel']);
      const now = today();

      if (decision !== 'approve') {
        const linkedOverrun = req.overrunId ? om.get(tx.draft, 'envelopeOverrun', req.overrunId) : null;
        if (isOverrunPending(linkedOverrun)) {
          om.update(tx, linkedOverrun, { status: 'refused', decidedAt: now });
        }
        om.update(tx, req, { status: decision === 'cancel' ? 'cancelled' : 'refused', decidedAt: now });
        return { requestId: id };
      }

      if (!isRequestPending(req)) {
        fail('FORBIDDEN_BY_RULE', 'Le dépassement lié doit d’abord recevoir une décision.', { requestId: id, overrunId: req.overrunId });
      }
      if ('expectedEnvelopeRevision' in input) {
        om.checkRevision(env, expectedRevisionOf({ expectedRevision: input.expectedEnvelopeRevision }));
      }
      if (!inEnvelopeRegime(env)) {
        fail('FORBIDDEN_BY_RULE', 'Attribuez d’abord un montant à cette enveloppe avant d’accorder une demande.', { envelopeId: env.id });
      }
      const vent = ventilationOf(tx.draft, env.id, req.requesterId);
      const over = vent?.requestOverCeilingCents ?? 0;
      if (over <= 0) {
        const approved = om.update(tx, req, { status: 'approved', decidedAt: now });
        const adapter = targetAdapterOf(socle, env.targetType);
        adapter?.onRequestApproved?.(tx, env, approved, socle);
      } else {
        const overrun = buildOverrun(tx, env, {
          requestId: req.id,
          requesterType: req.requesterType,
          requesterId: req.requesterId,
          reason: 'ventilation',
          amountCents: over,
          note: req.note,
          approve: false,
        });
        createdOverrunId = overrun.id;
        om.update(tx, req, { status: 'awaiting-life', overrunId: overrun.id });
      }
      return { requestId: id, overrunId: createdOverrunId };
    });
    const state = socle.stateOf(ctx);
    const request = om.owned(state, 'envelopeRequest', id, ctx.userId);
    const overrun = request.overrunId ? overrunView(om.get(state, 'envelopeOverrun', request.overrunId)) : null;
    return { request: requestView(request), overrun };
  }

  /** @param {{requesterType?: string, requesterId?: string, amount?: number|string, reason?: string, note?: string, approve?: boolean}} [input] */
  async function createOverrun(ctx, envelopeId, input = {}) {
    const r = await om.command(
      'createEnvelopeOverrun',
      ctx,
      input,
      (tx) => {
        const env = ownedEnvelope(tx.draft, tx.userId, envelopeId);
        if (!inEnvelopeRegime(env)) {
          fail('FORBIDDEN_BY_RULE', 'Cette enveloppe n’a pas encore de montant attribué : attribuez-le d’abord, un dépassement se demande ensuite.', {
            envelopeId: env.id,
          });
        }
        const overrun = buildOverrun(tx, env, {
          requesterType: optionalIdentifier('requesterType', input.requesterType),
          requesterId: optionalIdentifier('requesterId', input.requesterId),
          reason: oneOf('reason', input.reason, OVERRUN_REASONS),
          amountCents: money('amount', input.amount, { positive: true }),
          note: text('note', input.note, { max: 1000 }) || null,
          approve: booleen('approve', input.approve, { fallback: false }),
        });
        return { overrunId: overrun.id, envelopeId: env.id };
      },
      { creation: true },
    );
    const state = socle.stateOf(ctx);
    return { ...r, overrun: overrunView(om.owned(state, 'envelopeOverrun', r.overrunId, ctx.userId)) };
  }

  /** @param {{decision?: string, expectedRevision?: number}} [input] */
  async function decideOverrun(ctx, id, input = {}) {
    let notice = null;
    await om.command('decideEnvelopeOverrun', ctx, input, (tx) => {
      const ovr = om.owned(tx.draft, 'envelopeOverrun', id, tx.userId);
      om.checkRevision(ovr, expectedRevisionOf(input));
      if (!isOverrunPending(ovr)) {
        fail('FORBIDDEN_BY_RULE', 'Cette demande de dépassement a déjà reçu une décision.', { overrunId: id, status: ovr.status });
      }
      const env = ownedEnvelope(tx.draft, tx.userId, ovr.envelopeId);
      const decision = oneOf('decision', input.decision, ['approve', 'refuse', 'cancel']);
      const now = today();
      if (decision === 'approve') {
        om.update(tx, ovr, approvalPatch(tx.draft, tx.userId));
      } else if (decision === 'cancel') {
        om.update(tx, ovr, { status: 'cancelled', decidedAt: now, cancelledAt: now });
      } else {
        om.update(tx, ovr, { status: 'refused', decidedAt: now });
      }

      const linkedReq = ovr.requestId ? om.get(tx.draft, 'envelopeRequest', ovr.requestId) : null;
      if (isRequestAwaitingLife(linkedReq)) {
        if (decision !== 'approve') {
          om.update(tx, linkedReq, { status: decision === 'cancel' ? 'cancelled' : 'refused', decidedAt: now });
        } else {
          const vent = ventilationOf(tx.draft, env.id, linkedReq.requesterId);
          const over = vent?.requestTopUpOverCeilingCents ?? 0;
          if (over <= 0) {
            const approved = om.update(tx, linkedReq, { status: 'approved', decidedAt: now });
            const adapter = targetAdapterOf(socle, env.targetType);
            adapter?.onRequestApproved?.(tx, env, approved, socle);
          } else {
            const fig = envelopeFigures(tx.draft, om, env);
            om.update(tx, linkedReq, { status: 'pending', overrunId: null });
            notice = `Dépassement de ${centsTexte(ovr.amountCents)} autorisé : le plafond passe à ${centsTexte(fig.ceilingCents)}. Mais la ventilation a changé entre-temps : il manque encore ${centsTexte(over)} ; la demande est à réexaminer.`;
          }
        }
      }
      return { overrunId: id };
    });
    const state = socle.stateOf(ctx);
    const overrun = om.owned(state, 'envelopeOverrun', id, ctx.userId);
    const request = overrun.requestId ? requestView(om.get(state, 'envelopeRequest', overrun.requestId)) : null;
    return { overrun: overrunView(overrun), request, notice };
  }

  /** @param {{envelopeId?: string}} [input] */
  async function billOverruns(ctx, input = {}) {
    const touched = new Set();
    let billedIds = [];
    await om.command('billEnvelopeOverruns', ctx, input, (tx) => {
      const now = today();
      const targetEnvelopeId = optionalIdentifier('envelopeId', input.envelopeId);
      if (targetEnvelopeId) ownedEnvelope(tx.draft, tx.userId, targetEnvelopeId, { allowInactive: true });
      const approved = om.list(
        tx.draft,
        'envelopeOverrun',
        (o) => o.userId === tx.userId && isOverrunApproved(o) && (!targetEnvelopeId || o.envelopeId === targetEnvelopeId),
      );
      const billable = approved.filter((o) => !o.billingDate || o.billingDate <= now);
      if (!billable.length) {
        const next = approved.map((o) => o.billingDate).filter(Boolean).sort()[0] ?? null;
        fail(
          'FORBIDDEN_BY_RULE',
          next
            ? `Les dépassements autorisés seront facturables le ${formatDate(next)} : rien à facturer avant.`
            : 'Aucun dépassement autorisé à facturer.',
          { nextBillingDate: next },
        );
      }
      // Nouveau montant de chaque enveloppe (montant + dépassements facturables) : calculé par PostgreSQL.
      const nextAmounts = new Map(
        [...new Set(billable.map((o) => o.envelopeId))].map((envId) => [
          envId,
          envelopeFigures(tx.draft, om, om.get(tx.draft, 'envelope', envId)).guards.allocationAfterBillingCents,
        ]),
      );
      for (const [envId, amountCents] of nextAmounts) {
        const updated = om.update(tx, om.get(tx.draft, 'envelope', envId), { amountCents });
        const adapter = targetAdapterOf(socle, updated.targetType);
        adapter?.syncEnvelope?.(tx, updated, socle);
        touched.add(envId);
      }
      for (const o of billable) om.update(tx, o, { status: 'billed', billedAt: now });
      billedIds = billable.map((o) => o.id);
      return { billed: billedIds, envelopeIds: [...touched] };
    });
    return { envelopeIds: [...touched], billedIds };
  }

  return { createRequest, decideRequest, createOverrun, decideOverrun, billOverruns };
}
