import { test } from 'node:test';
import assert from 'node:assert/strict';
import { at, camille, key, makeSocle, makeUser, rejects, TODAY } from './helpers.mjs';

const projects = (socle) => socle.modules['mon-projet-de-vie'].projects;
const detail = (socle, ctx, p) => projects(socle).projectDetail(ctx, p.coreProjectId);
async function task(socle, ctx, p, title = 'Travaux') {
  return projects(socle).createTask(ctx, { requestKey: key(), title, projectId: p?.coreProjectId, plannedHours: 12 });
}
async function request(socle, ctx, p, t, amount) {
  return (await projects(socle).requestTaskBudget(ctx, p.budgetId, t.task.id, { requestKey: key(), amount, note: 'Montant nécessaire' }))
    .request;
}
function decide(socle, ctx, p, r, decision = 'approve') {
  return projects(socle).decideTaskBudget(ctx, r.id, {
    decision,
    expectedRevision: r.revision,
    expectedBudgetRevision: detail(socle, ctx, p).budget.revision,
  });
}
async function project(socle, ctx, amount = 100) {
  return projects(socle).createProject(ctx, { requestKey: key(), title: 'Rénovation', description: 'Un projet de la vie', amount });
}
async function operation(socle, ctx, p, t, amount, extra = {}) {
  return socle.modules.budget.createOperation(ctx, {
    requestKey: key(),
    budgetId: p.budgetId,
    taskId: t?.task.id,
    direction: 'charge',
    label: 'Matériaux',
    amount,
    date: TODAY,
    costCenterRef: 'std:loisirs',
    status: 'realized',
    ...extra,
  });
}

test('BPM : création atomique et idempotente du couple projet/budget, sans créer un second projet de vie', async () => {
  const { socle, reload } = await makeSocle();
  const { ctx, bundle } = await camille(socle);
  const input = { requestKey: key(), title: 'Préparer un voyage', amount: null };
  const before = socle.state.revision;
  const [p, repeated] = await Promise.all([projects(socle).createProject(ctx, input), projects(socle).createProject(ctx, input)]);
  assert.equal(p.coreProjectId, repeated.coreProjectId);
  // Les deux appels partent ensemble : l'un crée, l'autre rejoue, dans un ordre que la base décide.
  assert.deepEqual([p.replayed, repeated.replayed].sort(), [false, true]);
  assert.equal(socle.state.revision, before + 1);
  assert.equal(p.detail.budget.regime, false);
  assert.equal(p.detail.tasks.length, 0, 'le projet peut être préparé avant ses tâches');
  assert.equal(socle.state.budgets[p.budgetId].parentBudgetId, bundle.budgetId);
  assert.equal(Object.values(socle.state.budgets).filter((b) => b.role === 'life').length, 1);
  const revision = socle.state.revision;
  await rejects(projects(socle).createProject(ctx, { requestKey: key(), title: 'Invalide', amount: -1 }), 'VALIDATION');
  assert.equal(socle.state.revision, revision, 'pas de projet orphelin lors d’un échec');
  assert.equal(
    Object.values(socle.state.coreProjects).some((p) => p.title === 'Invalide'),
    false,
  );
  const loaded = await reload();
  assert.equal(detail(loaded, ctx, p).budget.budgetId, p.budgetId);
});

test('BPM : préparer une tâche, la rattacher plus tard et financer ensuite le projet', async () => {
  const { socle } = await makeSocle();
  const { ctx, bundle } = await camille(socle);
  const t = await task(socle, ctx, null);
  const p = await project(socle, ctx, null);
  assert.equal(t.task.projectId, null);
  await rejects(
    projects(socle).createTask(ctx, { requestKey: key(), title: 'Sur le tronc', projectId: bundle.coreProjectId }),
    'INCOMPATIBLE_REFERENCE',
  );
  const attached = await socle.modules.core.attachTask(ctx, t.task.id, { expectedRevision: t.task.revision, projectId: p.coreProjectId });
  assert.equal(attached.task.id, t.task.id);
  assert.equal(attached.task.plannedHours, 12);
  const r = await request(socle, ctx, p, attached, 60);
  await rejects(decide(socle, ctx, p, r), 'FORBIDDEN_BY_RULE');
  const d = await projects(socle).allocate(ctx, p.budgetId, { amount: 100, expectedRevision: detail(socle, ctx, p).budget.revision });
  const approved = await decide(socle, ctx, p, r);
  assert.equal(approved.request.status, 'approved');
  assert.deepEqual([approved.detail.budget.sharesCents, approved.detail.budget.availableCents], [6000, 4000]);
  assert.equal(socle.modules['mon-projet-de-vie'].figure(ctx, 'bpm.charges').value, 0);
  assert.equal(d.budget.paidCents, 0);
});

