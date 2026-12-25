// MOTEUR DE FINANCEMENT F7 — Enveloppes : ouvrir une enveloppe pour n'importe quelle cible, lui attribuer un montant, changer ses règles.
//
// Une action (F_EXT_L_*) est une écriture complète. Un geste (`buildEnvelope`, `patchEnvelope`…) s'emploie dans l'écriture en cours (`tx`) :
// l'hôte en compose autant qu'il veut avec les siens, et tout s'enregistre ensemble ou pas du tout.
import { isDeepStrictEqual } from 'node:util';
import { f_spreadPerPeriod } from '../../shared/f_fields.mjs';
import { f_createFigures } from './f_figures.mjs';
import { f_createProbe } from './f_probe.mjs';
import { f_createRules, f_totalOf } from './f_rules.mjs';
import { f_createShared } from './f_shared.mjs';
import { f_createTargets } from './f_targets.mjs';

/**
 * @typedef {object} F_EnvelopeInput
 * @property {string} [targetType]
 * @property {string | null} [funderType]
 * @property {string | null} [funderId]
 * @property {string} [fundingSource]
 * @property {number | null} [amount]                      dans l'unité monétaire ; absent, l'enveloppe attend son montant
 * @property {Record<string, number | null>} [sources]     ce que chaque source apporte ; le montant en est la somme
 * @property {string | null} [allocationDate]
 * @property {boolean} [taskFundingRequired]
 * @property {string} [taskCostMode]
 * @property {number | null} [hourlyRate]
 * @property {boolean} [essential]
 * @property {string} [projectKind]
 * @property {{ periods: number, startKey?: string | null, perPeriod?: number } | null} [spread]
 */

