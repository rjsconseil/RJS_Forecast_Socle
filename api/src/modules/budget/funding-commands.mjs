// Commandes du financement des projets — middleware Budget (niveau 2) : enveloppes, parts des tâches, demandes de
// montant, retours, règlements financés. Toutes les écritures financières passent par le middleware transverse
// `financement` (`FN_*`) et le noyau `core` (`MP_core_projects`, `MP_tasks`) : zéro doublon sur `MB_budgets`.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { expectedRevisionOf, integer, money, oneOf, text } from '../../../../m_moteur/api/m_validation.mjs';
import { limiteDeStructure } from '../../../../m_moteur/api/m_settings/m_thresholds.mjs';
import { calcul } from '../../produit/calculs/index.mjs';

const PERIODES_ETALEMENT = limiteDeStructure('objectif.periodesSurplus');
import { isActiveReturn, isOverrunPending, isRequestPending, PROJECT_KINDS } from '../financement/api.mjs';
import { estTacheTerminee, taskAllocatedShareCentsOf } from '../core/api.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
import {
  allocationDateOf,
  budgetOfEnvelope,
  essentielDe,
  fmt,
  FUNDING_SOURCES,
  fundingFigures,
  fundingSourceOf,
  inRegime,
  isAbandoned,
  abandonedRefusal,
  openRequest,
  overrunsOf,
  overrunView,
  reglementDe,
  requestsOf,
  requestView,
  RETURN_CADENCES,
  returnsOf,
  sharesOf,
  TASK_COST_MODES,
  taskFundingRequiredOf,
} from './funding-rules.mjs';
import { taskFunding, pendingOf } from './funding.mjs';
import { createProjectCommands } from './funding-project.mjs';
import { triggerReturn } from './funding-extensions.mjs';
import { ensureEnvelopeOfBudget, syncTaskShareAndGauge, syncTasksGauges } from './funding-fn-bridge.mjs';

/** Plan d'étalement multi-cycles d'une enveloppe (fonction pure sur les paramètres saisis). */
function lireEtalement(spreadInput, cents, courant, cleDefaut) {
  if (spreadInput === undefined) {
    if (courant?.provisionPeriods && cents > 0 && cents !== courant.amountCents) {
      return { provisionPerPeriodCents: calcul('financement.provisionParPeriode', { enveloppe: cents, periodes: courant.provisionPeriods }) };
    }
    return {};
  }
  if (spreadInput === null) {
    return { provisionPeriods: null, provisionPerPeriodCents: null, provisionStartKey: null, provisionedCents: null };
  }
  if (typeof spreadInput !== 'object' || Array.isArray(spreadInput)) {
    fail('VALIDATION', 'L’étalement doit être un objet { periods, startKey?, perPeriod? } ou null pour le retirer.', { field: 'spread' });
  }
  if (!(cents > 0)) {
    fail('FORBIDDEN_BY_RULE', 'Une enveloppe doit avoir un montant positif pour être étalée sur plusieurs cycles.', { field: 'spread' });
  }
  const periods = integer('spread.periods', spreadInput.periods, { min: PERIODES_ETALEMENT.min, max: PERIODES_ETALEMENT.max });
  const perPeriodCents = spreadInput.perPeriod !== undefined
    ? money('spread.perPeriod', spreadInput.perPeriod, { positive: true })
    : calcul('financement.provisionParPeriode', { enveloppe: cents, periodes: periods });
  const startKey = spreadInput.startKey !== undefined
    ? (text('spread.startKey', spreadInput.startKey, { max: 32 }) || null)
    : (courant?.provisionStartKey ?? cleDefaut ?? null);
  return {
    provisionPeriods: periods,
    provisionPerPeriodCents: perPeriodCents,
    provisionStartKey: startKey,
    provisionedCents: courant?.provisionedCents ?? 0,
  };
}

/** Retourne uniquement les champs d'étalement qui diffèrent de l'enveloppe courante. */
function diffEtalement(courant, patch) {
  const out = {};
  for (const [k, v] of Object.entries(patch)) {
    if ((courant?.[k] ?? null) !== v) out[k] = v;
  }
  return out;
}