test('demandes des tâches : idempotence, conflit de version, refus, annulation et garde de rattachement', async () => {
  const { socle, reload } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx);
  const t = await task(socle, ctx, p);
  const input = { requestKey: key(), amount: 75 };
  const r = await projects(socle).requestTaskBudget(ctx, p.budgetId, t.task.id, input);
  assert.equal((await projects(socle).requestTaskBudget(ctx, p.budgetId, t.task.id, input)).request.id, r.request.id);
  await rejects(request(socle, ctx, p, t, 90), 'UNIQUENESS_VIOLATION');
  await rejects(socle.modules.core.detachTask(ctx, t.task.id, { expectedRevision: t.task.revision }), 'FORBIDDEN_BY_RULE');
  await rejects(
    projects(socle).decideTaskBudget(ctx, r.request.id, {
      decision: 'approve',
      expectedRevision: 999,
      expectedBudgetRevision: p.detail.budget.revision,
    }),
    'STALE_VERSION',
  );
  assert.equal((await decide(socle, ctx, p, r.request, 'refuse')).request.status, 'refused');
  assert.equal(detail(socle, ctx, p).budget.sharesCents, 0);
  const next = await request(socle, ctx, p, t, 80);
  assert.equal((await decide(socle, ctx, p, next, 'cancel')).request.status, 'cancelled');
  const detached = await socle.modules.core.detachTask(ctx, t.task.id, { expectedRevision: t.task.revision });
  assert.equal(detached.task.projectId, null);
  const loaded = await reload();
  assert.deepEqual(new Set(detail(loaded, ctx, p).requests.map((r) => r.status)), new Set(['refused', 'cancelled']));
});

test('budget épuisé : seul le manque est soumis au parent ; son accord accorde la part et survit au redémarrage', async () => {
  const { socle, reload } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx);
  const t = await task(socle, ctx, p);
  const r = await request(socle, ctx, p, t, 150);
  const waiting = await decide(socle, ctx, p, r);
  assert.equal(waiting.request.status, 'awaiting-life');
  assert.equal(waiting.detail.budget.sharesCents, 0);
  const overrun = waiting.detail.budget.pendingOverrun;
  assert.equal(overrun.amountCents, 5000);
  assert.equal(overrun.taskBudgetRequestId, r.id);
  const loaded = await reload();
  await projects(loaded).decideOverrun(ctx, overrun.id, { decision: 'approve', expectedRevision: overrun.revision });
  const d = detail(loaded, ctx, p);
  assert.deepEqual(
    [d.requests[0].status, d.budget.sharesCents, d.budget.ceilingCents, d.budget.state],
    ['approved', 15000, 15000, 'deficit'],
  );
  assert.equal(loaded.modules['mon-projet-de-vie'].figure(ctx, 'bpm.charges').value, 0, 'autoriser un dépassement ne dépense rien');
  await operation(loaded, ctx, p, t, 140);
  assert.equal(loaded.modules['mon-projet-de-vie'].figure(ctx, 'bpm.charges').value, 140);
  assert.deepEqual([detail(loaded, ctx, p).budget.remainingCents, detail(loaded, ctx, p).budget.periodPaidCents], [1000, 14000]);
  await at('2026-11-30', async () => {
    await projects(loaded).billOverruns(ctx, {});
    assert.equal(detail(loaded, ctx, p).budget.allocationCents, 15000);
    assert.equal(detail(loaded, ctx, p).budget.approvedOverrunCents, 0);
    assert.equal(loaded.modules['mon-projet-de-vie'].figure(ctx, 'bpm.charges').value, 140, 'la facturation ne compte pas deux fois le règlement');
    assert.equal(detail(loaded, ctx, p).checks.find((c) => c.code === 'paid-ceiling').level, 'ok');
    assert.equal(detail(loaded, ctx, p).checks.find((c) => c.code === 'period-reconciliation').level, 'ok');
  });
});

