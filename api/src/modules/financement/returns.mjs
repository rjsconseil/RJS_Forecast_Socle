// Paramétrage des retours et rattachement de leur écriture au domaine cible.
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { date, expectedRevisionOf, money, oneOf, text } from '../../moteur/m_validation.mjs';
import { RETURN_CADENCES, isActiveReturn, isTriggeredReturn } from './api.mjs';
import { targetAdapterOf } from './targets.mjs';
import { returnView, returnsOfEnvelope } from './views.mjs';
import { requiredIdentifier } from './builders.mjs';

export function createReturns(socle, { ownedEnvelope, builders: { markReturnTriggered } }) {
  const { om } = socle;

  /** @param {{sourceType?: string, sourceId?: string, amount?: number|string|null, label?: string, cadence?: string, expectedRevision?: number}} [input] */
  async function setReturn(ctx, envelopeId, input = {}) {
    let returnId = null;
    const r = await om.command('setEnvelopeReturn', ctx, input, (tx) => {
      const env = ownedEnvelope(tx.draft, tx.userId, envelopeId);
      om.checkRevision(env, expectedRevisionOf(input));
      const sourceType = requiredIdentifier('sourceType', input.sourceType);
      const sourceId = requiredIdentifier('sourceId', input.sourceId);
      const existing = returnsOfEnvelope(tx.draft, om, env.id).find(
        (x) => x.sourceType === sourceType && x.sourceId === sourceId,
      ) ?? null;
      const cents = money('amount', input.amount, {
        nullable: true,
        positive: input.amount !== null && input.amount !== undefined && input.amount !== '',
      });
      if (isTriggeredReturn(existing)) {
        fail(
          'FORBIDDEN_BY_RULE',
          'Ce retour est déjà déclenché : sa trace reste conservée pour éviter de créer un doublon.',
          { field: 'amount', returnId: existing.id, createdEntryId: existing.createdEntryId },
        );
      }
      if (cents === null) {
        if (!existing || !isActiveReturn(existing)) {
          tx.unchanged = true;
          return {};
        }
        om.update(tx, existing, { cancelledAt: today() });
        returnId = existing.id;
        return { envelopeId: env.id, returnId };
      }
      const label = text('label', input.label, { max: 200 }) || `Retour · ${sourceId}`;
      const cadence = oneOf('cadence', input.cadence, RETURN_CADENCES, 'once');
      if (existing) {
        om.update(tx, existing, { label, amountCents: cents, cadence, cancelledAt: null });
        returnId = existing.id;
      } else {
        const created = om.create(tx, 'envelopeReturn', {
          envelopeId: env.id,
          sourceType,
          sourceId,
          label,
          amountCents: cents,
          cadence,
          createdEntryType: null,
          createdEntryId: null,
          triggeredAt: null,
          cancelledAt: null,
        });
        returnId = created.id;
      }
      return { envelopeId: env.id, returnId };
    });
    const state = socle.stateOf(ctx);
    return {
      written: r.written,
      envelopeId,
      returnItem: returnId ? returnView(om.owned(state, 'envelopeReturn', returnId, ctx.userId)) : null,
    };
  }

  /** @param {{createdEntryType?: string, createdEntryId?: string, triggeredAt?: string, expectedRevision?: number}} [input] */
  async function triggerReturn(ctx, id, input = {}) {
    let effects = [];
    await om.command('triggerEnvelopeReturn', ctx, input, (tx) => {
      const ret = om.owned(tx.draft, 'envelopeReturn', id, tx.userId);
      om.checkRevision(ret, expectedRevisionOf(input));
      const env = ownedEnvelope(tx.draft, tx.userId, ret.envelopeId);
      if (isTriggeredReturn(ret)) {
        fail('FORBIDDEN_BY_RULE', 'Ce retour a déjà été déclenché.', { returnId: id, createdEntryId: ret.createdEntryId });
      }
      if (!isActiveReturn(ret)) {
        fail('FORBIDDEN_BY_RULE', 'Ce retour est annulé et ne peut pas être déclenché.', { returnId: id });
      }
      const adapter = targetAdapterOf(socle, env.targetType);
      let entry = null;
      if (adapter?.onReturnTriggered) {
        const res = adapter.onReturnTriggered(tx, env, ret, socle);
        if (res?.createdEntryType && res?.createdEntryId) entry = res;
        if (Array.isArray(res?.effects)) effects = res.effects;
      }
      const createdEntryType = entry?.createdEntryType ?? requiredIdentifier('createdEntryType', input.createdEntryType);
      const createdEntryId = entry?.createdEntryId ?? requiredIdentifier('createdEntryId', input.createdEntryId);
      markReturnTriggered(tx, ret, {
        createdEntryType,
        createdEntryId,
        triggeredAt: date('triggeredAt', input.triggeredAt) ?? today(),
      });
      return { returnId: id, envelopeId: env.id, createdEntryType, createdEntryId };
    });
    const state = socle.stateOf(ctx);
    return {
      returnItem: returnView(om.owned(state, 'envelopeReturn', id, ctx.userId)),
      effects,
    };
  }

  return { setReturn, triggerReturn };
}
