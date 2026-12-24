// Constructeurs synchrones composables dans une même transaction de financement.
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { centsTexte } from '../../moteur/m_reglages/m_format_chiffres.mjs';
import { booleen, date, money, oneOf, text } from '../../moteur/m_validation.mjs';
import { ENVELOPE_BEHAVIOURS,
  REGLES_OUI_NON,
  FUNDING_SOURCES,
  TASK_COST_MODES,
  envelopeRulesOf,
  envelopeSourceOf,
  isActiveReturn,
  isEnvelopeAbandoned,
  isEnvelopeClosed,
  isEnvelopeReleased,
  isMultiSource,
  isOpenRequest,
  isOverrunApproved,
  isOverrunPending,
  isTriggeredReturn,
  totalDesSources } from './api.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';
import { periodOf, targetAdapterOf, validateTargetType } from './targets.mjs';
import { envelopeFigures, overrunView, overrunsOfEnvelope, requestsOfEnvelope, returnsOfEnvelope } from './views.mjs';

/**
 * @typedef {object} EnvelopeInput
 * @property {string} [targetType]
 * @property {string|null} [funderType]
 * @property {string|null} [funderId]
 * @property {string} [fundingSource]
 * @property {number|string|null} [amount]
 * @property {Record<string, number|string|null>} [sources] ce que chaque source apporte ; le montant en est la somme
 * @property {string|null} [allocationDate]
 * @property {boolean} [taskFundingRequired]
 * @property {string} [taskCostMode]
 * @property {number|string|null} [hourlyRate]
 * @property {boolean} [essential]
 */

const OPTIONAL_ID_MAX = 120;

export function optionalIdentifier(field, value) {
  if (value === undefined || value === null || value === '') return null;
  return text(field, value, { required: true, max: OPTIONAL_ID_MAX });
}

export function requiredIdentifier(field, value) {
  return text(field, value, { required: true, max: OPTIONAL_ID_MAX });
}

function assertActiveEnvelope(envelope) {
  if (isEnvelopeAbandoned(envelope)) {
    fail('FORBIDDEN_BY_RULE', 'Cette enveloppe est abandonnée : reprenez-la avant de modifier son financement.', {
      envelopeId: envelope.id,
      reason: 'abandoned',
    });
  }
  if (isEnvelopeReleased(envelope)) {
    fail('FORBIDDEN_BY_RULE', 'Cette enveloppe est libérée : reprenez-la avant de modifier son financement.', {
      envelopeId: envelope.id,
      reason: 'released',
    });
  }
  if (isEnvelopeClosed(envelope)) {
    fail('FORBIDDEN_BY_RULE', 'Cette enveloppe est clôturée et ne reçoit plus d’écriture.', {
      envelopeId: envelope.id,
      reason: 'closed',
    });
  }
}

