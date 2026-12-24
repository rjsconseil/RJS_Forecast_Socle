// Demandes de financement, arbitrage des dépassements et facturation à échéance.
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { centsTexte, date as formatDate } from '../../moteur/m_reglages/m_format_chiffres.mjs';
import { booleen, expectedRevisionOf, money, oneOf, text } from '../../moteur/m_validation.mjs';
import {
  OVERRUN_REASONS,
  envelopeRulesOf,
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
    const r = await om.M_EXT_L_muter('createEnvelopeRequest', ctx, input, {
      kind: 'envelopeRequest',
      mode: 'create',
      fields: (tx) => {
        const env = ownedEnvelope(tx.draft, tx.userId, envelopeId);
        const requesterType = requiredIdentifier('requesterType', input.requesterType);
        const requesterId = requiredIdentifier('requesterId', input.requesterId);
        if (requestsOfEnvelope(tx.draft, om, env.id).some((x) => x.requesterType === requesterType && x.requesterId === requesterId && isOpenRequest(x))) {
          fail('UNIQUENESS_VIOLATION', 'Ce sous-élément a déjà une demande en attente sur cette enveloppe.', { envelopeId: env.id, requesterType, requesterId });
        }
        return {
          envelopeId: env.id,
          overrunId: null,
          requesterType,
          requesterId,
          amountCents: money('amount', input.amount, { positive: true }),
          status: 'pending',
          reason: text('reason', input.reason, { max: 200 }) || null,
          note: text('note', input.note, { max: 1000 }) || null,
          requestedAt: today(),
          decidedAt: null,
        };
      },
      apres: (_tx, req) => ({ requestId: req.id, envelopeId: req.envelopeId }),
    });
    const state = socle.stateOf(ctx);
    return { ...r, request: requestView(om.owned(state, 'envelopeRequest', r.requestId, ctx.userId)) };
  }

  /** @param {{decision?: string, expectedEnvelopeRevision?: number, expectedRevision?: number}} [input] */
  async function decideRequest(ctx, id, input = {}) {
    let env = null;
    let createdOverrunId = null;
    let approvedNow = false;
    await om.M_EXT_L_muter('decideEnvelopeRequest', ctx, input, {
      kind: 'envelopeRequest',
      id,
      expectedRevision: (inp) => expectedRevisionOf(
        inp.expectedRevision !== undefined ? inp : { expectedRevision: inp.expectedRevisions?.[id] },
      ),
      fields: (tx, req) => {
        env = ownedEnvelope(tx.draft, tx.userId, req.envelopeId);
        if (!isOpenRequest(req)) fail('FORBIDDEN_BY_RULE', 'Cette demande est déjà traitée.', { requestId: id, status: req.status });
        const decision = oneOf('decision', input.decision, ['approve', 'refuse', 'cancel']);
        const now = today();
        if (decision !== 'approve') {
          const linkedOverrun = req.overrunId ? om.get(tx.draft, 'envelopeOverrun', req.overrunId) : null;
          if (isOverrunPending(linkedOverrun)) om.update(tx, linkedOverrun, { status: 'refused', decidedAt: now });
          return { status: decision === 'cancel' ? 'cancelled' : 'refused', decidedAt: now };
        }
        if (!isRequestPending(req)) fail('FORBIDDEN_BY_RULE', 'Le dépassement lié doit d’abord recevoir une décision.', { requestId: id, overrunId: req.overrunId });
        const envRev = 'expectedEnvelopeRevision' in input ? input.expectedEnvelopeRevision : input.expectedRevisions?.[env.id];
        if (envRev !== undefined) om.checkRevision(env, expectedRevisionOf({ expectedRevision: envRev }));
        if (!inEnvelopeRegime(env)) fail('FORBIDDEN_BY_RULE', 'Attribuez d’abord un montant à cette enveloppe avant d’accorder une demande.', { envelopeId: env.id });
        const over = ventilationOf(tx.draft, env.id, req.requesterId)?.requestOverCeilingCents ?? 0;
        if (over <= 0) { approvedNow = true; return { status: 'approved', decidedAt: now }; }
        const overrun = buildOverrun(tx, env, { requestId: req.id, requesterType: req.requesterType, requesterId: req.requesterId, reason: 'ventilation', amountCents: over, note: req.note, approve: false });
        createdOverrunId = overrun.id;
        return { status: 'awaiting-life', overrunId: overrun.id };
      },
      apres: (tx, updated) => {
        if (approvedNow) targetAdapterOf(socle, env.targetType)?.onRequestApproved?.(tx, env, updated, socle);
        return { requestId: id, overrunId: createdOverrunId };
      },
    });
    const state = socle.stateOf(ctx);
    const request = om.owned(state, 'envelopeRequest', id, ctx.userId);
    return { request: requestView(request), overrun: request.overrunId ? overrunView(om.get(state, 'envelopeOverrun', request.overrunId)) : null };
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
    let env = null;
    let decision = null;
    const now = today();
    await om.M_EXT_L_muter('decideEnvelopeOverrun', ctx, input, {
      kind: 'envelopeOverrun',
      id,
      expectedRevision: true,
      fields: (tx, ovr) => {
        if (!isOverrunPending(ovr)) fail('FORBIDDEN_BY_RULE', 'Cette demande de dépassement a déjà reçu une décision.', { overrunId: id, status: ovr.status });
        env = ownedEnvelope(tx.draft, tx.userId, ovr.envelopeId);
        decision = oneOf('decision', input.decision, ['approve', 'refuse', 'cancel']);
        if (decision === 'approve') return approvalPatch(tx.draft, tx.userId, env);
        return decision === 'cancel' ? { status: 'cancelled', decidedAt: now, cancelledAt: now } : { status: 'refused', decidedAt: now };
      },
      apres: (tx, ovr) => {
        const linkedReq = ovr.requestId ? om.get(tx.draft, 'envelopeRequest', ovr.requestId) : null;
        if (isRequestAwaitingLife(linkedReq)) {
          if (decision !== 'approve') {
            om.update(tx, linkedReq, { status: decision === 'cancel' ? 'cancelled' : 'refused', decidedAt: now });
          } else {
            const over = ventilationOf(tx.draft, env.id, linkedReq.requesterId)?.requestTopUpOverCeilingCents ?? 0;
            if (over <= 0) {
              const approved = om.update(tx, linkedReq, { status: 'approved', decidedAt: now });
              targetAdapterOf(socle, env.targetType)?.onRequestApproved?.(tx, env, approved, socle);
            } else {
              const fig = envelopeFigures(tx.draft, om, env);
              om.update(tx, linkedReq, { status: 'pending', overrunId: null });
              notice = `Dépassement de ${centsTexte(ovr.amountCents)} autorisé : le plafond passe à ${centsTexte(fig.ceilingCents)}. Mais la ventilation a changé entre-temps : il manque encore ${centsTexte(over)} ; la demande est à réexaminer.`;
            }
          }
        }
        return { overrunId: id };
      },
    });
    const state = socle.stateOf(ctx);
    const overrun = om.owned(state, 'envelopeOverrun', id, ctx.userId);
    return { overrun: overrunView(overrun), request: overrun.requestId ? requestView(om.get(state, 'envelopeRequest', overrun.requestId)) : null, notice };
  }

  /** @param {{envelopeId?: string}} [input] */
  async function billOverruns(ctx, input = {}) {
    const touched = new Set();
    let billedIds = [];
    const r = await om.command(
      'billEnvelopeOverruns',
      ctx,
      input,
      (tx) => {
        const now = today();
        const targetEnvelopeId = optionalIdentifier('envelopeId', input.envelopeId);
        if (targetEnvelopeId) ownedEnvelope(tx.draft, tx.userId, targetEnvelopeId, { allowInactive: true });
        const approved = om.list(
          tx.draft,
          'envelopeOverrun',
          (o) => o.userId === tx.userId && !o.shared && isOverrunApproved(o) && (!targetEnvelopeId || o.envelopeId === targetEnvelopeId),
        ).filter((o) => envelopeRulesOf(om.get(tx.draft, 'envelope', o.envelopeId)).overrunBillingMode !== 'none');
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
      },
      { creation: Boolean(input?.requestKey) },
    );
    return { ...(r?.replayed !== undefined ? { replayed: r.replayed } : {}), envelopeIds: r?.envelopeIds ?? [...touched], billedIds: r?.billed ?? billedIds };
  }

  return { createRequest, decideRequest, createOverrun, decideOverrun, billOverruns };
}