test('dépassement refusé ou annulé : aucune part accordée, aucune autorisation laissée ouverte', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx);
  const t = await task(socle, ctx, p);
  const r = await request(socle, ctx, p, t, 120);
  const waiting = await decide(socle, ctx, p, r);
  const o = waiting.detail.budget.pendingOverrun;
  await projects(socle).decideOverrun(ctx, o.id, { decision: 'refuse', expectedRevision: o.revision });
  assert.equal(detail(socle, ctx, p).requests[0].status, 'refused');
  assert.equal(detail(socle, ctx, p).budget.sharesCents, 0);
  const next = await request(socle, ctx, p, t, 130);
  const second = await decide(socle, ctx, p, next);
  await decide(socle, ctx, p, second.request, 'cancel');
  assert.equal(detail(socle, ctx, p).budget.pendingOverrun, null);
  assert.equal(socle.state.envelopeOverruns[second.request.overrunId].status, 'refused');
});

test('demandes concurrentes : jamais de surventilation silencieuse', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx);
  const a = await task(socle, ctx, p, 'A');
  const b = await task(socle, ctx, p, 'B');
  const ra = await request(socle, ctx, p, a, 80);
  const rb = await request(socle, ctx, p, b, 80);
  const staleBudgetRevision = detail(socle, ctx, p).budget.revision;
  await decide(socle, ctx, p, ra);
  await rejects(
    projects(socle).decideTaskBudget(ctx, rb.id, {
      decision: 'approve',
      expectedRevision: rb.revision,
      expectedBudgetRevision: staleBudgetRevision,
    }),
    'STALE_VERSION',
  );
  const second = await decide(socle, ctx, p, rb);
  assert.equal(second.request.status, 'awaiting-life');
  assert.equal(second.detail.budget.pendingOverrun.amountCents, 6000);
  assert.equal(second.detail.budget.sharesCents, 8000);
});

test('validation tardive du parent : une ventilation modifiée laisse la demande à réexaminer', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx);
  const a = await task(socle, ctx, p, 'A');
  const b = await task(socle, ctx, p, 'B');
  const ra = await request(socle, ctx, p, a, 150);
  const waiting = await decide(socle, ctx, p, ra);
  const rb = await request(socle, ctx, p, b, 50);
  await decide(socle, ctx, p, rb);
  const o = waiting.detail.budget.pendingOverrun;
  await projects(socle).decideOverrun(ctx, o.id, { decision: 'approve', expectedRevision: o.revision });
  const d = detail(socle, ctx, p);
  assert.equal(d.requests.find((r) => r.id === ra.id).status, 'pending');
  assert.equal(d.budget.sharesCents, 5000);
  assert.equal(d.budget.ceilingCents, 15000);
});

test('validation tardive : l’accord explique pourquoi la demande revient au projet', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx);
  const a = await task(socle, ctx, p, 'A');
  const b = await task(socle, ctx, p, 'B');
  const waiting = await decide(socle, ctx, p, await request(socle, ctx, p, a, 150));
  await decide(socle, ctx, p, await request(socle, ctx, p, b, 60));
  const o = waiting.detail.budget.pendingOverrun;
  const r = await projects(socle).decideOverrun(ctx, o.id, { decision: 'approve', expectedRevision: o.revision });
  assert.match(r.notice, /Dépassement de 50,00 € autorisé/);
  assert.match(r.notice, /« A » demanderait encore 60,00 €/);
});

