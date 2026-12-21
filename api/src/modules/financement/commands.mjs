// Commandes transactionnelles et constructeurs du middleware transverse Financement (zone FN_, niveau 2).
// - Aucun calcul métier en JavaScript : chaque chiffre et chaque garde vient de PostgreSQL (`PROC_FN_*`).
// - Aucune référence statique à un domaine consommateur : les effets côté cible passent par `financementTargets`
//   et la période de facturation par `financementPeriod`.
// - Toutes les écritures passent par Object Management (`om.create`, `om.update`, `om.completeReference`).
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { expectedRevisionOf, text } from '../../moteur/m_validation.mjs';
import { isEnvelopeAbandoned, isEnvelopeClosed } from './api.mjs';
import { targetAdapterOf } from './targets.mjs';
import { abandonPlanOf, abandonPreviewOf, envelopeDetail } from './views.mjs';
import { createBuilders } from './builders.mjs';
import { createDecisions } from './decisions.mjs';
import { createReturns } from './returns.mjs';

export function createFinancementCommands(socle) {
  const { om } = socle;
  const support = createBuilders(socle);
  const { ownedEnvelope, builders } = support;
  const { buildEnvelope, applyEnvelopeUpdate, applyCloseEnvelope } = builders;

  async function createEnvelope(ctx, input = {}) {
    const r = await om.command(
      'createEnvelope',
      ctx,
      input,
      (tx) => ({ envelopeId: buildEnvelope(tx, input).id }),
      { creation: true },
    );
    const state = socle.stateOf(ctx);
    return { replayed: r.replayed, ...envelopeDetail(socle, state, om, om.owned(state, 'envelope', r.envelopeId, ctx.userId)) };
  }

  async function updateEnvelope(ctx, id, input = {}) {
    const r = await om.command('updateEnvelope', ctx, input, (tx) => {
      const env = ownedEnvelope(tx.draft, tx.userId, id);
      om.checkRevision(env, expectedRevisionOf(input));
      const { changed } = applyEnvelopeUpdate(tx, env, input);
      if (!changed) {
        tx.unchanged = true;
        return {};
      }
      return { envelopeId: id };
    });
    const state = socle.stateOf(ctx);
    return { written: r.written, ...envelopeDetail(socle, state, om, om.owned(state, 'envelope', id, ctx.userId)) };
  }

  /** @param {{reason?: string, expectedRevision?: number}} [input] */
  async function abandonEnvelope(ctx, id, input = {}) {
    let preview = null;
    await om.command('abandonEnvelope', ctx, input, (tx) => {
      const env = ownedEnvelope(tx.draft, tx.userId, id, { allowInactive: true });
      om.checkRevision(env, expectedRevisionOf(input));
      if (isEnvelopeAbandoned(env)) fail('FORBIDDEN_BY_RULE', 'Cette enveloppe est déjà abandonnée.', { envelopeId: id });
      if (isEnvelopeClosed(env)) fail('FORBIDDEN_BY_RULE', 'Une enveloppe clôturée ne peut pas être abandonnée.', { envelopeId: id });
      const now = today();
      const plan = abandonPlanOf(tx.draft, om, env);
      const reason = text('reason', input.reason, { max: 1000 }) || null;

      for (const reqId of plan.requestIds) {
        om.update(tx, om.get(tx.draft, 'envelopeRequest', reqId), { status: 'cancelled', decidedAt: now });
      }
      for (const ovrId of plan.pendingOverrunIds) {
        om.update(tx, om.get(tx.draft, 'envelopeOverrun', ovrId), { status: 'refused', decidedAt: now });
      }
      for (const ovrId of plan.cancelledOverrunIds) {
        om.update(tx, om.get(tx.draft, 'envelopeOverrun', ovrId), { status: 'cancelled', cancelledAt: now });
      }
      if (plan.trimmedOverrun) {
        om.update(tx, om.get(tx.draft, 'envelopeOverrun', plan.trimmedOverrun.id), { amountCents: plan.trimmedOverrun.amountCents });
      }
      for (const retId of plan.removableReturnIds) {
        om.update(tx, om.get(tx.draft, 'envelopeReturn', retId), { cancelledAt: now });
      }

      preview = abandonPreviewOf(plan);
      const updated = om.update(tx, om.get(tx.draft, 'envelope', id), {
        ...(plan.regime ? { amountCents: plan.allocationAfterCents } : {}),
        status: 'abandoned',
        abandonedAt: now,
        abandonReason: reason,
        abandonment: preview,
      });
      const adapter = targetAdapterOf(socle, updated.targetType);
      adapter?.syncEnvelope?.(tx, updated, socle);
      adapter?.onEnvelopeAbandoned?.(tx, updated, preview, socle);
      return { envelopeId: id };
    });
    const state = socle.stateOf(ctx);
    return {
      envelopeId: id,
      abandonment: preview,
      ...envelopeDetail(socle, state, om, om.owned(state, 'envelope', id, ctx.userId)),
    };
  }

  async function resumeEnvelope(ctx, id, input = {}) {
    await om.M_EXT_L_muter('resumeEnvelope', ctx, input, {
      kind: 'envelope',
      mode: 'update',
      id,
      expectedRevision: true,
      avant: (_tx, _donnees, env) => {
        if (!isEnvelopeAbandoned(env)) fail('FORBIDDEN_BY_RULE', 'Cette enveloppe n’est pas abandonnée.', { envelopeId: id });
      },
      fields: {
        status: 'active',
        abandonedAt: null,
        abandonReason: null,
        abandonment: null,
      },
      apres: (tx, updated) => {
        const adapter = targetAdapterOf(socle, updated.targetType);
        adapter?.syncEnvelope?.(tx, updated, socle);
        return { envelopeId: id };
      },
    });
    const state = socle.stateOf(ctx);
    return envelopeDetail(socle, state, om, om.owned(state, 'envelope', id, ctx.userId));
  }

  async function closeEnvelope(ctx, id, input = {}) {
    await om.command('closeEnvelope', ctx, input, (tx) => {
      const env = ownedEnvelope(tx.draft, tx.userId, id, { allowInactive: true });
      om.checkRevision(env, expectedRevisionOf(input));
      applyCloseEnvelope(tx, env);
      return { envelopeId: id };
    });
    const state = socle.stateOf(ctx);
    return envelopeDetail(socle, state, om, om.owned(state, 'envelope', id, ctx.userId));
  }

  return {
    ...builders,
    createEnvelope, updateEnvelope, abandonEnvelope, resumeEnvelope, closeEnvelope,
    ...createDecisions(socle, support),
    ...createReturns(socle, support),
  };
}
