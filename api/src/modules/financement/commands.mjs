// Commandes transactionnelles et constructeurs du middleware transverse Financement (zone FN_, niveau 2).
// - Aucun calcul métier en JavaScript : chaque chiffre et chaque garde vient de PostgreSQL (`PROC_FN_*`).
// - Aucune référence statique à un domaine consommateur : les effets côté cible passent par `financementTargets`
//   et la période de facturation par `financementPeriod`.
// - Toutes les écritures passent par Object Management (`om.create`, `om.update`, `om.completeReference`).
import { fail } from '../../socle/errors.mjs';
import { today } from '../../socle/clock.mjs';
import { centsTexte, date as formatDate } from '../../socle/format-chiffres.mjs';
import { booleen, date, expectedRevisionOf, money, oneOf, text } from '../../socle/validation.mjs';
import {
  FUNDING_SOURCES,
  OVERRUN_REASONS,
  RETURN_CADENCES,
  TASK_COST_MODES,
  envelopeSourceOf,
  inEnvelopeRegime,
  isActiveReturn,
  isEnvelopeAbandoned,
  isEnvelopeClosed,
  isOpenRequest,
  isTriggeredReturn,
} from './api.mjs';
import { ventilationOf } from './lectures.mjs';
import { periodOf, targetAdapterOf, validateTargetType } from './targets.mjs';
import {
  abandonPlanOf,
  abandonPreviewOf,
  envelopeDetail,
  envelopeFigures,
  overrunView,
  overrunsOfEnvelope,
  requestView,
  requestsOfEnvelope,
  returnView,
  returnsOfEnvelope,
} from './views.mjs';

const OPTIONAL_ID_MAX = 120;

function optionalIdentifier(field, value) {
  if (value === undefined || value === null || value === '') return null;
  return text(field, value, { required: true, max: OPTIONAL_ID_MAX });
}

function requiredIdentifier(field, value) {
  return text(field, value, { required: true, max: OPTIONAL_ID_MAX });
}

function assertActiveEnvelope(envelope) {
  if (isEnvelopeAbandoned(envelope)) {
    fail('FORBIDDEN_BY_RULE', 'Cette enveloppe est abandonnée : reprenez-la avant de modifier son financement.', {
      envelopeId: envelope.id,
      reason: 'abandoned',
    });
  }
  if (isEnvelopeClosed(envelope)) {
    fail('FORBIDDEN_BY_RULE', 'Cette enveloppe est clôturée et ne reçoit plus d’écriture.', {
      envelopeId: envelope.id,
      reason: 'closed',
    });
  }
}