/** `shared` : les enveloppes ouvertes par une application pour un groupe (`partage.mjs`), invisibles des gestes personnels. */
export function createBuilders(socle, { shared = false } = {}) {
  const { om } = socle;
  const marque = shared ? { shared: true } : {};

  /** Ce que chaque source apporte, en centimes : les montants donnés remplacent ceux de l'enveloppe, les autres restent. */
  function lireSources(donnees, presentes = {}) {
    const lues = Object.entries(donnees ?? {}).map(([source, montant]) => [requiredIdentifier('sources', source), money(`sources.${source}`, montant ?? 0)]);
    const sources = { ...presentes, ...Object.fromEntries(lues) };
    return { sources, amountCents: totalDesSources(sources) };
  }

  /** Les comportements qu'une enveloppe reçoit à sa création : ceux que l'application qui l'ouvre a réglés, sinon ceux du module. */
  function comportements(state) {
    const regles = socle.configService(state);
    return Object.fromEntries(Object.keys(ENVELOPE_BEHAVIOURS).map((nom) => [nom, regles[`financement.${nom}`]]));
  }

  function ownedEnvelope(state, userId, envelopeId, { allowInactive = false } = {}) {
    const env = om.owned(state, 'envelope', envelopeId, userId, { reserve: shared });
    if (!allowInactive) assertActiveEnvelope(env);
    return env;
  }

  /** Un dépassement accordé est facturé à la fin de la période, ou acquis tout de suite selon la règle de l'enveloppe. */
  function approvalPatch(state, userId, envelope) {
    const now = today();
    if (envelopeRulesOf(envelope).overrunBillingMode === 'none') return { status: 'approved', decidedAt: now, billingDate: null, periodKey: null };
    const period = periodOf(socle, state, userId, now);
    return {
      status: 'approved',
      decidedAt: now,
      billingDate: period?.end ?? null,
      periodKey: period?.key ?? null,
    };
  }

  function assertNoPendingOverrun(state, envelope) {
    if (envelopeRulesOf(envelope).allowMultiplePendingOverruns) return;
    const pending = overrunsOfEnvelope(state, om, envelope.id).find(isOverrunPending);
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
   * Si `amount` est fourni, il doit être strictement positif (une enveloppe sans montant reste hors régime), sauf si
   * l'application admet une enveloppe à 0 €. Avec `sources`, l'enveloppe en réunit plusieurs et son montant en est la somme.
   * @param {EnvelopeInput} [input]
   */
  function buildEnvelope(tx, input = {}) {
    const targetType = validateTargetType(input.targetType, 'targetType');
    const regles = comportements(tx.draft);
    const reunies = input.sources === undefined ? null : lireSources(input.sources);
    const amountCents = reunies ? reunies.amountCents : input.amount === undefined
      ? null
      : money('amount', input.amount, { nullable: true });
    if (amountCents === 0 && !regles.allowZeroAllocation) {
      fail(
        'FORBIDDEN_BY_RULE',
        'Une enveloppe de 0 € ne permettrait de régler aucune dépense : indiquez le montant prévu, ou laissez le montant vide pour l’attribuer plus tard.',
        { field: 'amount' },
      );
    }
    const allocationDate = amountCents === null
      ? null
      : (date('allocationDate', input.allocationDate) ?? today());
    const fundingSource = reunies ? ETATS.source.multi : oneOf('fundingSource', input.fundingSource, FUNDING_SOURCES, 'cycle');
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
      ...(reunies ? { sources: reunies.sources } : {}),
      allocationDate,
      status: 'active',
      abandonedAt: null,
      abandonReason: null,
      abandonment: null,
      rules: {
        taskFundingRequired: booleen('taskFundingRequired', input.taskFundingRequired, { fallback: false }),
        taskCostMode,
        hourlyRateCents,
        essential: booleen('essential', input.essential, { fallback: false, message: 'Le choix « essentiel » est oui ou non.' }),
        ...regles,
      },
      ...marque,
    });
    const adapter = targetAdapterOf(socle, envelope.targetType);
    adapter?.syncEnvelope?.(tx, envelope, socle);
    return envelope;
  }

  /**
   * Applique une mise à jour sur une enveloppe active (attribution/ajustement de montant, source, réglages).
   * Toutes les gardes de plafond et de source verrouillée sont relues depuis PostgreSQL (`PROC_FN_enveloppes`).
   * Renvoie `{ envelope, changed }`.
   * @param {EnvelopeInput} [input]
   */
  function applyEnvelopeUpdate(tx, envelope, input = {}) {
    assertActiveEnvelope(envelope);
    if (isMultiSource(envelope) !== ('sources' in input) && ['sources', 'amount', 'fundingSource'].some((champ) => champ in input)) {
      fail('FORBIDDEN_BY_RULE', isMultiSource(envelope)
        ? 'Cette enveloppe réunit plusieurs sources : indiquez ce que chacune apporte.'
        : 'Cette enveloppe n’a qu’une source : indiquez son montant.', { field: isMultiSource(envelope) ? 'sources' : 'amount', envelopeId: envelope.id });
    }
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
    const curRules = envelopeRulesOf(envelope);
    const nextRules = { ...curRules };
    let rulesChanged = false;
    if ('taskFundingRequired' in input) {
      const nextReq = booleen('taskFundingRequired', input.taskFundingRequired);
      if (nextReq !== curRules.taskFundingRequired) { nextRules.taskFundingRequired = nextReq; rulesChanged = true; }
    }
    if ('taskCostMode' in input) {
      const nextMode = oneOf('taskCostMode', input.taskCostMode, TASK_COST_MODES);
      if (nextMode !== curRules.taskCostMode) { nextRules.taskCostMode = nextMode; rulesChanged = true; }
    }
    if ('hourlyRate' in input) {
      const nextRate = money('hourlyRate', input.hourlyRate, {
        nullable: true,
        positive: input.hourlyRate !== null && input.hourlyRate !== undefined && input.hourlyRate !== '',
      });
      if (nextRate !== curRules.hourlyRateCents) { nextRules.hourlyRateCents = nextRate; rulesChanged = true; }
    }
    if ('essential' in input) {
      const nextEss = booleen('essential', input.essential, { message: 'Le choix « essentiel » est oui ou non.' });
      if (nextEss !== curRules.essential) { nextRules.essential = nextEss; rulesChanged = true; }
    }
    if (rulesChanged) patch.rules = nextRules;

    const reunies = 'sources' in input ? lireSources(input.sources, envelope.sources) : null;
    if (reunies && Object.entries(reunies.sources).some(([source, cents]) => cents !== envelope.sources?.[source])) patch.sources = reunies.sources;
    const amountProvided = reunies !== null || 'amount' in input;
    if (amountProvided) {
      const cents = reunies ? reunies.amountCents : money('amount', input.amount);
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
        if (cents === 0 && !curRules.allowZeroAllocation) {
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
  function applyCloseEnvelope(tx, envelope, { touch = true } = {}) {
    if (isEnvelopeClosed(envelope)) {
      fail('FORBIDDEN_BY_RULE', 'Cette enveloppe est déjà clôturée.', { envelopeId: envelope.id });
    }
    const overruns = overrunsOfEnvelope(tx.draft, om, envelope.id);
    if (envelopeRulesOf(envelope).overrunBillingMode !== 'none' && overruns.some(isOverrunApproved)) {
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
    for (const o of overruns.filter(isOverrunPending)) {
      om.update(tx, o, { status: 'refused', decidedAt: now });
    }
    for (const ret of returnsOfEnvelope(tx.draft, om, envelope.id).filter((x) => isActiveReturn(x) && !isTriggeredReturn(x))) {
      om.update(tx, ret, { cancelledAt: now });
    }
    if (!touch) return { status: 'closed' };
    const updated = om.update(tx, om.get(tx.draft, 'envelope', envelope.id), { status: 'closed' });
    const adapter = targetAdapterOf(socle, updated.targetType);
    adapter?.onEnvelopeClosed?.(tx, updated, socle);
    return updated;
  }

  function buildOverrun(tx, envelope, { requestId = null, requesterType = null, requesterId = null, reason, amountCents, note = null, approve = false, requestedBy = null }) {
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
      ...(requestedBy ? { requestedBy } : {}),
      ...(envelopeRulesOf(envelope).allowMultiplePendingOverruns ? { allowConcurrent: true } : {}),
      ...(approve ? { ...approvalPatch(tx.draft, tx.userId, envelope), ...(requestedBy ? { decidedBy: requestedBy } : {}) } : {}),
      ...marque,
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
  const RULE_KEYS = new Set(['taskFundingRequired', 'taskCostMode', 'hourlyRateCents', 'essential', ...Object.keys(ENVELOPE_BEHAVIOURS)]);

  function patchEnvelope(tx, envelopeId, patch, { notifyTarget = true, keepRevision = false } = {}) {
    const env = om.owned(tx.draft, 'envelope', envelopeId, tx.userId, { reserve: shared });
    const diff = {};
    const curRules = envelopeRulesOf(env);
    const nextRules = { ...curRules };
    let rulesChanged = false;
    for (const [k, v] of Object.entries(patch ?? {})) {
      if (v === undefined) continue;
      if (RULE_KEYS.has(k)) {
        const norm = k === 'hourlyRateCents' ? (v ?? null) : (REGLES_OUI_NON.has(k) ? Boolean(v) : v);
        if ((curRules[k] ?? null) !== (norm ?? null)) { nextRules[k] = norm; rulesChanged = true; }
      } else if ((env[k] ?? null) !== (v ?? null)) {
        diff[k] = v;
      }
    }
    if (rulesChanged) diff.rules = nextRules;
    if (!Object.keys(diff).length) return env;
    const updated = om.update(tx, env, diff, { keepRevision });
    if (notifyTarget) {
      const adapter = targetAdapterOf(socle, updated.targetType);
      adapter?.syncEnvelope?.(tx, updated, socle);
    }
    return updated;
  }

  function updateOverrun(tx, overrunId, patch) {
    const ovr = om.owned(tx.draft, 'envelopeOverrun', overrunId, tx.userId, { reserve: shared });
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
    const req = om.owned(tx.draft, 'envelopeRequest', requestId, tx.userId, { reserve: shared });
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
    const ret = om.owned(tx.draft, 'envelopeReturn', returnId, tx.userId, { reserve: shared });
    if (!isActiveReturn(ret)) return ret;
    return om.update(tx, ret, { cancelledAt: at });
  }

  return {
    ownedEnvelope, approvalPatch, comportements,
    builders: {
      lireSources, buildEnvelope, applyEnvelopeUpdate, applyCloseEnvelope, patchEnvelope,
      buildOverrun, updateOverrun, buildRequest, updateRequest,
      upsertReturn, cancelReturn, markReturnTriggered,
    },
  };
}
