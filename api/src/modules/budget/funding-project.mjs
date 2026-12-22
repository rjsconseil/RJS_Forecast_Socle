// Commandes de niveau projet du financement — middleware Budget (niveau 2) : dépassements demandés au budget de
// vie (demande, décision, facturation) et abandon ou reprise d'un projet.
// Source de vérité unique `FN_*` (`FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `FN_envelope_returns`).
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { expectedRevisionOf, money, oneOf, text } from '../../moteur/m_validation.mjs';
import { isActiveReturn, isOverrunApproved, isOverrunPending, isRequestAwaitingLife } from '../financement/api.mjs';
import { taskAllocatedShareCentsOf } from '../core/api.mjs';
import { PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
import { occurrenceDates } from './recurrence.mjs';
import {
  budgetOfEnvelope,
  envelopeIdOf,
  fmt,
  frDate,
  fundingFigures,
  inRegime,
  isAbandoned,
  OVERRUN_REASONS,
  overrunView,
} from './funding-rules.mjs';
import { abandonPlan, abandonPreview, taskFunding } from './funding.mjs';
import { ensureEnvelopeOfBudget, syncTaskShareAndGauge } from './funding-fn-bridge.mjs';

/** @param helpers gardes et écritures partagées avec `createFunding` */
export function createProjectCommands(socle, { lifeBudgetOf, standardOf, taskOf, approval, grantRequest, newOverrun, noPendingOverrun }) {
  const { om } = socle;

  /**
   * Demande d'autorisation de dépassement adressée au budget de vie (une demande en attente par projet).
   * `approve: true` la demande et l'autorise d'une même écriture.
   */
  async function requestOverrun(ctx, budgetId, input = {}) {
    const r = await om.command(
      'requestProjectOverrun',
      ctx,
      input,
      (tx) => {
        const b = standardOf(tx.draft, tx.userId, budgetId);
        if (!inRegime(b, tx.draft)) fail('FORBIDDEN_BY_RULE', 'Ce projet n’a pas encore d’enveloppe : attribuez-la d’abord, un dépassement se demande ensuite.', { field: 'budgetId' });
        noPendingOverrun(tx.draft, b);
        const taskId = input.taskId ? taskOf(tx.draft, tx.userId, b, input.taskId).id : null;
        const x = newOverrun(tx, b, {
          taskId,
          reason: oneOf('reason', input.reason, Object.keys(OVERRUN_REASONS)),
          amountCents: money('amount', input.amount, { positive: true }),
          note: text('note', input.note, { max: 1000 }) || null,
          approve: input.approve === true,
        });
        return { overrunId: x.id, budgetId: b.id };
      },
      { creation: true },
    );
    const state = socle.stateOf(ctx);
    return { ...r, overrun: overrunView(state, om.owned(state, 'envelopeOverrun', r.overrunId, ctx.userId)) };
  }

  /**
   * Décision du budget de vie. Autoriser : le projet passe en déficit (rouge), son plafond augmente du montant
   * autorisé et la charge de dépassement sera facturée au budget de vie à la fin de la période en cours du cycle.
   */
  async function decideOverrun(ctx, id, input = {}) {
    let notice = null;
    await om.command('decideProjectOverrun', ctx, input, (tx) => {
      const x = om.owned(tx.draft, 'envelopeOverrun', id, tx.userId);
      om.checkRevision(x, expectedRevisionOf(input));
      if (!isOverrunPending(x)) fail('FORBIDDEN_BY_RULE', 'Cette demande a déjà reçu une décision.', { status: x.status });
      const decision = oneOf('decision', input.decision, ['approve', 'refuse']);
      const now = today();
      const ovrPatch = decision === 'refuse' ? { status: 'refused', decidedAt: now } : approval(tx.draft, tx.userId);
      socle.modules.financement.updateOverrun(tx, x.id, ovrPatch);
      const request = x.requestId ? om.get(tx.draft, 'envelopeRequest', x.requestId) : null;
      if (isRequestAwaitingLife(request)) {
        const bRef = budgetOfEnvelope(tx.draft, x.envelopeId);
        const b = standardOf(tx.draft, tx.userId, bRef?.id);
        const taskId = request.requesterId;
        taskOf(tx.draft, tx.userId, b, taskId);
        if (decision === 'refuse') {
          socle.modules.financement.updateRequest(tx, request.id, { status: 'refused', decidedAt: now });
        } else {
          // Chiffres relus par la base (fnEnveloppes / fnVentilations) avec le dépassement autorisé : la demande tient-elle sous le nouveau plafond ?
          const fig = fundingFigures(tx.draft, b);
          const over = taskFunding(tx.draft, fig, taskId).requestTopUpOverCeilingCents;
          if (over <= 0) grantRequest(tx, b, request);
          else {
            socle.modules.financement.updateRequest(tx, request.id, { status: 'pending', overrunId: null });
            const title = om.get(tx.draft, 'task', taskId)?.title ?? 'la tâche';
            notice = `Dépassement de ${fmt(x.amountCents)} autorisé : l’enveloppe passe à ${fmt(fig.ceilingCents)}. Mais les parts ont changé depuis la demande : accorder ${fmt(request.amountCents)} à « ${title} » demanderait encore ${fmt(over)}. La demande revient au projet pour être réexaminée.`;
          }
        }
      }
      return { overrunId: id };
    });
    const state = socle.stateOf(ctx);
    const x = om.owned(state, 'envelopeOverrun', id, ctx.userId);
    return { overrun: overrunView(state, x), notice };
  }

  /**
   * Fin de cycle : les dépassements autorisés dont la date de facturation est atteinte sont consolidés dans l'enveloppe
   * `FN_envelopes` de chaque projet concerné ; son déficit est soldé et ses contrôles de fin de cycle sont rendus.
   */
  async function billOverruns(ctx, input = {}) {
    const touched = new Set();
    const r = await om.command(
      'billProjectOverruns',
      ctx,
      input,
      (tx) => {
        if (!lifeBudgetOf(tx.draft, tx.userId)) fail('NOT_FOUND', 'Budget « Projet de vie » à préparer.');
        const now = today();
        const targetEnvId = input.budgetId ? envelopeIdOf(tx.draft, om.owned(tx.draft, 'budget', input.budgetId, tx.userId)) : null;
        const due = om
          .list(tx.draft, 'envelopeOverrun', (x) => x.userId === tx.userId && isOverrunApproved(x) && (!targetEnvId || x.envelopeId === targetEnvId))
          .filter((x) => Boolean(budgetOfEnvelope(tx.draft, x.envelopeId)));
        const billable = due.filter((x) => !x.billingDate || x.billingDate <= now);
        if (!billable.length) {
          const next = due.map((x) => x.billingDate).filter(Boolean).sort()[0];
          fail('FORBIDDEN_BY_RULE', next ? `Les dépassements autorisés seront facturables à la fin du cycle, le ${frDate(next)} : rien à facturer avant.` : 'Aucun dépassement autorisé à facturer.', { nextBillingDate: next ?? null });
        }
        // Enveloppe de chaque projet augmentée de ses dépassements facturables : calculée par PostgreSQL (fnEnveloppes).
        const byBudget = new Map();
        for (const x of billable) {
          const b = budgetOfEnvelope(tx.draft, x.envelopeId);
          if (b && !byBudget.has(b.id)) {
            byBudget.set(b.id, { b, envId: x.envelopeId, amountCents: fundingFigures(tx.draft, b).guards.allocationAfterBillingCents });
          }
        }
        for (const { b, envId, amountCents } of byBudget.values()) {
          socle.modules.financement.patchEnvelope(tx, envId, { amountCents });
          om.update(tx, b, {});
          touched.add(b.id);
        }
        for (const x of billable) socle.modules.financement.updateOverrun(tx, x.id, { status: 'billed', billedAt: now });
        return { billed: billable.map((x) => x.id), budgetIds: [...touched] };
      },
      { creation: Boolean(input?.requestKey) },
    );
    return { ...(r?.replayed !== undefined ? { replayed: r.replayed } : {}), budgetIds: r?.budgetIds ?? [...touched], billedIds: r?.billed ?? [] };
  }

  /** Abandon d'un projet de la vie (voir `abandonPlan`) : une seule écriture atomique via M_EXT_L_muter. */
  async function abandonProject(ctx, budgetId, input = {}) {
    let preview = null;
    await om.M_EXT_L_muter('abandonProject', ctx, input, {
      kind: 'budget',
      target: (tx) => standardOf(tx.draft, tx.userId, budgetId, { allowAbandoned: true }),
      expectedRevision: true,
      fields: (tx, b) => {
        if (isAbandoned(b, tx.draft)) fail('FORBIDDEN_BY_RULE', `Le projet « ${b.name} » est déjà abandonné.`, { budgetId });
        const now = today();
        const plan = abandonPlan(tx.draft, b, now);
        const reason = text('reason', input.reason, { max: 1000 }) || null;
        const why = `Projet « ${b.name} » abandonné`;
        const env = ensureEnvelopeOfBudget(tx, socle, b);

        for (const reqId of plan.requestIds) socle.modules.financement.updateRequest(tx, reqId, { status: 'cancelled', decidedAt: now });
        for (const ovrId of plan.pendingOverrunIds) socle.modules.financement.updateOverrun(tx, ovrId, { status: 'refused', decidedAt: now });
        for (const ovrId of plan.cancelledOverrunIds) socle.modules.financement.updateOverrun(tx, ovrId, { status: 'cancelled', cancelledAt: now });
        if (plan.trimmedOverrun) socle.modules.financement.updateOverrun(tx, plan.trimmedOverrun.id, { amountCents: plan.trimmedOverrun.amountCents });
        for (const ret of om.by(tx.draft, 'envelopeReturn', 'envelopeId', env.id).filter((x) => isActiveReturn(x) && !x.createdEntryId)) {
          socle.modules.financement.cancelReturn(tx, ret.id, now);
        }

        for (const opId of plan.plannedIds) om.update(tx, om.get(tx.draft, 'operation', opId), { status: 'cancelled', cancelledFrom: 'planned', cancelReason: why });
        for (const recId of plan.recurrenceIds) {
          const r = om.get(tx.draft, 'recurrence', recId);
          const ops = om.list(tx.draft, 'operation', (o) => o.recurrenceId === recId);
          const settled = ops.filter((o) => PREDICATS_ETATS.estMouvementRegle(o.status)).map((o) => o.occurrenceDate).sort();
          if (!settled.length) { om.update(tx, r, { cancelledAt: now, cancelReason: why }); continue; }
          const endDate = settled.at(-1);
          const known = new Set(ops.map((o) => o.occurrenceDate));
          for (const d of occurrenceDates(r, r.firstDate, endDate)) {
            if (known.has(d)) continue;
            om.create(tx, 'operation', {
              budgetId: r.budgetId, direction: r.direction, label: r.label, amountCents: r.amountCents, date: d, status: 'cancelled', cancelledFrom: 'planned', cancelReason: why,
              realizedAmountCents: null, realizedDate: null, recurrenceId: r.id, occurrenceDate: d, note: r.note ?? null, taskId: r.taskId ?? null,
              standardCostCenter: r.standardCostCenter, costCenterId: r.costCenterId, categoryId: r.categoryId ?? null,
            });
          }
          om.update(tx, r, { endDate });
        }

        preview = abandonPreview(plan);
        socle.modules.financement.patchEnvelope(tx, env.id, {
          ...(plan.regime ? { amountCents: plan.allocationAfterCents } : {}),
          status: 'abandoned',
          abandonedAt: now,
          abandonReason: reason,
          abandonment: preview,
        });
        for (const t of om.by(tx.draft, 'task', 'projectId', b.coreProjectId)) {
          const nextShare = Object.hasOwn(plan.sharesAfter, t.id) ? plan.sharesAfter[t.id] : null;
          if (taskAllocatedShareCentsOf(t) !== nextShare) syncTaskShareAndGauge(tx, socle, b, t.id, nextShare);
        }
        return {};
      },
      apres: () => ({ budgetId }),
    });
    return { budgetId, abandonment: preview };
  }

  /** Reprise d'un projet abandonné via M_EXT_L_muter. */
  async function resumeProject(ctx, budgetId, input = {}) {
    await om.M_EXT_L_muter('resumeProject', ctx, input, {
      kind: 'budget',
      target: (tx) => standardOf(tx.draft, tx.userId, budgetId, { allowAbandoned: true }),
      expectedRevision: true,
      fields: (tx, b) => {
        if (!isAbandoned(b, tx.draft)) fail('FORBIDDEN_BY_RULE', `Le projet « ${b.name} » n’est pas abandonné.`, { budgetId });
        const env = ensureEnvelopeOfBudget(tx, socle, b);
        socle.modules.financement.patchEnvelope(tx, env.id, { status: 'active', abandonedAt: null, abandonReason: null, abandonment: null });
        return {};
      },
      apres: () => ({ budgetId }),
    });
    return { budgetId };
  }

  return { requestOverrun, decideOverrun, billOverruns, abandonProject, resumeProject };
}