test('enveloppe de 0 € refusée à l’attribution ; tâche terminée : part inutilisée signalée, facturation datée en clair', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  await rejects(projects(socle).createProject(ctx, { requestKey: key(), title: 'Vide', amount: 0 }), 'FORBIDDEN_BY_RULE');
  const p = await projects(socle).createProject(ctx, { requestKey: key(), title: 'Plus tard', amount: null });
  await rejects(projects(socle).allocate(ctx, p.budgetId, { amount: 0, expectedRevision: detail(socle, ctx, p).budget.revision }), 'FORBIDDEN_BY_RULE');
  await projects(socle).allocate(ctx, p.budgetId, { amount: 100, expectedRevision: detail(socle, ctx, p).budget.revision });
  const t = await task(socle, ctx, p);
  await projects(socle).setTaskShare(ctx, p.budgetId, t.task.id, { amount: 60, expectedRevision: detail(socle, ctx, p).budget.revision });
  await operation(socle, ctx, p, t, 40);
  await socle.modules.core.changeTaskStatus(ctx, t.task.id, { status: 'done', expectedRevision: socle.state.tasks[t.task.id].revision });
  const checks = detail(socle, ctx, p).checks.filter((c) => c.taskId === t.task.id);
  assert.deepEqual(checks.map((c) => c.code), ['done-unused']);
  assert.match(checks[0].message, /20,00 € de sa part n’ont pas servi ; « Rendre à l’enveloppe » ramène sa part à 40,00 €/);
  const card = detail(socle, ctx, p).tasks.find((x) => x.task.id === t.task.id).budget;
  assert.equal(card.unusedCents, 2000);
  assert.equal(card.openCents, 0);
  const released = await projects(socle).releaseTaskShare(ctx, p.budgetId, t.task.id, { expectedRevision: detail(socle, ctx, p).budget.revision });
  assert.deepEqual(released.released, { releasedCents: 2000, shareCents: 4000, taskTitle: 'Travaux' });
  assert.equal(released.budget.sharesCents, 4000);
  await rejects(projects(socle).releaseTaskShare(ctx, p.budgetId, t.task.id, { expectedRevision: detail(socle, ctx, p).budget.revision }), 'FORBIDDEN_BY_RULE');
  // Projet en régime : ramener l'enveloppe à 0 reste soumis aux parts et au réglé.
  await rejects(projects(socle).allocate(ctx, p.budgetId, { amount: 0, expectedRevision: detail(socle, ctx, p).budget.revision }), 'FORBIDDEN_BY_RULE');
  await projects(socle).requestOverrun(ctx, p.budgetId, { requestKey: key(), reason: 'ventilation', amount: 10 }).then((x) =>
    projects(socle).decideOverrun(ctx, x.overrunId, { decision: 'approve', expectedRevision: x.overrun.revision }),
  );
  await assert.rejects(projects(socle).billOverruns(ctx, { requestKey: key(), budgetId: p.budgetId }), (e) => /fin du cycle, le \d{1,2} [a-zéû.]+ \d{4}/.test(e.message));
});

test('règlements : part obligatoire dans les nouveaux projets et refus des baisses sous le consommé', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx);
  const t = await task(socle, ctx, p);
  await rejects(operation(socle, ctx, p, t, 20), 'FORBIDDEN_BY_RULE');
  // Sans tâche, une dépense de projet est refusée dès la saisie : elle se fait depuis une tâche.
  await rejects(operation(socle, ctx, p, null, 20), 'VALIDATION');
  await decide(socle, ctx, p, await request(socle, ctx, p, t, 60));
  const paid = await operation(socle, ctx, p, t, 40);
  const unfunded = await task(socle, ctx, p, 'Autre tâche sans part');
  await rejects(
    socle.modules.budget.updateOperation(ctx, paid.operation.id, { expectedRevision: paid.operation.revision, taskId: unfunded.task.id }),
    'FORBIDDEN_BY_RULE',
  );
  assert.equal(socle.state.operations[paid.operation.id].taskId, t.task.id);
  await rejects(operation(socle, ctx, p, t, 30), 'FORBIDDEN_BY_RULE');
  await rejects(
    projects(socle).setTaskShare(ctx, p.budgetId, t.task.id, { amount: 30, expectedRevision: detail(socle, ctx, p).budget.revision }),
    'FORBIDDEN_BY_RULE',
  );
  await rejects(
    projects(socle).allocate(ctx, p.budgetId, { amount: 30, expectedRevision: detail(socle, ctx, p).budget.revision }),
    'FORBIDDEN_BY_RULE',
  );
  assert.equal(detail(socle, ctx, p).budget.paidCents, 4000);
});