export function f_mount(organs, { assembly, context }) {
  const { registry, objects, calculations, time } = organs;
  const { vocabulary, codes, fail, checks, format } = registry;
  const { viewOf, userOf } = objects;
  const rules = f_createRules(assembly);
  const targets = f_createTargets({ registry, declared: assembly.plugs.F_EXT_C_targets, context });
  const { rowOf, envelopeFigures, envelopeDetail } = f_createFigures({ registry, calculations, rules, targets, organs });
  const ruleFields = assembly.catalog.kinds.envelope.details.rules.fieldsByName;

  // ---------- retrouver une enveloppe ----------

  function assertActive(envelope) {
    const refuse = (message, reason) => fail('FORBIDDEN_BY_RULE', message, { envelopeId: envelope.id, reason });
    if (rules.isAbandoned(envelope)) refuse('envelope.abandonedLocked', 'abandoned');
    if (rules.isReleased(envelope)) refuse('envelope.releasedLocked', 'released');
    if (rules.isClosed(envelope)) refuse('envelope.closedLocked', 'closed');
  }

  /** L'enveloppe d'un profil, active sauf `allowInactive`. `shared` : une enveloppe tenue pour un groupe. */
  function ownedEnvelope(view, id, userId, { allowInactive = false, shared = false } = {}) {
    const envelope = objects.owned(view, 'envelope', id, userId, { shared });
    if (!allowInactive) assertActive(envelope);
    return envelope;
  }

  // ---------- saisies ----------

  /** Ce que chaque source apporte, en centimes : les montants donnés remplacent ceux de l'enveloppe, les autres restent. */
  const readSources = (given, present = {}) => ({
    ...present,
    ...Object.fromEntries(Object.entries(given ?? {}).map(([source, amount]) => [checks.requiredId('sources', source), checks.money(`sources.${source}`, amount ?? 0)])),
  });
  const sameSources = (sources, present) => isDeepStrictEqual({ ...sources }, { ...present });

  const readFunder = (input) => Object.fromEntries(['funderType', 'funderId'].filter((field) => field in input).map((field) => [field, checks.optionalId(field, input[field])]));

  /** Les règles saisies, sur celles que l'enveloppe suit déjà. `opening` : une valeur laissée vide garde celle d'origine. */
  function readRules(input, current, { opening = false } = {}) {
    const next = { ...current };
    if ('taskFundingRequired' in input) next.taskFundingRequired = checks.yesNo('taskFundingRequired', input.taskFundingRequired);
    if ('taskCostMode' in input) next.taskCostMode = checks.choice('taskCostMode', input.taskCostMode, vocabulary.codes('costMode'), opening ? current.taskCostMode : undefined);
    if ('hourlyRate' in input) next.hourlyRateCents = checks.money('hourlyRate', input.hourlyRate, { nullable: true, positive: true });
    if ('essential' in input) next.essential = checks.yesNo('essential', input.essential, { message: 'envelope.essential' });
    if ('projectKind' in input) next.projectKind = checks.choice('projectKind', input.projectKind, vocabulary.codes('projectKind'), opening ? current.projectKind : undefined);
    return next;
  }

  const singleSource = (value, fallback) => checks.choice('fundingSource', value, vocabulary.codesIn('source', 'single'), fallback);

  /**
   * Plan d'étalement optionnel d'une enveloppe (`spread: { periods, startKey?, perPeriod? } | null`).
   * @param {any} spreadInput
   * @param {number | null} amountCents
   * @param {any} [current]
   */
  function readSpread(spreadInput, amountCents, current = null) {
    if (spreadInput === undefined) {
      if (current?.provisionPeriods && amountCents > 0 && amountCents !== current.amountCents) {
        return { provisionPerPeriodCents: f_spreadPerPeriod(amountCents, current.provisionPeriods) };
      }
      return {};
    }
    if (spreadInput === null) {
      return { provisionPeriods: null, provisionPerPeriodCents: null, provisionStartKey: null, provisionedCents: null };
    }
    if (typeof spreadInput !== 'object' || Array.isArray(spreadInput)) fail('VALIDATION', 'envelope.spreadInvalid', { field: 'spread' });
    if (!(amountCents > 0)) fail('FORBIDDEN_BY_RULE', 'envelope.spreadNeedsAmount', { field: 'spread' });
    const periods = checks.integer('spread.periods', spreadInput.periods, { min: 1, max: 600 });
    const perPeriodCents = spreadInput.perPeriod !== undefined
      ? checks.money('spread.perPeriod', spreadInput.perPeriod, { positive: true })
      : f_spreadPerPeriod(amountCents, periods);
    const startKey = spreadInput.startKey !== undefined
      ? checks.optionalId('spread.startKey', spreadInput.startKey)
      : (current?.provisionStartKey ?? null);
    return {
      provisionPeriods: periods,
      provisionPerPeriodCents: perPeriodCents,
      provisionStartKey: startKey,
      provisionedCents: current?.provisionedCents ?? 0,
    };
  }

  // ---------- gestes, dans une écriture en cours ----------

  /**
   * Ouvre une enveloppe et prévient sa cible. Elle reçoit les règles en vigueur, puis les garde : changer un réglage ne change pas les
   * enveloppes déjà ouvertes.
   * @param {any} tx
   * @param {F_EnvelopeInput} [input]
   * @param {{ shared?: boolean }} [options]
   */
  function buildEnvelope(tx, input = {}, { shared = false } = {}) {
    const targetType = targets.checkType(input.targetType);
    const inForce = { ...rules.rulesOf(null), ...calculations.rulesInForce(viewOf(tx)) };
    const sources = input.sources === undefined ? null : readSources(input.sources);
    const amountCents = sources ? f_totalOf(sources) : checks.money('amount', input.amount, { nullable: true });
    if (amountCents === 0 && !inForce.allowZeroAllocation) fail('FORBIDDEN_BY_RULE', 'envelope.zeroOpening', { field: 'amount' });
    const allocationDate = amountCents === null ? null : checks.date('allocationDate', input.allocationDate) ?? time.today();
    const fundingSource = sources ? codes.source.multiple : singleSource(input.fundingSource, codes.source.cycle);
    const spread = readSpread(input.spread, amountCents);
    const envelope = objects.create(tx, 'envelope', {
      targetType, funderType: null, funderId: null, ...readFunder(input), fundingSource, amountCents, ...(sources ? { sources } : {}), allocationDate,
      status: codes.envelopeStatus.active, abandonedAt: null, abandonReason: null, abandonment: null,
      ...spread,
      rules: readRules(input, inForce, { opening: true }), ...(shared ? { shared } : {}),
    });
    targets.tell(tx, envelope, 'syncEnvelope');
    return envelope;
  }

  /** Une enveloppe garde de quoi couvrir ses parts et ce qu'elle a déjà payé : la base en juge, une fois le nouveau montant écrit. */
  function assertStillCovered(view, { id }) {
    const row = rowOf(view, id);
    if (row.sharesOverCeilingCents > 0) {
      fail('FORBIDDEN_BY_RULE', 'envelope.sharesOverCeiling', { field: 'amount', sharesCents: row.sharesCents, minAllocationCents: row.minAllocationForSharesCents }, {
        shares: format.money(row.sharesCents), ceiling: format.money(row.ceilingCents), minimum: format.money(row.minAllocationForSharesCents),
      });
    }
    if (row.paidOverCeilingCents > 0) {
      fail('FORBIDDEN_BY_RULE', 'envelope.paidOverCeiling', { field: 'amount', paidCents: row.paidCents, minAllocationCents: row.minAllocationForPaidCents }, {
        paid: format.money(row.paidCents), ceiling: format.money(row.ceilingCents), minimum: format.money(row.minAllocationForPaidCents),
      });
    }
  }

  /** Le montant saisi : `{}` s'il ne change pas. Le premier montant met l'enveloppe en régime, à sa date d'attribution. */
  function readAllocation(input, sources, envelope, row) {
    const amountCents = sources ? f_totalOf(sources) : checks.money('amount', input.amount);
    if (row.regime) {
      if (amountCents < row.billedOverrunCents) {
        fail('FORBIDDEN_BY_RULE', 'envelope.underBilled', { field: 'amount', billedOverrunCents: row.billedOverrunCents }, { billed: format.money(row.billedOverrunCents) });
      }
      return amountCents === envelope.amountCents ? {} : { amountCents };
    }
    if (amountCents === 0 && !rules.rulesOf(envelope).allowZeroAllocation) fail('FORBIDDEN_BY_RULE', 'envelope.zeroAllocation', { field: 'amount' });
    return { amountCents, allocationDate: checks.date('allocationDate', input.allocationDate) ?? time.today() };
  }

  /**
   * Attribue ou ajuste le montant, la source, le financeur ou les règles d'une enveloppe active. Rend `{ envelope, changed }`.
   * @param {any} tx
   * @param {any} envelope
   * @param {F_EnvelopeInput} [input]
   */
  function applyEnvelopeUpdate(tx, envelope, input = {}) {
    assertActive(envelope);
    const several = rules.isMultiSource(envelope);
    if (several !== 'sources' in input && ['sources', 'amount', 'fundingSource'].some((field) => field in input)) {
      fail('FORBIDDEN_BY_RULE', several ? 'envelope.severalSources' : 'envelope.singleSource', { field: several ? 'sources' : 'amount', envelopeId: envelope.id });
    }
    const row = rowOf(viewOf(tx), envelope.id);
    const patch = {};

    const fundingSource = input.fundingSource === undefined ? rules.sourceOf(envelope) : singleSource(input.fundingSource);
    if (fundingSource !== rules.sourceOf(envelope)) {
      if (row.fundingSourceLocked) fail('FORBIDDEN_BY_RULE', 'envelope.sourceLocked', { field: 'fundingSource', envelopeId: envelope.id });
      patch.fundingSource = fundingSource;
    }
    for (const [field, value] of Object.entries(readFunder(input))) if (value !== (envelope[field] ?? null)) patch[field] = value;
    const current = rules.rulesOf(envelope);
    const next = readRules(input, current);
    if (!isDeepStrictEqual(next, current)) patch.rules = next;

    const sources = 'sources' in input ? readSources(input.sources, envelope.sources) : null;
    if (sources && !sameSources(sources, envelope.sources)) patch.sources = sources;
    if (sources || 'amount' in input) Object.assign(patch, readAllocation(input, sources, envelope, row));
    const nextAmountCents = 'amountCents' in patch ? patch.amountCents : envelope.amountCents;
    for (const [k, v] of Object.entries(readSpread(input.spread, nextAmountCents, envelope))) {
      if ((envelope[k] ?? null) !== v) patch[k] = v;
    }

    if (!Object.keys(patch).length) return { envelope, changed: false };
    const updated = objects.update(tx, envelope, patch);
    if (row.regime && 'amountCents' in patch) assertStillCovered(viewOf(tx), updated);
    targets.tell(tx, updated, 'syncEnvelope');
    return { envelope: updated, changed: true };
  }

  /**
   * Écrit des champs déjà contrôlés par l'hôte ; ceux qui sont des règles y sont rangés. N'écrit rien si rien ne change.
   * @param {any} tx
   * @param {string} id
   * @param {Record<string, any>} [patch]
   * @param {{ notifyTarget?: boolean, keepRevision?: boolean, shared?: boolean }} [options]
   */
  function patchEnvelope(tx, id, patch = {}, { notifyTarget = true, keepRevision = false, shared = false } = {}) {
    const envelope = objects.owned(viewOf(tx), 'envelope', id, userOf(tx), { shared });
    const current = rules.rulesOf(envelope);
    const next = { ...current };
    const changed = {};
    for (const [name, value] of Object.entries(patch)) {
      if (value === undefined) continue;
      const rule = ruleFields.get(name);
      if (rule) next[name] = rule.type === 'boolean' ? Boolean(value) : value;
      else if ((envelope[name] ?? null) !== value) changed[name] = value;
    }
    if (!isDeepStrictEqual(next, current)) changed.rules = next;
    if (!Object.keys(changed).length) return envelope;
    const updated = objects.update(tx, envelope, changed, { keepRevision });
    if (notifyTarget) targets.tell(tx, updated, 'syncEnvelope');
    return updated;
  }

  // ---------- actions ----------

  /** F_EXT_L_readEnvelope */
  const readEnvelope = (ctx, id) => objects.read(ctx, (view, userId) => envelopeDetail(view, objects.owned(view, 'envelope', id, userId)));

  /**
   * F_EXT_L_listEnvelopes — les enveloppes du profil, les plus anciennes d'abord.
   * @param {{ userId: string }} ctx
   * @param {{ targetType?: string, status?: string }} [query]
   */
  const listEnvelopes = (ctx, query = {}) => objects.read(ctx, (view, userId) => {
    const targetType = query.targetType ? targets.checkType(query.targetType) : null;
    const status = query.status ? checks.choice('status', query.status, vocabulary.codes('envelopeStatus')) : null;
    return objects.list(view, 'envelope', (e) => e.userId === userId && !e.shared && (!targetType || e.targetType === targetType) && (!status || e.status === status))
      .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '') || a.id.localeCompare(b.id))
      .map((envelope) => envelopeDetail(view, envelope));
  });

  /** F_EXT_L_createEnvelope */
  async function createEnvelope(ctx, input = {}) {
    const { envelopeId, replayed } = await objects.command('createEnvelope', ctx, input, (tx) => ({ envelopeId: buildEnvelope(tx, input).id }), { creation: true });
    return { replayed, ...await readEnvelope(ctx, envelopeId) };
  }

  /**
   * F_EXT_L_updateEnvelope — `input.expectedRevision` : la version de l'enveloppe que l'appelant a lue.
   * @param {{ userId: string }} ctx
   * @param {string} id
   * @param {Record<string, any>} [input]
   */
  async function updateEnvelope(ctx, id, input = {}) {
    const { written } = await objects.command('updateEnvelope', ctx, input, (tx, userId) => {
      const envelope = ownedEnvelope(viewOf(tx), id, userId);
      objects.checkRevision(envelope, checks.revision(input.expectedRevision));
      return applyEnvelopeUpdate(tx, envelope, input).changed ? { envelopeId: id } : null;
    });
    return { written, ...await readEnvelope(ctx, id) };
  }

  const builders = { ownedEnvelope, readSources, sameSources, buildEnvelope, applyEnvelopeUpdate, patchEnvelope };
  return {
    ...rules, ...builders,
    rowOf, envelopeFigures, envelopeDetail,
    tell: targets.tell,
    /** Ce qui vit autour d'une enveloppe porte la même marque qu'elle : tenu pour un groupe, ou à la personne seule. */
    markOf: ({ shared }) => (shared ? { shared } : {}),
    openShared: f_createShared({ registry, objects, time, targets, builders, organs }),
    probe: f_createProbe({ registry, objects, rules, organs }),
    listTargets: targets.list,
    listEnvelopes, readEnvelope, createEnvelope, updateEnvelope,
  };
}
