// Commandes du financement des projets — middleware Budget (niveau 2) : enveloppes, parts des tâches, demandes de
// montant, retours, règlements financés. Les dépassements et l'abandon sont dans `funding-project.mjs`.
import { fail } from '../../socle/errors.mjs';
import { today } from '../../socle/clock.mjs';
import { expectedRevisionOf, money, oneOf, text } from '../../socle/validation.mjs';
import { fmt, RETURN_CADENCES, TASK_COST_MODES, inRegime, FUNDING_SOURCES, fundingSourceOf, sharesOf, returnsOf, essentielDe, overrunsOf, overrunView, requestsOf, openRequest, isAbandoned, abandonedRefusal, requestView, fundingFigures, reglementDe } from './funding-rules.mjs';
import { taskFunding, pendingOf } from './funding.mjs';
import { createProjectCommands } from './funding-project.mjs';
import { triggerReturn } from './funding-extensions.mjs';
import {
  mirrorOpenRequestUpdate,
  mirrorOverrunCreate,
  mirrorPendingOverrunUpdate,
  mirrorRequestCreate,
  mirrorReturnSet,
  syncEnvelopeFromBudget,
  syncTaskShareAndGauge,
  syncTasksGauges,
} from './funding-fn-bridge.mjs';

/**
 * Commandes du financement des projets. Elles écrivent par Object Management et rendent l'essentiel (identifiants,
 * avertissement) : la lecture détaillée d'un projet reste celle de l'application.
 * @param socle        socle complet
 * @param lifeBudgetOf (state, userId) => Budget « Projet de vie » du user
 */