test('occurrence annulée : la nouvelle réalisation contrôle la tâche conservée par l’opération', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx, 200);
  const a = await task(socle, ctx, p, 'Tâche initiale');
  const b = await task(socle, ctx, p, 'Nouvelle tâche de la récurrence');
  await decide(socle, ctx, p, await request(socle, ctx, p, a, 50));
  await decide(socle, ctx, p, await request(socle, ctx, p, b, 100));
  const budget = socle.modules.budget;
  const { recurrence } = await budget.createRecurrence(ctx, {
    requestKey: key(), budgetId: p.budgetId, taskId: a.task.id,
    direction: 'charge', label: 'Matériaux récurrents', amount: 40,
    cadence: 'monthly', firstDate: TODAY, costCenterRef: 'std:loisirs',
  });
  const paid = await budget.settleOccurrence(ctx, recurrence.id, { requestKey: key(), occurrenceDate: TODAY });
  const cancelled = await budget.cancelRealization(ctx, paid.operation.id, { expectedRevision: paid.operation.revision });
  await budget.updateRecurrence(ctx, recurrence.id, { expectedRevision: recurrence.revision, taskId: b.task.id });

  // L’opération matérialisée conserve sa tâche ; la part de B ne doit pas financer un règlement imputé à A.
  await rejects(budget.settleOccurrence(ctx, recurrence.id, {
    requestKey: key(), occurrenceDate: TODAY, realizedAmount: 80,
  }), 'FORBIDDEN_BY_RULE');
  assert.equal(socle.state.operations[paid.operation.id].revision, cancelled.operation.revision);
  assert.equal(detail(socle, ctx, p).budget.paidCents, 0);
  const settled = await budget.settleOccurrence(ctx, recurrence.id, {
    requestKey: key(), occurrenceDate: TODAY, realizedAmount: 40,
  });
  assert.equal(settled.operation.id, paid.operation.id);
  assert.equal(settled.operation.taskId, a.task.id);
  const figures = detail(socle, ctx, p).budget;
  assert.equal(figures.byTask[a.task.id].paidCents, 4000);
  assert.equal(figures.byTask[b.task.id]?.paidCents ?? 0, 0);
});

test('occurrence annulée : le sens de l’opération contrôle le financement de la nouvelle réalisation', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx, 200);
  const t = await task(socle, ctx, p);
  const budget = socle.modules.budget;
  const { recurrence } = await budget.createRecurrence(ctx, {
    requestKey: key(), budgetId: p.budgetId, taskId: t.task.id,
    direction: 'income', label: 'Retour récurrent', amount: 40,
    cadence: 'monthly', firstDate: TODAY, costCenterRef: 'std:autresRevenus',
  });
  const paid = await budget.settleOccurrence(ctx, recurrence.id, { requestKey: key(), occurrenceDate: TODAY });
  const cancelled = await budget.cancelRealization(ctx, paid.operation.id, { expectedRevision: paid.operation.revision });
  await budget.updateOperation(ctx, paid.operation.id, {
    expectedRevision: cancelled.operation.revision, direction: 'charge', costCenterRef: 'std:loisirs',
  });
  await rejects(budget.settleOccurrence(ctx, recurrence.id, {
    requestKey: key(), occurrenceDate: TODAY,
  }), 'FORBIDDEN_BY_RULE');
  assert.equal(detail(socle, ctx, p).budget.paidCents, 0);
  await decide(socle, ctx, p, await request(socle, ctx, p, t, 50));
  const settled = await budget.settleOccurrence(ctx, recurrence.id, { requestKey: key(), occurrenceDate: TODAY });
  assert.equal(settled.operation.direction, 'charge');
  assert.equal(detail(socle, ctx, p).budget.byTask[t.task.id].paidCents, 4000);
});

test('consommation au temps : même pourcentage de la part, règlements réels distincts et temps inconnu conservé', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx, 1000);
  const t = await task(socle, ctx, p);
  await decide(socle, ctx, p, await request(socle, ctx, p, t, 500));
  const updated = await socle.modules.core.updateTask(ctx, t.task.id, { expectedRevision: t.task.revision, plannedHours: 10, spentHours: 6 });
  const projection = detail(socle, ctx, p).tasks[0].budget;
  assert.deepEqual([projection.timeConsumptionPercent, projection.timeConsumedCents, projection.timeRemainingCents], [60, 30000, 20000]);
  assert.equal(projection.paidCents, 0);
  assert.equal(socle.modules['mon-projet-de-vie'].figure(ctx, 'bpm.charges').value, 0, 'la saisie de temps ne crée pas de dépense');
  const over = await socle.modules.core.updateTask(ctx, t.task.id, { expectedRevision: updated.task.revision, spentHours: 12 });
  assert.equal(detail(socle, ctx, p).tasks[0].budget.timeRemainingCents, -10000, 'le dépassement de temps reste visible');
  await socle.modules.core.updateTask(ctx, t.task.id, { expectedRevision: over.task.revision, plannedHours: null });
  assert.equal(detail(socle, ctx, p).tasks[0].budget.timeConsumedCents, null, 'pas de faux zéro sans estimation');
});