export function createFinancementCommands(socle) {
  const { om } = socle;

  function ownedEnvelope(state, userId, envelopeId, { allowInactive = false } = {}) {
    const env = om.owned(state, 'envelope', envelopeId, userId);
    if (!allowInactive) assertActiveEnvelope(env);
    return env;
  }

  function approvalPatch(state, userId) {
    const now = today();
    const period = periodOf(socle, state, userId, now);
    return {
      status: 'approved',
      decidedAt: now,
      billingDate: period?.end ?? null,
      periodKey: period?.key ?? null,
    };
  }

  function assertNoPendingOverrun(state, envelope) {
    const pending = overrunsOfEnvelope(state, om, envelope.id).find((o) => o.status === 'pending');
    if (!pending) return;
    fail(
      'UNIQUENESS_VIOLATION',
      `Une demande de dépassement de ${centsTexte(pending.amountCents)} attend déjà une décision sur cette enveloppe : décidez-la d’abord.`,
      { envelopeId: envelope.id, pendingOverrun: overrunView(pending) },
    );
  }

  // ---------- Builders synchrones (composables dans une transaction par les couches supérieures) ----------

  /**
   * Construit une enveloppe `FN_envelopes` dans la transaction en cours et notifie l'adaptateur de cible.
   * Si `amount` est fourni, il doit être strictement positif (une enveloppe sans montant reste hors régime).
   */
  function buildEnvelope(tx, input = {}) {
    const targetType = validateTargetType(input.targetType, 'targetType');
    const amountCents = input.amount === undefined
      ? null
      : money('amount', input.amount, { nullable: true });
    if (amountCents === 0) {
      fail(
        'FORBIDDEN_BY_RULE',
        'Une enveloppe de 0 € ne permettrait de régler aucune dépense : indiquez le montant prévu, ou laissez le montant vide pour l’attribuer plus tard.',
        { field: 'amount' },
      );
    }
    const allocationDate = amountCents === null
      ? null
      : (date('allocationDate', input.allocationDate) ?? today());
    const fundingSource = oneOf('fundingSource', input.fundingSource, FUNDING_SOURCES, 'cycle');
    const taskCostMode = oneOf('taskCostMode', input.taskCostMode, TASK_COST_MODES, 'time-left');
    const hourlyRateCents = input.hourlyRate === undefined
      ? null
      : money('hourlyRate', input.hourlyRate, {
        nullable: true,
        positive: input.hourlyRate !== null && input.hourlyRate !== '',
      });
    const envelope = om.create(tx, 'envelope', {
      targetType,
      funderType: optionalIdentifier('funderType', input.funderType),
      funderId: optionalIdentifier('funderId', input.funderId),
      fundingSource,
      amountCents,
      allocationDate,
      taskFundingRequired: booleen('taskFundingRequired', input.taskFundingRequired, { fallback: false }),
      taskCostMode,
      hourlyRateCents,
      essential: booleen('essential', input.essential, { fallback: false, message: 'Le choix « essentiel » est oui ou non.' }),
      status: 'active',
      abandonedAt: null,
      abandonReason: null,
      abandonment: null,
    });
    const adapter = targetAdapterOf(socle, envelope.targetType);
    adapter?.syncEnvelope?.(tx, envelope, socle);
    return envelope;
  }

  /**
   * Applique une mise à jour sur une enveloppe active (attribution/ajustement de montant, source, réglages).
   * Toutes les gardes de plafond et de source verrouillée sont relues depuis PostgreSQL (`PROC_FN_enveloppes`).
   * Renvoie `{ envelope, changed }`.
   */
  function applyEnvelopeUpdate(tx, envelope, input = {}) {
    assertActiveEnvelope(envelope);
    const fig = envelopeFigures(tx.draft, om, envelope);
    const patch = {};

    const nextSource = input.fundingSource === undefined
      ? envelopeSourceOf(envelope)
      : oneOf('fundingSource', input.fundingSource, FUNDING_SOURCES);
    if (nextSource !== envelopeSourceOf(envelope)) {
      if (fig.fundingSourceLocked) {
        fail(
          'FORBIDDEN_BY_RULE',
          'Cette enveloppe a déjà servi à des règlements : sa source de financement est verrouillée.',
          { field: 'fundingSource', envelopeId: envelope.id },
        );
      }
      patch.fundingSource = nextSource;
    }

    if ('funderType' in input) {
      const nextFunderType = optionalIdentifier('funderType', input.funderType);
      if (nextFunderType !== (envelope.funderType ?? null)) patch.funderType = nextFunderType;
    }
    if ('funderId' in input) {
      const nextFunderId = optionalIdentifier('funderId', input.funderId);
      if (nextFunderId !== (envelope.funderId ?? null)) patch.funderId = nextFunderId;
    }
    if ('taskFundingRequired' in input) {
      const nextReq = booleen('taskFundingRequired', input.taskFundingRequired);
      if (nextReq !== Boolean(envelope.taskFundingRequired)) patch.taskFundingRequired = nextReq;
    }
    if ('taskCostMode' in input) {
      const nextMode = oneOf('taskCostMode', input.taskCostMode, TASK_COST_MODES);
      if (nextMode !== envelope.taskCostMode) patch.taskCostMode = nextMode;
    }
    if ('hourlyRate' in input) {
      const nextRate = money('hourlyRate', input.hourlyRate, {
        nullable: true,
        positive: input.hourlyRate !== null && input.hourlyRate !== undefined && input.hourlyRate !== '',
      });
      if (nextRate !== (envelope.hourlyRateCents ?? null)) patch.hourlyRateCents = nextRate;
    }
    if ('essential' in input) {
      const nextEss = booleen('essential', input.essential, { message: 'Le choix « essentiel » est oui ou non.' });
      if (nextEss !== (envelope.essential === true)) patch.essential = nextEss;
    }

    const amountProvided = 'amount' in input;
    if (amountProvided) {
      const cents = money('amount', input.amount);
      if (fig.regime) {
        if (cents < fig.billedOverrunCents) {
          fail(
            'FORBIDDEN_BY_RULE',
            `L’enveloppe ne peut pas descendre sous les dépassements déjà facturés (${centsTexte(fig.billedOverrunCents)}).`,
            { field: 'amount', billedOverrunCents: fig.billedOverrunCents },
          );
        }
        if (cents !== envelope.amountCents) patch.amountCents = cents;
      } else {
        if (cents === 0) {
          fail(
            'FORBIDDEN_BY_RULE',
            'Une enveloppe de 0 € ne permettrait de régler aucune dépense : indiquez le montant prévu, ou laissez-la sans enveloppe tant qu’elle n’a rien à payer.',
            { field: 'amount' },
          );
        }
        patch.amountCents = cents;
        patch.allocationDate = date('allocationDate', input.allocationDate) ?? today();
      }
    }

    if (!Object.keys(patch).length) return { envelope, changed: false };

    const updated = om.update(tx, envelope, patch);
    if (amountProvided && fig.regime && 'amountCents' in patch) {
      const apres = envelopeFigures(tx.draft, om, om.get(tx.draft, 'envelope', envelope.id));
      if (apres.guards.sharesOverCeilingCents > 0) {
        fail(
          'FORBIDDEN_BY_RULE',
          `Les parts ventilées (${centsTexte(apres.sharesCents)}) dépassent ${centsTexte(apres.ceilingCents)} : réduisez d’abord des parts, ou gardez une enveloppe d’au moins ${centsTexte(apres.guards.minAllocationForSharesCents)}.`,
          { field: 'amount', sharesCents: apres.sharesCents, minAllocationCents: apres.guards.minAllocationForSharesCents },
        );
      }
      if (apres.guards.paidOverCeilingCents > 0) {
        fail(
          'FORBIDDEN_BY_RULE',
          `Les dépenses déjà réglées sur l’enveloppe (${centsTexte(apres.paidCents)}) dépassent ${centsTexte(apres.ceilingCents)} : gardez une enveloppe d’au moins ${centsTexte(apres.guards.minAllocationForPaidCents)}.`,
          { field: 'amount', paidCents: apres.paidCents, minAllocationCents: apres.guards.minAllocationForPaidCents },
        );
      }
    }

    const adapter = targetAdapterOf(socle, updated.targetType);
    adapter?.syncEnvelope?.(tx, updated, socle);
    return { envelope: updated, changed: true };
  }

  /**
   * Clôture une enveloppe dans la transaction (ex. suppression logique / fin de vie 1-à-1 de l'objet cible).
   * Refuse si un dépassement accordé reste non facturé ; annule demandes ouvertes, dépassement pending et retours non déclenchés.
   */
  function applyCloseEnvelope(tx, envelope) {
    if (isEnvelopeClosed(envelope)) {
      fail('FORBIDDEN_BY_RULE', 'Cette enveloppe est déjà clôturée.', { envelopeId: envelope.id });
    }
    const overruns = overrunsOfEnvelope(tx.draft, om, envelope.id);
    if (overruns.some((o) => o.status === 'approved')) {
      fail(
        'FORBIDDEN_BY_RULE',
        'Cette enveloppe garde au moins un dépassement autorisé non facturé : facturez-le ou abandonnez d’abord l’enveloppe.',
        { envelopeId: envelope.id },
      );
    }
    const now = today();
    for (const r of requestsOfEnvelope(tx.draft, om, envelope.id).filter(isOpenRequest)) {
      om.update(tx, r, { status: 'cancelled', decidedAt: now });
    }
    for (const o of overruns.filter((x) => x.status === 'pending')) {
      om.update(tx, o, { status: 'refused', decidedAt: now });
    }
    for (const ret of returnsOfEnvelope(tx.draft, om, envelope.id).filter((x) => isActiveReturn(x) && !isTriggeredReturn(x))) {
      om.update(tx, ret, { cancelledAt: now });
    }
    const updated = om.update(tx, om.get(tx.draft, 'envelope', envelope.id), { status: 'closed' });
    const adapter = targetAdapterOf(socle, updated.targetType);
    adapter?.onEnvelopeClosed?.(tx, updated, socle);
    return updated;
  }

  function buildOverrun(tx, envelope, { requestId = null, requesterType = null, requesterId = null, reason, amountCents, note = null, approve = false }) {
    assertNoPendingOverrun(tx.draft, envelope);
    return om.create(tx, 'envelopeOverrun', {
      envelopeId: envelope.id,
      requestId,
      requesterType,
      requesterId,
      periodKey: null,
      amountCents,
      status: 'pending',
      reason,
      note,
      requestedAt: today(),
      decidedAt: null,
      billingDate: null,
      billedAt: null,
      cancelledAt: null,
      ...(approve ? approvalPatch(tx.draft, tx.userId) : {}),
    });
  }

  function markReturnTriggered(tx, ret, { createdEntryType, createdEntryId, triggeredAt = today() }) {
    if (isTriggeredReturn(ret)) {
      fail('FORBIDDEN_BY_RULE', 'Ce retour a déjà été déclenché.', { returnId: ret.id, createdEntryId: ret.createdEntryId });
    }
    if (!isActiveReturn(ret)) {
      fail('FORBIDDEN_BY_RULE', 'Ce retour est annulé et ne peut pas être déclenché.', { returnId: ret.id });
    }
    return om.update(tx, ret, {
      createdEntryType: requiredIdentifier('createdEntryType', createdEntryType),
      createdEntryId: requiredIdentifier('createdEntryId', createdEntryId),
      triggeredAt: date('triggeredAt', triggeredAt, { required: true }),
    });
  }

  /**
   * Synchronisation d'enveloppe par un domaine consommateur dans sa propre transaction OM (P2 : seul `financement`
   * écrit `FN_envelopes`). N'incrémente pas la révision si rien ne change, et notifie l'adaptateur `syncEnvelope`.
   */
  function patchEnvelope(tx, envelopeId, patch, { notifyTarget = true, keepRevision = false } = {}) {
    const env = om.owned(tx.draft, 'envelope', envelopeId, tx.userId);
    const diff = {};
    for (const [k, v] of Object.entries(patch ?? {})) {
      if (v !== undefined && (env[k] ?? null) !== (v ?? null)) diff[k] = v;
    }
    if (!Object.keys(diff).length) return env;
    const updated = om.update(tx, env, diff, { keepRevision });
    if (notifyTarget) {
      const adapter = targetAdapterOf(socle, updated.targetType);
      adapter?.syncEnvelope?.(tx, updated, socle);
    }
    return updated;
  }

  function updateOverrun(tx, overrunId, patch) {
    const ovr = om.owned(tx.draft, 'envelopeOverrun', overrunId, tx.userId);
    return om.update(tx, ovr, patch);
  }

  function buildRequest(tx, envelope, { requesterType, requesterId, amountCents, reason = null, note = null, status = 'pending', requestedAt = today(), decidedAt = null, overrunId = null }) {
    return om.create(tx, 'envelopeRequest', {
      envelopeId: envelope.id,
      overrunId,
      requesterType: requiredIdentifier('requesterType', requesterType),
      requesterId: requiredIdentifier('requesterId', requesterId),
      amountCents,
      status,
      reason,
      note,
      requestedAt,
      decidedAt,
    });
  }

  function updateRequest(tx, requestId, patch) {
    const req = om.owned(tx.draft, 'envelopeRequest', requestId, tx.userId);
    return om.update(tx, req, patch);
  }

  function upsertReturn(tx, envelope, { sourceType, sourceId, label, amountCents, cadence = 'once' }) {
    const existing = returnsOfEnvelope(tx.draft, om, envelope.id).find(
      (x) => x.sourceType === sourceType && x.sourceId === sourceId,
    ) ?? null;
    if (existing) {
      return om.update(tx, existing, { label, amountCents, cadence, cancelledAt: null });
    }
    return om.create(tx, 'envelopeReturn', {
      envelopeId: envelope.id,
      sourceType,
      sourceId,
      label,
      amountCents,
      cadence,
      createdEntryType: null,
      createdEntryId: null,
      triggeredAt: null,
      cancelledAt: null,
    });
  }

  function cancelReturn(tx, returnId, at = today()) {
    const ret = om.owned(tx.draft, 'envelopeReturn', returnId, tx.userId);
    if (!isActiveReturn(ret)) return ret;
    return om.update(tx, ret, { cancelledAt: at });
  }

  // ---------- Commandes OM autonomes ----------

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
    await om.command('resumeEnvelope', ctx, input, (tx) => {
      const env = ownedEnvelope(tx.draft, tx.userId, id, { allowInactive: true });
      om.checkRevision(env, expectedRevisionOf(input));
      if (!isEnvelopeAbandoned(env)) fail('FORBIDDEN_BY_RULE', 'Cette enveloppe n’est pas abandonnée.', { envelopeId: id });
      const updated = om.update(tx, env, {
        status: 'active',
        abandonedAt: null,
        abandonReason: null,
        abandonment: null,
      });
      const adapter = targetAdapterOf(socle, updated.targetType);
      adapter?.syncEnvelope?.(tx, updated, socle);
      return { envelopeId: id };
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
        if (linkedOverrun?.status === 'pending') {
          om.update(tx, linkedOverrun, { status: 'refused', decidedAt: now });
        }
        om.update(tx, req, { status: decision === 'cancel' ? 'cancelled' : 'refused', decidedAt: now });
        return { requestId: id };
      }

      if (req.status !== 'pending') {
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

  async function decideOverrun(ctx, id, input = {}) {
    let notice = null;
    await om.command('decideEnvelopeOverrun', ctx, input, (tx) => {
      const ovr = om.owned(tx.draft, 'envelopeOverrun', id, tx.userId);
      om.checkRevision(ovr, expectedRevisionOf(input));
      if (ovr.status !== 'pending') {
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
      if (linkedReq?.status === 'awaiting-life') {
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
        (o) => o.userId === tx.userId && o.status === 'approved' && (!targetEnvelopeId || o.envelopeId === targetEnvelopeId),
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

  return {
    buildEnvelope,
    applyEnvelopeUpdate,
    applyCloseEnvelope,
    patchEnvelope,
    buildOverrun,
    updateOverrun,
    buildRequest,
    updateRequest,
    upsertReturn,
    cancelReturn,
    markReturnTriggered,
    createEnvelope,
    updateEnvelope,
    abandonEnvelope,
    resumeEnvelope,
    closeEnvelope,
    createRequest,
    decideRequest,
    createOverrun,
    decideOverrun,
    billOverruns,
    setReturn,
    triggerReturn,
  };
}