export function createFunding(socle, { lifeBudgetOf }) {
  const { om } = socle;

  /** Budget standard du user, enfant de son budget de vie. */
  function standardOf(state, userId, budgetId, { allowAbandoned = false } = {}) {
    const b = om.owned(state, 'budget', budgetId, userId);
    const life = lifeBudgetOf(state, userId);
    if (b.role === 'life' && b.id === life?.id) fail('FORBIDDEN_BY_RULE', 'Le budget de vie est non standard : ses ressources sont les entrées du cycle et il finance ses projets fils ; il ne reçoit ni enveloppe, ni part de tâche, ni dépassement.', { field: 'budgetId', budgetId, kind: 'life' });
    if (b.role !== 'standard' || b.parentBudgetId !== life?.id) fail('INCOMPATIBLE_REFERENCE', 'Ce Budget n’est pas un projet standard de votre budget de vie.', { field: 'budgetId', budgetId });
    if (!allowAbandoned && isAbandoned(b)) abandonedRefusal(b);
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
    const x = overrunsOf(state, b.id).find((o) => o.status === 'pending');
    if (!x) return;
    const pending = pendingOf(state, { pendingOverrun: overrunView(state, x) });
    fail('UNIQUENESS_VIOLATION', `Une demande de dépassement de ${fmt(pending.amountCents)}${pending.taskTitle ? ` pour « ${pending.taskTitle} »` : ''} attend déjà la décision du projet de vie : décidez-la d’abord.`, { budgetId: b.id, pendingOverrun: pending, target: { kind: 'decisions' } });
  }

  function newOverrun(tx, b, { taskId, reason, amountCents, note, approve, linkedTaskRequest = false }) {
    noPendingOverrun(tx.draft, b);
    const created = om.create(tx, 'projectOverrun', {
      budgetId: b.id,
      taskId,
      reason,
      amountCents,
      note,
      status: 'pending',
      requestedAt: today(),
      decidedAt: null,
      billingDate: null,
      periodKey: null,
      billedAt: null,
      ...(approve ? approval(tx.draft, tx.userId) : {}),
    });
    mirrorOverrunCreate(tx, socle, b, { taskId, reason, amountCents, note, approve, linkedTaskRequest });
    return created;
  }

  /**
   * Une tâche ne reçoit qu'un seul accord (règle de Roosevelt, 1/12/2026) : pour en changer le montant, on supprime
   * l'accord (part retirée) puis on en fait un nouveau. Ainsi chaque tâche n'a qu'une part, comptée une seule fois.
   */
  function assertNoAccord(state, b, taskId) {
    const current = sharesOf(b)[taskId];
    if (current === undefined || current === null) return;
    const title = state.tasks?.[taskId]?.title;
    fail('FORBIDDEN_BY_RULE', `${title ? `« ${title} »` : 'Cette tâche'} a déjà un accord de ${fmt(current)}. Une tâche ne reçoit qu’un seul accord : supprime d’abord cet accord, puis fais une nouvelle demande.`, { taskId, shareCents: current, code: 'ONE_ACCORD_PER_TASK' });
  }

  async function requestTaskBudget(ctx, budgetId, taskId, input = {}) {
    const r = await om.command('requestTaskBudget', ctx, input, (tx) => {
      const b = standardOf(tx.draft, tx.userId, budgetId);
      taskOf(tx.draft, tx.userId, b, taskId);
      if (requestsOf(tx.draft, b.id).some((x) => x.taskId === taskId && openRequest(x))) fail('UNIQUENESS_VIOLATION', 'Cette tâche a déjà une demande en attente.');
      assertNoAccord(tx.draft, b, taskId);
      const amountCents = money('amount', input.amount, { positive: true });
      const reqNote = text('note', input.note, { max: 1000 }) || null;
      const x = om.create(tx, 'taskBudgetRequest', { budgetId, taskId, amountCents, note: reqNote, status: 'pending', requestedAt: today(), decidedAt: null, overrunId: null });
      mirrorRequestCreate(tx, socle, b, { taskId, amountCents, note: reqNote });
      return { requestId: x.id };
    }, { creation: true });
    return { ...r, request: requestView(socle.stateOf(ctx), socle.stateOf(ctx).taskBudgetRequests[r.requestId]) };
  }

  /** Valider accorde la part, ou transmet le seul manque au budget du projet de vie, sans dépense. */
  async function decideTaskBudget(ctx, id, input = {}) {
    await om.command('decideTaskBudget', ctx, input, (tx) => {
      const x = om.owned(tx.draft, 'taskBudgetRequest', id, tx.userId);
      om.checkRevision(x, expectedRevisionOf(input));
      const b = standardOf(tx.draft, tx.userId, x.budgetId);
      taskOf(tx.draft, tx.userId, b, x.taskId);
      if (!openRequest(x)) fail('FORBIDDEN_BY_RULE', 'Cette demande est déjà traitée.');
      const decision = oneOf('decision', input.decision, ['approve', 'refuse', 'cancel']);
      if (decision !== 'approve') {
        const overrun = tx.draft.projectOverruns[x.overrunId];
        const now = today();
        if (overrun?.status === 'pending') {
          om.update(tx, overrun, { status: 'refused', decidedAt: now });
          mirrorPendingOverrunUpdate(tx, socle, b, { status: 'refused', decidedAt: now });
        }
        const nextStatus = decision === 'cancel' ? 'cancelled' : 'refused';
        om.update(tx, x, { status: nextStatus, decidedAt: now });
        mirrorOpenRequestUpdate(tx, socle, b, x.taskId, { status: nextStatus, decidedAt: now });
        return { requestId: id };
      }
      if (x.status !== 'pending') fail('FORBIDDEN_BY_RULE', 'Le budget du projet de vie doit d’abord décider du dépassement.');
      om.checkRevision(b, expectedRevisionOf({ expectedRevision: input.expectedBudgetRevision }));
      if (!inRegime(b)) fail('FORBIDDEN_BY_RULE', 'Attribuez d’abord une enveloppe au projet : les parts des tâches s’y répartissent.');
      const fig = fundingFigures(tx.draft, b);
      // Parts après accord de la demande, au-delà du plafond : calculé par la base (fnVentilations).
      const over = taskFunding(tx.draft, fig, x.taskId).requestOverCeilingCents;
      if (over <= 0) {
        grantRequest(tx, b, x);
      } else {
        if (fig.pendingOverrun) fail('UNIQUENESS_VIOLATION', `Une demande de dépassement de ${fmt(fig.pendingOverrun.amountCents)}${fig.pendingOverrun.taskTitle ? ` pour « ${fig.pendingOverrun.taskTitle} »` : ''} attend déjà la décision du projet de vie : décidez-la d’abord.`, { pendingOverrun: pendingOf(tx.draft, fig), target: { kind: 'decisions' } });
        const overrun = om.create(tx, 'projectOverrun', { budgetId: b.id, taskId: x.taskId, taskBudgetRequestId: x.id, reason: 'ventilation', amountCents: over, note: x.note, status: 'pending', requestedAt: today(), decidedAt: null, billingDate: null, periodKey: null, billedAt: null });
        const fnOverrun = mirrorOverrunCreate(tx, socle, b, { taskId: x.taskId, reason: 'ventilation', amountCents: over, note: x.note, approve: false, linkedTaskRequest: true });
        om.update(tx, x, { status: 'awaiting-life', overrunId: overrun.id });
        mirrorOpenRequestUpdate(tx, socle, b, x.taskId, { status: 'awaiting-life', overrunId: fnOverrun.id });
      }
      return { requestId: id };
    });
    return { request: requestView(socle.stateOf(ctx), socle.stateOf(ctx).taskBudgetRequests[id]) };
  }

  function grantRequest(tx, b, x) {
    // Un accord donné entre la demande et sa décision (part fixée sur la tâche) n'est jamais doublé.
    assertNoAccord(tx.draft, b, x.taskId);
    const now = today();
    om.update(tx, b, { taskSharesCents: { ...sharesOf(b), [x.taskId]: x.amountCents } });
    om.update(tx, x, { status: 'approved', decidedAt: now });
    mirrorOpenRequestUpdate(tx, socle, b, x.taskId, { status: 'approved', decidedAt: now });
    syncTaskShareAndGauge(tx, socle, b, x.taskId, x.amountCents);
  }


  /**
   * Réservation de moyens du projet, sans charge ni prélèvement. La première attribution
   * fixe la date à partir de laquelle les charges validées du projet comptent dans le budget de vie.
   */
  async function allocate(ctx, budgetId, input = {}) {
    await om.command('allocateProjectBudget', ctx, input, (tx) => {
      const b = standardOf(tx.draft, tx.userId, budgetId);
      om.checkRevision(b, expectedRevisionOf(input));
      const cents = money('amount', input.amount);
      const fig = fundingFigures(tx.draft, b);
      const source = input.fundingSource === undefined ? fundingSourceOf(b) : oneOf('fundingSource', input.fundingSource, FUNDING_SOURCES);
      // Changer de source déplacerait des dépenses déjà comptabilisées d'un cycle au patrimoine (ou l'inverse) : refusé.
      if (source !== fundingSourceOf(b) && fig.fundingSourceLocked) {
        fail('FORBIDDEN_BY_RULE', `L’enveloppe du projet « ${b.name} » a déjà servi à des règlements. Choisissez la source directement sur chaque nouveau mouvement.`, { field: 'fundingSource' });
      }
      if (fig.regime) {
        const billed = fig.billedOverrunCents;
        if (cents < billed) fail('FORBIDDEN_BY_RULE', `L’enveloppe ne peut pas descendre sous les dépassements déjà facturés (${fmt(billed)}).`, { field: 'amount' });
        const inchangee = cents === b.allocationCents && source === fundingSourceOf(b);
        if (!inchangee) {
          om.update(tx, b, { allocationCents: cents, fundingSource: source });
          syncEnvelopeFromBudget(tx, socle, om.get(tx.draft, 'budget', budgetId));
        }
        // Chiffres avec la nouvelle enveloppe, relus par la base (fnEnveloppes) : son plafond doit couvrir les parts et le réglé.
        const apres = inchangee ? fig : fundingFigures(tx.draft, om.get(tx.draft, 'budget', budgetId));
        if (apres.guards.sharesOverCeilingCents > 0) fail('FORBIDDEN_BY_RULE', `Les parts des tâches (${fmt(apres.sharesCents)}) dépassent ${fmt(apres.ceilingCents)} : réduisez d’abord des parts, ou gardez une enveloppe d’au moins ${fmt(apres.guards.minAllocationForSharesCents)}.`, { field: 'amount', sharesCents: apres.sharesCents });
        if (apres.guards.paidOverCeilingCents > 0) fail('FORBIDDEN_BY_RULE', `Les dépenses déjà réglées sur l’enveloppe (${fmt(apres.paidCents)}) dépassent ${fmt(apres.ceilingCents)} : gardez une enveloppe d’au moins ${fmt(apres.guards.minAllocationForPaidCents)}.`, { field: 'amount', paidCents: apres.paidCents });
        if (inchangee) {
          tx.unchanged = true;
          return {};
        }
      } else {
        if (cents === 0) fail('FORBIDDEN_BY_RULE', `Une enveloppe de 0 € ne permettrait de régler aucune dépense du projet « ${b.name} » : indiquez le montant prévu, ou laissez le projet sans enveloppe tant qu’il n’a rien à payer.`, { field: 'amount' });
        om.update(tx, b, { allocationCents: cents, allocationDate: today(), taskSharesCents: sharesOf(b), taskReturns: returnsOf(b), fundingSource: source });
        syncEnvelopeFromBudget(tx, socle, om.get(tx.draft, 'budget', budgetId));
        const taskIds = om.by(tx.draft, 'task', 'projectId', b.coreProjectId).map((t) => t.id);
        syncTasksGauges(tx, socle, budgetId, taskIds);
      }
      return { budgetId };
    });
    return { budgetId };
  }

  /**
   * Part du budget du projet réservée à une tâche ; `amount: null` la retire. Le budget du projet s'en trouve décrémenté.
   * `authorizeOverrun: true` : si la part dépasse l'enveloppe, le manque est autorisé en dépassement dans la même
   * écriture (le user pilote à la fois le projet et le projet de vie) ; sinon la commande le refuse.
   */
  async function setTaskShare(ctx, budgetId, taskId, input = {}) {
    let overrunCents = 0;
    await om.command('setTaskShare', ctx, input, (tx) => {
      const b = standardOf(tx.draft, tx.userId, budgetId);
      om.checkRevision(b, expectedRevisionOf(input));
      const cents = money('amount', input.amount, { nullable: true });
      // Supprimer un accord reste toujours possible (règle « un seul accord » : on supprime puis on redemande).
      if (!inRegime(b) && cents !== null) fail('FORBIDDEN_BY_RULE', 'Attribuez d’abord une enveloppe à ce projet : les parts des tâches s’y répartissent.', { field: 'amount' });
      const t = taskOf(tx.draft, tx.userId, b, taskId);
      const shares = { ...sharesOf(b) };
      if (cents === null) delete shares[taskId];
      else shares[taskId] = cents;
      if (cents === (sharesOf(b)[taskId] ?? null)) {
        tx.unchanged = true;
        return {};
      }
      const fig = fundingFigures(tx.draft, b);
      if ((cents ?? 0) < (fig.byTask[taskId]?.paidCents ?? 0)) fail('FORBIDDEN_BY_RULE', 'La part ne peut pas être inférieure aux dépenses déjà réglées de la tâche.', { field: 'amount' });
      om.update(tx, b, { taskSharesCents: shares });
      socle.modules.core.setTaskFinancials(tx, taskId, { allocatedShareCents: cents });
      // Parts relues par la base (fnEnveloppes) avec la nouvelle part sur MP_tasks : au-delà du plafond, et en hausse, il faut un dépassement.
      const apres = fundingFigures(tx.draft, om.get(tx.draft, 'budget', budgetId));
      if (cents !== null && apres.guards.sharesOverCeilingCents > 0 && apres.sharesCents > fig.sharesCents) {
        if (input.authorizeOverrun !== true) overrunRefusal(b, fig, apres, taskId);
        overrunCents = apres.guards.sharesOverCeilingCents;
        newOverrun(tx, b, { taskId, reason: 'ventilation', amountCents: overrunCents, note: text('note', input.note, { max: 1000 }) || `Part de « ${t.title} » portée à ${fmt(cents)}.`, approve: true });
      }
      syncTaskShareAndGauge(tx, socle, om.get(tx.draft, 'budget', budgetId), taskId, cents);
      return { budgetId };
    });
    return { budgetId, overrunCents };
  }

  /** Tâche terminée sans charge restant à régler : sa part non consommée revient à l'enveloppe. */
  async function releaseTaskShare(ctx, budgetId, taskId, input = {}) {
    let released = null;
    await om.command('releaseTaskShare', ctx, input, (tx) => {
      const b = standardOf(tx.draft, tx.userId, budgetId);
      om.checkRevision(b, expectedRevisionOf(input));
      const t = taskOf(tx.draft, tx.userId, b, taskId);
      const f = taskFunding(tx.draft, fundingFigures(tx.draft, b), taskId);
      if (t.status !== 'done') fail('FORBIDDEN_BY_RULE', `« ${t.title} » n’est pas terminée : sa part reste réservée à ses dépenses.`, { taskId });
      if (f.openCents > 0) fail('FORBIDDEN_BY_RULE', `« ${t.title} » garde ${fmt(f.openCents)} de charges prévues non réglées : réglez-les ou retirez-les avant de rendre sa part.`, { taskId, openCents: f.openCents });
      if (!f.unusedCents) fail('FORBIDDEN_BY_RULE', `La part de « ${t.title} » est entièrement consommée : rien à rendre à l’enveloppe.`, { taskId });
      const shares = { ...sharesOf(b) };
      if (f.paidCents) shares[taskId] = f.paidCents;
      else delete shares[taskId];
      om.update(tx, b, { taskSharesCents: shares });
      syncTaskShareAndGauge(tx, socle, b, taskId, f.paidCents || null);
      released = { releasedCents: f.unusedCents, shareCents: f.paidCents || null, taskTitle: t.title };
      return { budgetId };
    });
    return { budgetId, ...released };
  }

  /** Retour d'une tâche vers le budget de vie (revenu ponctuel ou récurrent), créé quand la tâche est terminée. */
  /**
   * Calcul du budget restant des tâches d'un projet [P] : `mode` (`time-left` : part × temps restant / temps prévu ;
   * `time-spent` : taux horaire × heures passées) et `hourlyRate` (euros par heure, le même pour toutes les tâches du
   * projet ; null l'efface), et `essential` (projet essentiel ou non, pour le classement des dépenses du budget).
   * Aucun flux financier : des réglages du projet.
   */
  async function setTaskCost(ctx, budgetId, input = {}) {
    await om.command('setTaskCost', ctx, input, (tx) => {
      const b = standardOf(tx.draft, tx.userId, budgetId);
      om.checkRevision(b, expectedRevisionOf(input));
      const patch = {};
      if ('mode' in input) patch.taskCostMode = oneOf('mode', input.mode, TASK_COST_MODES);
      if ('hourlyRate' in input) patch.hourlyRateCents = money('hourlyRate', input.hourlyRate, { nullable: true, positive: input.hourlyRate !== null && input.hourlyRate !== undefined && input.hourlyRate !== '' });
      // Projet essentiel ou non (classement des dépenses du budget, 4 familles) : non essentiel par défaut.
      if ('essential' in input) patch.essential = essentielDe(input.essential);
      if (!Object.keys(patch).length) fail('VALIDATION', 'Rien à changer : donnez le mode, le taux horaire ou le choix essentiel.', { field: 'mode' });
      om.update(tx, b, patch);
      syncEnvelopeFromBudget(tx, socle, om.get(tx.draft, 'budget', budgetId));
      return { budgetId };
    });
    return { budgetId };
  }

  async function setTaskReturn(ctx, budgetId, taskId, input = {}) {
    const effects = [];
    await om.command('setTaskReturn', ctx, input, (tx) => {
      const b = standardOf(tx.draft, tx.userId, budgetId);
      om.checkRevision(b, expectedRevisionOf(input));
      const t = taskOf(tx.draft, tx.userId, b, taskId);
      const returns = { ...returnsOf(b) };
      const current = returns[taskId] ?? null;
      const cents = money('amount', input.amount, { nullable: true, positive: input.amount !== null && input.amount !== undefined && input.amount !== '' });
      // Conserver la trace d'un retour déclenché : la retirer permettrait de créer un second revenu
      // en reconfigurant la même tâche, y compris après une simple réouverture.
      if (current?.entryId) fail('FORBIDDEN_BY_RULE', 'Ce retour est déjà enregistré dans le budget de vie : modifiez ou annulez le revenu depuis les entrées du budget de vie. Sa trace reste liée à la tâche pour éviter de le créer une seconde fois.', { field: 'amount', entryId: current.entryId });
      if (cents === null) {
        if (!current) {
          tx.unchanged = true;
          return {};
        }
        delete returns[taskId];
        om.update(tx, b, { taskReturns: returns });
        mirrorReturnSet(tx, socle, b, taskId, null);
        return { budgetId };
      }
      const ret = {
        label: text('label', input.label, { max: 200 }) || `Retour · ${t.title}`,
        amountCents: cents,
        cadence: oneOf('cadence', input.cadence, RETURN_CADENCES, 'once'),
        entryId: null,
        entryKind: null,
        triggeredAt: null,
      };
      returns[taskId] = ret;
      om.update(tx, b, { taskReturns: returns });
      mirrorReturnSet(tx, socle, b, taskId, ret);
      // Tâche déjà terminée : le retour est dû tout de suite.
      if (t.status === 'done') effects.push(triggerReturn(tx, socle, b, t, ret));
      return { budgetId };
    });
    return { budgetId, effects };
  }


  /**
   * Règlement financé (`fund: true` sur un règlement) : le user pilote le projet et le projet de vie. Juste après
   * l'écriture du règlement dans le brouillon (`reglementId`) et avant sa garde, la part de la tâche est portée au
   * nécessaire (projet en mode strict) et le dépassement de l'enveloppe éventuel est autorisé. Les montants sont relus
   * par la base (lectures `financementReglements` et `financement`), avec ce règlement. La garde `settlementGuard`
   * s'applique ensuite telle quelle.
   */
  function fundSettlement(tx, { budgetId, direction, realizedDate, accountingDate, taskId, reglementId }) {
    const current = () => om.get(tx.draft, 'budget', budgetId);
    let b = current();
    if (direction !== 'charge' || b?.role !== 'standard' || !inRegime(b) || (accountingDate ?? realizedDate) < b.allocationDate) return;
    standardOf(tx.draft, tx.userId, budgetId);
    // Autoriser un achat au-delà de sa part n'augmente jamais cette part : le négatif doit rester visible.
    if (b.taskFundingRequired && !(sharesOf(b)[taskId] > 0) && taskId && tx.draft.tasks[taskId]?.projectId === b.coreProjectId) {
      // Une décision explicite groupée peut réserver une part initiale avant le règlement, sans effet comptable propre.
      const needed = reglementDe(tx.draft, reglementId).neededShareCents;
      om.update(tx, b, { taskSharesCents: { ...sharesOf(b), [taskId]: needed } });
      socle.modules.core.setTaskFinancials(tx, taskId, { allocatedShareCents: needed });
      b = current();
      const depasse = fundingFigures(tx.draft, b).guards.sharesOverCeilingCents;
      if (depasse > 0) newOverrun(tx, b, { taskId, reason: 'ventilation', amountCents: depasse, note: 'Part initiale réservée lors de la validation du règlement.', approve: true });
      b = current();
    }
    const depasse = fundingFigures(tx.draft, b).guards.paidOverCeilingCents;
    if (depasse > 0) newOverrun(tx, b, { taskId: taskId ?? null, reason: 'reglement', amountCents: depasse, note: 'Règlement au-delà de l’enveloppe, autorisé en le validant.', approve: true });
  }

  /**
   * Builder pour une composition de l'application : un Budget standard créé pour un projet suit le financement par
   * tâche, avec son enveloppe éventuelle (jamais 0 €).
   */
  function startTaskFunding(tx, b, cents, fundingSource = 'cycle') {
    if (cents === 0) fail('FORBIDDEN_BY_RULE', 'Une enveloppe de 0 € ne permettrait de régler aucune dépense : indiquez le montant prévu, ou laissez le montant vide pour attribuer l’enveloppe plus tard.', { field: 'amount' });
    const updated = om.update(tx, b, { taskFundingRequired: true, taskSharesCents: {}, taskReturns: {}, fundingSource: oneOf('fundingSource', fundingSource, FUNDING_SOURCES), ...(cents === null ? {} : { allocationCents: cents, allocationDate: today() }) });
    syncEnvelopeFromBudget(tx, socle, updated);
  }

  const { requestOverrun, decideOverrun, billOverruns, abandonProject, resumeProject } = createProjectCommands(socle, { lifeBudgetOf, standardOf, taskOf, approval, grantRequest, newOverrun, noPendingOverrun });
  return { standardOf, taskOf, startTaskFunding, fundSettlement, requestTaskBudget, decideTaskBudget, allocate, setTaskShare, releaseTaskShare, setTaskCost, setTaskReturn, requestOverrun, decideOverrun, billOverruns, abandonProject, resumeProject };
}