test('isolation : aucun projet, tâche ou demande d’un autre utilisateur ne peut être utilisé', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const { ctx: other } = await makeUser(socle);
  const p = await project(socle, ctx);
  const t = await task(socle, ctx, p);
  const r = await request(socle, ctx, p, t, 60);
  // Partitions par user : le projet d'un autre user n'existe pas pour celui-ci, il n'est pas un projet de la vie à choisir.
  await rejects(projects(socle).createTask(other, { requestKey: key(), title: 'Intrusion', projectId: p.coreProjectId }), 'INCOMPATIBLE_REFERENCE');
  await rejects(projects(socle).requestTaskBudget(other, p.budgetId, t.task.id, { requestKey: key(), amount: 80 }), 'NOT_FOUND');
  await rejects(projects(socle).decideTaskBudget(other, r.id, { decision: 'approve', expectedRevision: r.revision }), 'NOT_FOUND');
  assert.equal(JSON.stringify(projects(socle).overview(other)).includes(r.id), false);
  const checks = socle.inspector.checks(socle.state).filter((c) => c.result === 'failed');
  assert.deepEqual(checks, []);
});

test('gestes en une écriture : part avec dépassement autorisé, dépassement demandé et autorisé, part rendue refusée si la tâche n’est pas terminée', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx);
  const a = await task(socle, ctx, p, 'A');
  const b = await task(socle, ctx, p, 'B');
  const rev = () => detail(socle, ctx, p).budget.revision;
  // Sans autorisation, la part au-delà de l'enveloppe est refusée et rien n'est écrit.
  await rejects(projects(socle).setTaskShare(ctx, p.budgetId, a.task.id, { amount: 130, expectedRevision: rev() }), 'OVERRUN_AUTHORIZATION_REQUIRED');
  assert.equal(detail(socle, ctx, p).overruns.length, 0);
  const granted = await projects(socle).setTaskShare(ctx, p.budgetId, a.task.id, { amount: 130, expectedRevision: rev(), authorizeOverrun: true });
  assert.equal(granted.overrunCents, 3000);
  assert.equal(granted.budget.sharesCents, 13000);
  assert.equal(granted.budget.ceilingCents, 13000);
  assert.equal(granted.budget.state, 'deficit');
  const o = granted.overruns.find((x) => x.taskId === a.task.id);
  assert.equal(o.status, 'approved');
  assert.match(o.note, /Part de « A » portée à 130,00 €/);
  // Demander et autoriser d'un geste : le plafond monte, aucune décision ne reste en attente.
  const authorized = await projects(socle).requestOverrun(ctx, p.budgetId, { requestKey: key(), taskId: b.task.id, reason: 'reglement', amount: 20, approve: true });
  assert.equal(authorized.overrun.status, 'approved');
  assert.equal(authorized.detail.budget.ceilingCents, 15000);
  assert.equal(authorized.detail.budget.pendingOverrun, null);
  // Une demande en attente bloque l'autorisation directe d'un autre dépassement.
  await projects(socle).requestOverrun(ctx, p.budgetId, { requestKey: key(), reason: 'ventilation', amount: 5 });
  await rejects(projects(socle).setTaskShare(ctx, p.budgetId, b.task.id, { amount: 100, expectedRevision: rev(), authorizeOverrun: true }), 'UNIQUENESS_VIOLATION');
  await rejects(projects(socle).releaseTaskShare(ctx, p.budgetId, a.task.id, { expectedRevision: rev() }), 'FORBIDDEN_BY_RULE');
});