/**
 * Commandes du financement des projets. Elles délèguent les objets financiers à `financement` (`FN_*`) et rendent
 * l'essentiel (identifiants, avertissement) : la lecture détaillée d'un projet reste celle de l'application.
 * @param socle        socle complet
 * @param lifeBudgetOf (state, userId) => Budget « Projet de vie » du user
 */
export function createFunding(socle, { lifeBudgetOf }) {
  const { om } = socle;

  /** Budget standard du user, enfant de son budget de vie. */
  function standardOf(state, userId, budgetId, { allowAbandoned = false } = {}) {
    const b = om.owned(state, 'budget', budgetId, userId);
    const life = lifeBudgetOf(state, userId);
    if (PREDICATS_ETATS.estBudgetDeVie(b.role) && b.id === life?.id) fail('FORBIDDEN_BY_RULE', 'Le budget de vie est non standard : ses ressources sont les entrées du cycle et il finance ses projets fils ; il ne reçoit ni enveloppe, ni part de tâche, ni dépassement.', { field: 'budgetId', budgetId, kind: 'life' });
    if (!PREDICATS_ETATS.estBudgetDeProjet(b.role) || b.parentBudgetId !== life?.id) fail('INCOMPATIBLE_REFERENCE', 'Ce Budget n’est pas un projet standard de votre budget de vie.', { field: 'budgetId', budgetId });
    if (!allowAbandoned && isAbandoned(b, state)) abandonedRefusal(b);
    return b;
  }

  function taskOf(state, userId, b, taskId) {
    const t = om.owned(state, 'task', taskId, userId);
    if (t.projectId !== b.coreProjectId) fail('INCOMPATIBLE_REFERENCE', `La tâche doit appartenir au projet « ${b.name} ».`, { field: 'taskId', taskId });
    return t;
  }

  /** Période du cycle qui contient une date, fournie par l'application (extension `fundingPeriod`), ou null. */
  function periodOf(state, userId, ymd) {
    for (const ext of socle.registry.extensions('fundingPeriod')) {
      const p = ext(state, userId, ymd, socle);
      if (p) return p;
    }
    return null;
  }

  /** `fig` : chiffres avant la nouvelle part ; `apres` : chiffres relus par la base avec la nouvelle part. */
  function overrunRefusal(b, fig, apres, taskId) {
    const over = apres.guards.sharesOverCeilingCents;
    fail('OVERRUN_AUTHORIZATION_REQUIRED', `Cette part porterait la ventilation du projet « ${b.name} » à ${fmt(apres.sharesCents)}, au-delà de son enveloppe (${fmt(apres.ceilingCents)}) : le projet de vie doit autoriser un dépassement de ${fmt(over)}.`, {
      reason: 'ventilation',
      budgetId: b.id,
      taskId,
      overrunCents: over,
      sharesCents: fig.sharesCents,
      ceilingCents: fig.ceilingCents,
    });
  }

  /** Champs d'une autorisation : facturation à la fin de la période du cycle en cours. */
  function approval(state, userId) {
    const now = today();
    const period = periodOf(state, userId, now);
    return { status: 'approved', decidedAt: now, billingDate: period?.end ?? null, periodKey: period?.key ?? null };
  }

  /** Une seule demande de dépassement en attente par projet. */
  function noPendingOverrun(state, b) {
    const x = overrunsOf(state, b.id).find(isOverrunPending);
    if (!x) return;
    const pending = pendingOf(state, { pendingOverrun: overrunView(state, x) });
    fail('UNIQUENESS_VIOLATION', `Une demande de dépassement de ${fmt(pending.amountCents)}${pending.taskTitle ? ` pour « ${pending.taskTitle} »` : ''} attend déjà la décision du projet de vie : décidez-la d’abord.`, { budgetId: b.id, pendingOverrun: pending, target: { kind: 'decisions' } });
  }

  function newOverrun(tx, b, { taskId = null, requestId = null, reason, amountCents, note = null, approve = false }) {
    noPendingOverrun(tx.draft, b);
    const env = ensureEnvelopeOfBudget(tx, socle, b);
    return socle.modules.financement.buildOverrun(tx, env, {
      requestId,
      requesterType: taskId ? 'task' : null,
      requesterId: taskId ?? null,
      reason,
      amountCents,
      note,
      approve,
    });
  }

  /**
   * Une tâche ne reçoit qu'un seul accord (règle de Roosevelt, 1/12/2026) : pour en changer le montant, on supprime
   * l'accord (part retirée) puis on en fait un nouveau. Ainsi chaque tâche n'a qu'une part, comptée une seule fois.
   */
  function assertNoAccord(state, b, taskId) {
    const current = sharesOf(state, b)[taskId];
    if (current === undefined || current === null) return;
    const title = om.get(state, 'task', taskId)?.title;
    fail('FORBIDDEN_BY_RULE', `${title ? `« ${title} »` : 'Cette tâche'} a déjà un accord de ${fmt(current)}. Une tâche ne reçoit qu’un seul accord : supprime d’abord cet accord, puis fais une nouvelle demande.`, { taskId, shareCents: current, code: 'ONE_ACCORD_PER_TASK' });
  }

  async function requestTaskBudget(ctx, budgetId, taskId, input = {}) {
    const r = await om.command('requestTaskBudget', ctx, input, (tx) => {
      const b = standardOf(tx.draft, tx.userId, budgetId);
      taskOf(tx.draft, tx.userId, b, taskId);
      if (requestsOf(tx.draft, b.id).some((x) => x.requesterId === taskId && openRequest(x))) fail('UNIQUENESS_VIOLATION', 'Cette tâche a déjà une demande en attente.');
      assertNoAccord(tx.draft, b, taskId);
      const amountCents = money('amount', input.amount, { positive: true });
      const reqNote = text('note', input.note, { max: 1000 }) || null;
      const env = ensureEnvelopeOfBudget(tx, socle, b);
      const x = socle.modules.financement.buildRequest(tx, env, {
        requesterType: 'task',
        requesterId: taskId,
        amountCents,
        note: reqNote,
      });
      return { requestId: x.id };
    }, { creation: true });
    const state = socle.stateOf(ctx);
    return { ...r, request: requestView(state, socle.modules.financement.ownedRequest(state, r.requestId, ctx.userId)) };
  }

  /** Valider accorde la part, ou transmet le seul manque au budget du projet de vie, sans dépense. */
  async function decideTaskBudget(ctx, id, input = {}) {
    await om.command('decideTaskBudget', ctx, input, (tx) => {
      const x = socle.modules.financement.ownedRequest(tx.draft, id, tx.userId);
      // U5 : accepte la carte homogène expectedRevisions tout en conservant expectedRevision / expectedBudgetRevision.
      const reqRev = input.expectedRevision !== undefined ? input.expectedRevision : input.expectedRevisions?.[x.id];
      om.checkRevision(x, expectedRevisionOf({ expectedRevision: reqRev }));
      const bRef = budgetOfEnvelope(tx.draft, x.envelopeId);
      if (!bRef) fail('INCOMPATIBLE_REFERENCE', 'Cette demande n’est reliée à aucun projet de votre budget de vie.');
      const b = standardOf(tx.draft, tx.userId, bRef.id);
      const taskId = x.requesterId;
      taskOf(tx.draft, tx.userId, b, taskId);
      if (!openRequest(x)) fail('FORBIDDEN_BY_RULE', 'Cette demande est déjà traitée.');
      const decision = oneOf('decision', input.decision, ['approve', 'refuse', 'cancel']);
      if (decision !== 'approve') {
        const overrun = x.overrunId ? socle.modules.financement.getOverrun(tx.draft, x.overrunId) : null;
        const now = today();
        if (isOverrunPending(overrun)) {
          socle.modules.financement.updateOverrun(tx, overrun.id, { status: 'refused', decidedAt: now });
        }
        socle.modules.financement.updateRequest(tx, x.id, { status: decision === 'cancel' ? 'cancelled' : 'refused', decidedAt: now });
        return { requestId: id };
      }
      if (!isRequestPending(x)) fail('FORBIDDEN_BY_RULE', 'Le budget du projet de vie doit d’abord décider du dépassement.');
      const budgetRev = input.expectedBudgetRevision !== undefined ? input.expectedBudgetRevision : input.expectedRevisions?.[b.id];
      om.checkRevision(b, expectedRevisionOf({ expectedRevision: budgetRev }));
      if (!inRegime(b, tx.draft)) fail('FORBIDDEN_BY_RULE', 'Attribuez d’abord une enveloppe au projet : les parts des tâches s’y répartissent.');
      const fig = fundingFigures(tx.draft, b);
      // Parts après accord de la demande, au-delà du plafond : calculé par la base (fnVentilations).
      const over = taskFunding(tx.draft, fig, taskId).requestOverCeilingCents;
      if (over <= 0) {
        grantRequest(tx, b, x);
      } else {
        if (fig.pendingOverrun) fail('UNIQUENESS_VIOLATION', `Une demande de dépassement de ${fmt(fig.pendingOverrun.amountCents)}${fig.pendingOverrun.taskTitle ? ` pour « ${fig.pendingOverrun.taskTitle} »` : ''} attend déjà la décision du projet de vie : décidez-la d’abord.`, { pendingOverrun: pendingOf(tx.draft, fig), target: { kind: 'decisions' } });
        const overrun = newOverrun(tx, b, { taskId, requestId: x.id, reason: 'ventilation', amountCents: over, note: x.note, approve: false });
        socle.modules.financement.updateRequest(tx, x.id, { status: 'awaiting-life', overrunId: overrun.id });
      }
      return { requestId: id };
    });
    const state = socle.stateOf(ctx);
    return { request: requestView(state, socle.modules.financement.ownedRequest(state, id, ctx.userId)) };
  }

  function grantRequest(tx, b, x) {
    const taskId = x.requesterId;
    assertNoAccord(tx.draft, b, taskId);
    const now = today();
    socle.modules.financement.updateRequest(tx, x.id, { status: 'approved', decidedAt: now });
    syncTaskShareAndGauge(tx, socle, b, taskId, x.amountCents);
    om.update(tx, b, {});
  }

  /**
   * Réservation de moyens du projet, sans charge ni prélèvement. La première attribution
   * fixe la date à partir de laquelle les charges validées du projet comptent dans le budget de vie.
   */
  async function allocate(ctx, budgetId, input = {}) {
    await om.M_EXT_L_mutate('allocateProjectBudget', ctx, input, {
      kind: 'budget',
      target: (tx) => standardOf(tx.draft, tx.userId, budgetId),
      expectedRevision: true,
      fields: (tx, b) => {
        const env = ensureEnvelopeOfBudget(tx, socle, b);
        const cents = money('amount', input.amount);
        const fig = fundingFigures(tx.draft, b);
        const curSource = fundingSourceOf(b, tx.draft);
        const source = input.fundingSource === undefined ? curSource : oneOf('fundingSource', input.fundingSource, FUNDING_SOURCES);
        if (source !== curSource && fig.fundingSourceLocked) {
          fail('FORBIDDEN_BY_RULE', `L’enveloppe du projet « ${b.name} » a déjà servi à des règlements. Choisissez la source directement sur chaque nouveau mouvement.`, { field: 'fundingSource' });
        }
        const avecEtalement = 'spread' in input && input.spread !== undefined;
        if (avecEtalement && !socle.modules.financement.etalementActif(tx.draft)) {
          fail('FORBIDDEN_BY_RULE', 'L’étalement d’enveloppe sur plusieurs cycles n’est pas activé pour cette application (réglage financement.etalementActif).', { field: 'spread', parameter: 'financement.etalementActif' });
        }
        const cleDefaut = avecEtalement ? (periodOf(tx.draft, tx.userId, today())?.key ?? null) : null;
        const spreadPatch = diffEtalement(env, lireEtalement(input.spread, cents, env, cleDefaut));
        const spreadChange = Object.keys(spreadPatch).length > 0;
        if (fig.regime) {
          const billed = fig.billedOverrunCents;
          if (cents < billed) fail('FORBIDDEN_BY_RULE', `L’enveloppe ne peut pas descendre sous les dépassements déjà facturés (${fmt(billed)}).`, { field: 'amount' });
          const inchangee = cents === env.amountCents && source === curSource && !spreadChange;
          if (!inchangee) socle.modules.financement.patchEnvelope(tx, env.id, { amountCents: cents, fundingSource: source, ...spreadPatch });
          const apres = inchangee ? fig : fundingFigures(tx.draft, b);
          if (apres.guards.sharesOverCeilingCents > 0) fail('FORBIDDEN_BY_RULE', `Les parts des tâches (${fmt(apres.sharesCents)}) dépassent ${fmt(apres.ceilingCents)} : réduisez d’abord des parts, ou gardez une enveloppe d’au moins ${fmt(apres.guards.minAllocationForSharesCents)}.`, { field: 'amount', sharesCents: apres.sharesCents });
          if (apres.guards.paidOverCeilingCents > 0) fail('FORBIDDEN_BY_RULE', `Les dépenses déjà réglées sur l’enveloppe (${fmt(apres.paidCents)}) dépassent ${fmt(apres.ceilingCents)} : gardez une enveloppe d’au moins ${fmt(apres.guards.minAllocationForPaidCents)}.`, { field: 'amount', paidCents: apres.paidCents });
          if (inchangee) return false;
        } else {
          if (cents === 0) fail('FORBIDDEN_BY_RULE', `Une enveloppe de 0 € ne permettrait de régler aucune dépense du projet « ${b.name} » : indiquez le montant prévu, ou laissez le projet sans enveloppe tant qu’il n’a rien à payer.`, { field: 'amount' });
          socle.modules.financement.patchEnvelope(tx, env.id, { amountCents: cents, allocationDate: today(), fundingSource: source, ...spreadPatch });
          syncTasksGauges(tx, socle, budgetId, om.by(tx.draft, 'task', 'projectId', b.coreProjectId).map((t) => t.id));
        }
        return {};
      },
      apres: () => ({ budgetId }),
    });
    return { budgetId };
  }

  /** Part du budget du projet réservée à une tâche ; `amount: null` la retire. */
  async function setTaskShare(ctx, budgetId, taskId, input = {}) {
    let overrunCents = 0;
    await om.M_EXT_L_mutate('setTaskShare', ctx, input, {
      kind: 'budget',
      target: (tx) => standardOf(tx.draft, tx.userId, budgetId),
      expectedRevision: true,
      fields: (tx, b) => {
        const cents = money('amount', input.amount, { nullable: true });
        if (!inRegime(b, tx.draft) && cents !== null) fail('FORBIDDEN_BY_RULE', 'Attribuez d’abord une enveloppe à ce projet : les parts des tâches s’y répartissent.', { field: 'amount' });
        const t = taskOf(tx.draft, tx.userId, b, taskId);
        if (cents === taskAllocatedShareCentsOf(t)) return false;
        const fig = fundingFigures(tx.draft, b);
        if ((cents ?? 0) < (fig.byTask[taskId]?.paidCents ?? 0)) fail('FORBIDDEN_BY_RULE', 'La part ne peut pas être inférieure aux dépenses déjà réglées de la tâche.', { field: 'amount' });
        socle.modules.core.setTaskFinancials(tx, taskId, { allocatedShareCents: cents });
        const apres = fundingFigures(tx.draft, b);
        if (cents !== null && apres.guards.sharesOverCeilingCents > 0 && apres.sharesCents > fig.sharesCents) {
          if (input.authorizeOverrun !== true) overrunRefusal(b, fig, apres, taskId);
          overrunCents = apres.guards.sharesOverCeilingCents;
          newOverrun(tx, b, { taskId, reason: 'ventilation', amountCents: overrunCents, note: text('note', input.note, { max: 1000 }) || `Part de « ${t.title} » portée à ${fmt(cents)}.`, approve: true });
        }
        syncTaskShareAndGauge(tx, socle, b, taskId, cents);
        return {};
      },
      apres: () => ({ budgetId }),
    });
    return { budgetId, overrunCents };
  }

  /** Tâche terminée sans charge restant à régler : sa part non consommée revient à l'enveloppe. */
  async function releaseTaskShare(ctx, budgetId, taskId, input = {}) {
    let released = null;
    await om.M_EXT_L_mutate('releaseTaskShare', ctx, input, {
      kind: 'budget',
      target: (tx) => standardOf(tx.draft, tx.userId, budgetId),
      expectedRevision: true,
      fields: (tx, b) => {
        const t = taskOf(tx.draft, tx.userId, b, taskId);
        const f = taskFunding(tx.draft, fundingFigures(tx.draft, b), taskId);
        if (!estTacheTerminee(t.status)) fail('FORBIDDEN_BY_RULE', `« ${t.title} » n’est pas terminée : sa part reste réservée à ses dépenses.`, { taskId });
        if (f.openCents > 0) fail('FORBIDDEN_BY_RULE', `« ${t.title} » garde ${fmt(f.openCents)} de charges prévues non réglées : réglez-les ou retirez-les avant de rendre sa part.`, { taskId, openCents: f.openCents });
        if (!f.unusedCents) fail('FORBIDDEN_BY_RULE', `La part de « ${t.title} » est entièrement consommée : rien à rendre à l’enveloppe.`, { taskId });
        syncTaskShareAndGauge(tx, socle, b, taskId, f.paidCents || null);
        released = { releasedCents: f.unusedCents, shareCents: f.paidCents || null, taskTitle: t.title };
        return {};
      },
      apres: () => ({ budgetId }),
    });
    return { budgetId, ...released };
  }

  /** Calcul du budget restant des tâches d'un projet [P] : `mode`, `hourlyRate` et `essential`. */
  async function setTaskCost(ctx, budgetId, input = {}) {
    await om.M_EXT_L_mutate('setTaskCost', ctx, input, {
      kind: 'budget',
      target: (tx) => standardOf(tx.draft, tx.userId, budgetId),
      expectedRevision: true,
      fields: (tx, b) => {
        const env = ensureEnvelopeOfBudget(tx, socle, b);
        const patch = {};
        if ('mode' in input) patch.taskCostMode = oneOf('mode', input.mode, TASK_COST_MODES);
        if ('hourlyRate' in input) patch.hourlyRateCents = money('hourlyRate', input.hourlyRate, { nullable: true, positive: input.hourlyRate !== null && input.hourlyRate !== undefined && input.hourlyRate !== '' });
        if ('essential' in input) patch.essential = essentielDe(input.essential);
        if ('projectKind' in input) {
          const nature = oneOf('projectKind', input.projectKind, PROJECT_KINDS);
          if (nature === ETATS.natureProjet.investment && !socle.modules.financement.modeInvestissementActif(tx.draft)) {
            fail('FORBIDDEN_BY_RULE', 'Le mode investissement sur les projets n’est pas activé pour cette application (réglage financement.modeInvestissementActif).', { field: 'projectKind', parameter: 'financement.modeInvestissementActif' });
          }
          patch.projectKind = nature;
        }
        if (!Object.keys(patch).length) fail('VALIDATION', 'Rien à changer : donnez le mode, le taux horaire, la nature ou le choix essentiel.', { field: 'mode' });
        socle.modules.financement.patchEnvelope(tx, env.id, patch);
        return {};
      },
      apres: () => ({ budgetId }),
    });
    return { budgetId };
  }

  /** Retour d'une tâche vers le budget de vie (revenu ponctuel ou récurrent), porté par `M_envelope_returns`. */
  async function setTaskReturn(ctx, budgetId, taskId, input = {}) {
    const effects = [];
    await om.M_EXT_L_mutate('setTaskReturn', ctx, input, {
      kind: 'budget',
      target: (tx) => standardOf(tx.draft, tx.userId, budgetId),
      expectedRevision: true,
      fields: (tx, b) => {
        const t = taskOf(tx.draft, tx.userId, b, taskId);
        const env = ensureEnvelopeOfBudget(tx, socle, b);
        const current = returnsOf(tx.draft, b)[taskId] ?? null;
        const cents = money('amount', input.amount, { nullable: true, positive: input.amount !== null && input.amount !== undefined && input.amount !== '' });
        if (current?.entryId) fail('FORBIDDEN_BY_RULE', 'Ce retour est déjà enregistré dans le budget de vie : modifiez ou annulez le revenu depuis les entrées du budget de vie. Sa trace reste liée à la tâche pour éviter de le créer une seconde fois.', { field: 'amount', entryId: current.entryId });
        if (cents === null) {
          if (!current) return false;
          const existing = socle.modules.financement.returnsOf(tx.draft, env.id).find((x) => x.sourceType === 'task' && x.sourceId === taskId);
          if (existing && isActiveReturn(existing)) socle.modules.financement.cancelReturn(tx, existing.id, today());
          return {};
        }
        const saved = socle.modules.financement.upsertReturn(tx, env, {
          sourceType: 'task',
          sourceId: taskId,
          label: text('label', input.label, { max: 200 }) || `Retour · ${t.title}`,
          amountCents: cents,
          cadence: oneOf('cadence', input.cadence, RETURN_CADENCES, 'once'),
        });
        if (estTacheTerminee(t.status)) effects.push(triggerReturn(tx, socle, b, t, saved));
        return {};
      },
      apres: () => ({ budgetId }),
    });
    return { budgetId, effects };
  }

  /**
   * Règlement financé (`fund: true` sur un règlement) : la part initiale nécessaire (projet en mode strict) et le
   * dépassement éventuel de l'enveloppe sont accordés dans la même transaction, relus via `fnReglements` et `fnEnveloppes`.
   */
  function fundSettlement(tx, { budgetId, direction, realizedDate, accountingDate, taskId, reglementId }) {
    const b = om.get(tx.draft, 'budget', budgetId);
    const allocDate = allocationDateOf(tx.draft, b);
    if (direction !== ETATS.sens.charge || !PREDICATS_ETATS.estBudgetDeProjet(b?.role) || !inRegime(b, tx.draft) || (accountingDate ?? realizedDate) < allocDate) return;
    standardOf(tx.draft, tx.userId, budgetId);
    const task = taskId ? om.get(tx.draft, 'task', taskId) : null;
    if (taskFundingRequiredOf(tx.draft, b) && !(taskAllocatedShareCentsOf(task) > 0) && task?.projectId === b.coreProjectId) {
      const needed = reglementDe(tx.draft, reglementId).neededShareCents;
      socle.modules.core.setTaskFinancials(tx, taskId, { allocatedShareCents: needed });
      const depasse = fundingFigures(tx.draft, b).guards.sharesOverCeilingCents;
      if (depasse > 0) newOverrun(tx, b, { taskId, reason: 'ventilation', amountCents: depasse, note: 'Part initiale réservée lors de la validation du règlement.', approve: true });
    }
    const depasse = fundingFigures(tx.draft, b).guards.paidOverCeilingCents;
    if (depasse > 0) newOverrun(tx, b, { taskId: taskId ?? null, reason: 'reglement', amountCents: depasse, note: 'Règlement au-delà de l’enveloppe, autorisé en le validant.', approve: true });
  }

  /**
   * Builder pour une composition de l'application : un projet standard suit le financement par tâche,
   * avec son enveloppe `FN_envelopes` éventuelle (jamais 0 €).
   */
  function startTaskFunding(tx, b, cents, fundingSource = 'cycle') {
    if (cents === 0) fail('FORBIDDEN_BY_RULE', 'Une enveloppe de 0 € ne permettrait de régler aucune dépense : indiquez le montant prévu, ou laissez le montant vide pour attribuer l’enveloppe plus tard.', { field: 'amount' });
    const env = ensureEnvelopeOfBudget(tx, socle, b);
    socle.modules.financement.patchEnvelope(tx, env.id, {
      taskFundingRequired: true,
      fundingSource: oneOf('fundingSource', fundingSource, FUNDING_SOURCES),
      ...(cents === null ? {} : { amountCents: cents, allocationDate: today() }),
    }, { keepRevision: true });
  }

  const { requestOverrun, decideOverrun, billOverruns, abandonProject, resumeProject } = createProjectCommands(socle, { lifeBudgetOf, standardOf, taskOf, approval, grantRequest, newOverrun, noPendingOverrun });
  return { standardOf, taskOf, startTaskFunding, fundSettlement, requestTaskBudget, decideTaskBudget, allocate, setTaskShare, releaseTaskShare, setTaskCost, setTaskReturn, requestOverrun, decideOverrun, billOverruns, abandonProject, resumeProject };
}
