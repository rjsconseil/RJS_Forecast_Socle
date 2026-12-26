// Jalon F4 — Raccordement vivant des spécialisations « Projets de la vie » & « Projet de vie » sur le middleware
// transverse Financement (`FN_`) et le moteur SQL `PROC_FN_*` :
//   1. Cycle de vie 1-à-1 projet ↔ enveloppe (hors racine Projet de vie), dès la révision 1.
//   2. Descente en direct de `envelopeId`/`envelopeAmountCents` sur `MP_core_projects` et de
//      `allocatedShareCents`/`effectiveSpentCents`/`budgetGaugeCents` (négative sans limite) sur `MP_tasks`.
//   3. Cohérence bidirectionnelle entre `/api/financement/*` et les commandes BPM/Budget, avec `financementPeriod`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSocle, camille, key, sqlEssai } from './helpers.mjs';

test('FN_ F4 · cycle 1-à-1 projet ↔ enveloppe, descente jauge négative en direct et synchronisation bidirectionnelle', async (t) => {
  const { socle, pgUrl } = await makeSocle();
  t.after(() => socle.close());
  const { ctx, bundle } = await camille(socle);

  // 1. Le catalogue Financement découvre la cible `coreProject` fournie par Budget.
  const targets = socle.modules.financement.listTargets();
  const cpTarget = targets.find((x) => x.targetType === 'coreProject');
  assert.ok(cpTarget, 'adaptateur coreProject enregistré');
  assert.equal(cpTarget.capabilities.syncEnvelope, true);
  assert.equal(cpTarget.capabilities.onRequestApproved, true);
  assert.equal(cpTarget.capabilities.onReturnTriggered, true);

  // 2. La racine « Projet de vie » ne reçoit PAS d'enveloppe (`envelopeId: null`).
  const lifeRoot = socle.state.coreProjects[bundle.coreProjectId];
  assert.equal(lifeRoot.envelopeId ?? null, null);
  assert.equal(lifeRoot.envelopeAmountCents ?? null, null);

  // 3. Un projet libre créé dans le noyau reçoit son enveloppe dès la révision 1, puis l'adoption la rattache au financeur.
  const freePrj = await socle.modules.core.createCoreProject(ctx, { requestKey: key(), title: 'Projet libre' });
  assert.equal(freePrj.project.revision, 1);
  assert.ok(freePrj.project.envelopeId, 'un projet libre reçoit automatiquement son enveloppe M_envelopes');
  assert.equal(freePrj.project.envelopeAmountCents, null);
  const freeEnvBefore = await socle.store.within(ctx.userId, () => socle.modules.financement.readEnvelope(ctx, freePrj.project.envelopeId), { screens: '/api/financement' });
  assert.equal(freeEnvBefore.target.projectId, freePrj.project.id);
  assert.equal(freeEnvBefore.target.budgetId, null);
  assert.equal(freeEnvBefore.envelope.funderId, null);

  const adopted = await socle.modules['mon-projet-de-vie'].projects.adoptProject(ctx, { requestKey: key(), coreProjectId: freePrj.project.id });
  assert.equal(socle.state.coreProjects[freePrj.project.id].envelopeId, freePrj.project.envelopeId, 'adoption conserve la même enveloppe');
  const freeEnvAfter = await socle.store.within(ctx.userId, () => socle.modules.financement.readEnvelope(ctx, freePrj.project.envelopeId), { screens: '/api/financement' });
  assert.equal(freeEnvAfter.envelope.funderType, 'budget');
  assert.equal(freeEnvAfter.envelope.funderId, bundle.budgetId);
  assert.equal(freeEnvAfter.target.budgetId, adopted.budgetId);

  // 4. Un Projet de la vie créé via BPM naît avec son enveloppe, son montant et ses réglages en révision 1.
  const created = await socle.modules['mon-projet-de-vie'].projects.createProject(ctx, {
    requestKey: key(),
    title: 'Atelier bois',
    amount: 1200,
    fundingSource: 'cycle',
    taskCostMode: 'time-spent',
    hourlyRate: 40,
    essential: true,
  });
  const prjId = created.coreProjectId;
  const budId = created.budgetId;
  const prj = socle.state.coreProjects[prjId];
  assert.equal(prj.revision, 1);
  assert.ok(prj.envelopeId);
  assert.equal(prj.envelopeAmountCents, 120000);
  assert.equal(created.detail.budget.envelopeId, prj.envelopeId);

  const envId = prj.envelopeId;
  const envRow = socle.state.envelopes[envId];
  assert.equal(envRow.targetType, 'coreProject');
  assert.equal(envRow.amountCents, 120000);
  assert.equal(envRow.rules.taskCostMode, 'time-spent');
  assert.equal(envRow.rules.hourlyRateCents, 4000);
  assert.equal(envRow.rules.essential, true);

  // 5. Deux tâches : ventilation 500 € sur T1, dépenses effectives 300 € puis +450 € (jauge NÉGATIVE -250 € !),
  //    remboursement 100 € (-150 €), annulation puis transfert vers T2 → jauges synchronisées en direct.
  const t1 = await socle.modules['mon-projet-de-vie'].projects.createTask(ctx, { requestKey: key(), projectId: prjId, title: 'Établi' });
  const t2 = await socle.modules['mon-projet-de-vie'].projects.createTask(ctx, { requestKey: key(), projectId: prjId, title: 'Scie' });
  assert.equal(t1.task.revision, 1);

  await socle.modules['mon-projet-de-vie'].projects.setTaskShare(ctx, budId, t1.task.id, {
    expectedRevision: socle.state.budgets[budId].revision,
    amount: 500,
  });
  assert.equal(socle.state.tasks[t1.task.id].revision, 1, 'descente financière ne provoque pas de STALE_VERSION sur la tâche');
  assert.equal(socle.state.tasks[t1.task.id].allocatedShareCents, 50000);
  assert.equal(socle.state.tasks[t1.task.id].effectiveSpentCents, 0);
  assert.equal(socle.state.tasks[t1.task.id].budgetGaugeCents, 50000);

  // Première charge validée (300 €) : jauge 500 - 300 = +200 €.
  const op1 = await socle.modules.budget.createOperation(ctx, {
    requestKey: key(),
    budgetId: budId,
    taskId: t1.task.id,
    direction: 'charge',
    label: 'Bois massif',
    amount: 300,
    date: '2026-11-03',
    status: 'realized',
    realizedDate: '2026-11-03',
    costCenterRef: 'std:loisirs',
  });
  assert.equal(socle.state.tasks[t1.task.id].effectiveSpentCents, 30000);
  assert.equal(socle.state.tasks[t1.task.id].budgetGaugeCents, 20000);

  // Seconde charge validée (450 €, fund: true → autorise le dépassement de la part sans l'augmenter) : jauge -250 € !
  const op2 = await socle.modules.budget.createOperation(ctx, {
    requestKey: key(),
    budgetId: budId,
    taskId: t1.task.id,
    direction: 'charge',
    label: 'Outillage pro',
    amount: 450,
    date: '2026-11-03',
    status: 'realized',
    realizedDate: '2026-11-03',
    costCenterRef: 'std:loisirs',
    fund: true,
  });
  assert.equal(socle.state.tasks[t1.task.id].allocatedShareCents, 50000, 'part de tâche inchangée : négatif visible');
  assert.equal(socle.state.tasks[t1.task.id].effectiveSpentCents, 75000);
  assert.equal(socle.state.tasks[t1.task.id].budgetGaugeCents, -25000, 'jauge descendue en négatif sans limite en base');

  // Vérifie directement dans PostgreSQL la colonne MP_tasks.budgetGaugeCents = -25000.
  const [pgTask] = await sqlEssai(pgUrl, 'SELECT "allocatedShareCents", "effectiveSpentCents", "budgetGaugeCents" FROM "MP_tasks" WHERE id = $1', [t1.task.id]);
  assert.deepEqual(pgTask, { allocatedShareCents: '50000', effectiveSpentCents: '75000', budgetGaugeCents: '-25000' });

  // Remboursement validé (100 €) → dépenses effectives 650 €, jauge -150 €.
  const refund = await socle.modules.budget.createOperation(ctx, {
    requestKey: key(),
    budgetId: budId,
    taskId: t1.task.id,
    direction: 'income',
    label: 'Avoir fournisseur',
    amount: 100,
    date: '2026-11-03',
    status: 'realized',
    realizedDate: '2026-11-03',
    costCenterRef: 'std:autresRevenus',
  });
  assert.equal(socle.state.tasks[t1.task.id].effectiveSpentCents, 65000);
  assert.equal(socle.state.tasks[t1.task.id].budgetGaugeCents, -15000);

  // Annulation du règlement op2 (450 €) → dépenses effectives 200 €, jauge +300 €.
  await socle.modules.budget.cancelRealization(ctx, op2.operation.id, { expectedRevision: op2.operation.revision });
  assert.equal(socle.state.tasks[t1.task.id].effectiveSpentCents, 20000);
  assert.equal(socle.state.tasks[t1.task.id].budgetGaugeCents, 30000);

  // Annulation définitive du remboursement → dépenses effectives 300 €, jauge +200 €.
  await socle.modules.budget.cancelOperation(ctx, refund.operation.id, { expectedRevision: refund.operation.revision });
  assert.equal(socle.state.tasks[t1.task.id].effectiveSpentCents, 30000);
  assert.equal(socle.state.tasks[t1.task.id].budgetGaugeCents, 20000);

  // Déplacement d'une opération réglée (op1, 300 €) de T1 vers T2 (qui reçoit une part de 400 €) → les deux jauges bougent.
  await socle.modules['mon-projet-de-vie'].projects.setTaskShare(ctx, budId, t2.task.id, {
    expectedRevision: socle.state.budgets[budId].revision,
    amount: 400,
  });
  await socle.modules.budget.updateOperation(ctx, op1.operation.id, {
    expectedRevision: op1.operation.revision,
    taskId: t2.task.id,
  });
  assert.equal(socle.state.tasks[t1.task.id].effectiveSpentCents, 0);
  assert.equal(socle.state.tasks[t1.task.id].budgetGaugeCents, 50000);
  assert.equal(socle.state.tasks[t2.task.id].effectiveSpentCents, 30000);
  assert.equal(socle.state.tasks[t2.task.id].budgetGaugeCents, 10000);

  // 6. Modification directe via le middleware Financement → répercutée sur MP_core_projects et sur BPM.
  const fnEnv = await socle.store.within(ctx.userId, () => socle.modules.financement.readEnvelope(ctx, envId), { screens: '/api/financement' });
  await socle.modules.financement.updateEnvelope(ctx, envId, {
    expectedRevision: fnEnv.envelope.revision,
    amount: 1500,
  });
  assert.equal(socle.state.coreProjects[prjId].envelopeAmountCents, 150000);
  assert.equal(socle.state.envelopes[envId].amountCents, 150000);
  assert.equal(socle.state.budgets[budId].allocationCents, undefined, 'F5 : zéro doublon de financement sur MB_budgets');

  // Dépassement autorisé directement via Financement → date de facturation fournie par l'extension BPM `financementPeriod` !
  const ovrDirect = await socle.modules.financement.createOverrun(ctx, envId, {
    requestKey: key(),
    reason: 'ventilation',
    amount: 200,
    approve: true,
  });
  assert.equal(ovrDirect.overrun.status, 'approved');
  assert.equal(ovrDirect.overrun.periodKey, '2026-11');
  assert.equal(ovrDirect.overrun.billingDate, '2026-11-30');

  // 7. Demande approuvée directement via Financement sur une nouvelle tâche T3 → part et jauge créées sur MP_tasks.
  const t3 = await socle.modules['mon-projet-de-vie'].projects.createTask(ctx, { requestKey: key(), projectId: prjId, title: 'Vernis' });
  const fnReq = await socle.modules.financement.createRequest(ctx, envId, {
    requestKey: key(),
    requesterType: 'task',
    requesterId: t3.task.id,
    amount: 120,
  });
  const decFnReq = await socle.modules.financement.decideRequest(ctx, fnReq.request.id, {
    expectedRevision: fnReq.request.revision,
    decision: 'approve',
  });
  assert.equal(decFnReq.request.status, 'approved');
  assert.equal(socle.state.tasks[t3.task.id].allocatedShareCents, 12000);
  assert.equal(socle.state.tasks[t3.task.id].budgetGaugeCents, 12000);

  // 8. Retour configuré et déclenché directement via Financement → crée le revenu dans le budget de vie parent.
  const fnEnvNow = socle.state.envelopes[envId];
  const fnRet = await socle.modules.financement.setReturn(ctx, envId, {
    expectedRevision: fnEnvNow.revision,
    sourceType: 'task',
    sourceId: t3.task.id,
    label: 'Vente chutes de bois',
    amount: 75,
    cadence: 'once',
  });
  const triggered = await socle.modules.financement.triggerReturn(ctx, fnRet.returnItem.id, {
    expectedRevision: fnRet.returnItem.revision,
  });
  assert.equal(triggered.returnItem.triggered, true);
  assert.equal(triggered.returnItem.createdEntryType, 'operation');
  assert.ok(socle.state.operations[triggered.returnItem.createdEntryId]);
  assert.equal(socle.state.operations[triggered.returnItem.createdEntryId].budgetId, bundle.budgetId);

  // 9. Abandon puis reprise via BPM → enveloppe FN_, dépassements FN_ et tâches MP_ alignés.
  await socle.modules['mon-projet-de-vie'].projects.abandonProject(ctx, budId, {
    expectedRevision: socle.state.budgets[budId].revision,
    reason: 'Pause atelier',
  });
  assert.equal(socle.state.envelopes[envId].status, 'abandoned');
  assert.equal(socle.state.coreProjects[prjId].envelopeAmountCents, 30000, 'enveloppe ramenée aux 300 € réglés');
  assert.equal(socle.state.tasks[t1.task.id].allocatedShareCents, null, 'part de T1 (0 € réglé) ramenée à null');
  assert.equal(socle.state.tasks[t2.task.id].allocatedShareCents, 30000, 'part de T2 ramenée à ses 300 € réglés');
  assert.equal(socle.state.tasks[t2.task.id].budgetGaugeCents, 0);

  await socle.modules['mon-projet-de-vie'].projects.resumeProject(ctx, budId, {
    expectedRevision: socle.state.budgets[budId].revision,
  });
  assert.equal(socle.state.envelopes[envId].status, 'active');

  // 10. Intégrité complète OM (FN-01, PRJ-01, OM-REF-01) et PostgreSQL (0 garantie non validée, 0 orphelin).
  await socle.store.within(null, () => {
    const failed = socle.inspector.checks(socle.stateOf(null)).filter((c) => c.result === 'failed');
    assert.deepEqual(failed, [], JSON.stringify(failed));
  });
  assert.deepEqual(await sqlEssai(pgUrl, 'SELECT * FROM "M_VIEW_garanties" WHERE NOT validee'), []);
  assert.deepEqual(await sqlEssai(pgUrl, 'SELECT * FROM "M_VIEW_orphelins"'), []);
});