test('règlement financé : dépassement explicite sans augmenter la part initiale', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx);
  const t = await task(socle, ctx, p);
  await assert.rejects(operation(socle, ctx, p, t, 30), (e) => e.details?.reason === 'task-share');
  await projects(socle).setTaskShare(ctx,p.budgetId,t.task.id,{amount:100,expectedRevision:socle.state.budgets[p.budgetId].revision});
  await operation(socle, ctx, p, t, 30);
  await assert.rejects(operation(socle, ctx, p, t, 95), (e) => e.details?.reason === 'task-share');
  await operation(socle, ctx, p, t, 95, { fund: true });
  const d = detail(socle, ctx, p);
  assert.equal(d.budget.shares[t.task.id], 10000);
  assert.equal(d.budget.ceilingCents, 12500);
  assert.equal(d.budget.paidCents, 12500);
  assert.deepEqual([d.tasks[0].budget.remainingCents,d.tasks[0].budget.timeConsumptionPercent,d.tasks[0].budget.timeRemainingPct],[10000,0,100], 'le reste ne suit que le temps');
  assert.equal(d.tasks[0].budget.cashRemainingCents, -2500, 'le dépassement d’achat reste visible à part');
  assert.equal(d.tasks[0].task.spentHours,0, 'les achats ne remplacent pas les heures réellement saisies');
  assert.deepEqual(d.overruns.map((o) => [o.status, o.reason, o.amountCents]), [['approved', 'reglement', 2500]]);
});

test('règlement financé : réservation initiale groupée sans dépense supplémentaire', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx);
  const t = await task(socle, ctx, p);
  await operation(socle, ctx, p, t, 30, {fund:true});
  const d=detail(socle,ctx,p);
  assert.equal(d.budget.shares[t.task.id],3000);
  assert.equal(d.budget.paidCents,3000);
  assert.equal(socle.modules['mon-projet-de-vie'].figure(ctx,'bpm.charges').value,30);
  assert.equal(Object.values(socle.state.operations).filter(o=>o.budgetId===p.budgetId).length,1);
});

test('un seul accord par tâche : un deuxième accord est refusé, on supprime l’accord puis on en refait un ; Bilans compte la part une fois', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx, 300);
  const t = await task(socle, ctx, p);
  const r1 = await request(socle, ctx, p, t, 100);
  await decide(socle, ctx, p, r1);
  assert.equal(socle.state.tasks[t.task.id].allocatedShareCents, 10000);
  // Deuxième demande sur une tâche qui a déjà un accord : refusée avec un message clair.
  const err = await projects(socle).requestTaskBudget(ctx, p.budgetId, t.task.id, { requestKey: key(), amount: 150 }).then(() => null, (e) => e);
  assert.equal(err?.code, 'FORBIDDEN_BY_RULE');
  assert.equal(err.details?.code, 'ONE_ACCORD_PER_TASK');
  assert.match(err.message, /un seul accord/);
  // Le bon geste : supprimer l'accord (part retirée), puis faire une nouvelle demande.
  await projects(socle).setTaskShare(ctx, p.budgetId, t.task.id, { amount: null, expectedRevision: detail(socle, ctx, p).budget.revision });
  assert.equal(socle.state.tasks[t.task.id].allocatedShareCents, null);
  const r2 = await request(socle, ctx, p, t, 150);
  await decide(socle, ctx, p, r2);
  assert.equal(socle.state.tasks[t.task.id].allocatedShareCents, 15000, 'la part est celle du nouvel accord');
  // Deux demandes approuvées dans le cycle, mais une seule part : Bilans compte 150 €, pas 250 €.
  const d = socle.modules['mon-projet-de-vie'].bilans.detail(ctx, 'current').bilan.decisions;
  assert.equal(d.sharesGranted, 1);
  assert.equal(d.sharesGrantedCents, 15000);
});

test('un seul accord par tâche : une demande en attente ne peut plus être accordée si la tâche a reçu une part entre-temps', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const p = await project(socle, ctx, 300);
  const t = await task(socle, ctx, p);
  const r = await request(socle, ctx, p, t, 100);
  await projects(socle).setTaskShare(ctx, p.budgetId, t.task.id, { amount: 50, expectedRevision: detail(socle, ctx, p).budget.revision });
  const fresh = Object.values(socle.state.envelopeRequests).find((x) => x.id === r.id);
  await rejects(decide(socle, ctx, p, fresh), 'FORBIDDEN_BY_RULE');
  assert.equal(socle.state.tasks[t.task.id].allocatedShareCents, 5000);
});
