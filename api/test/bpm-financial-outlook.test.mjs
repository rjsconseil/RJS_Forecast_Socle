import { test } from 'node:test';
import assert from 'node:assert/strict';
import { at, camille, key, makeSocle, makeUser, operation } from './helpers.mjs';

async function fixture(t, source = 'cycle') {
  const { socle: s } = await makeSocle(); t.after(() => s.close());
  const { ctx } = await camille(s);
  const p = await at('2026-09-01', () => s.modules['mon-projet-de-vie'].projects.createProject(ctx, { requestKey: key(), title: 'Cuisine', amount: 1000, fundingSource: source }));
  const task = await s.modules['mon-projet-de-vie'].projects.createTask(ctx, { requestKey: key(), title: 'Installer', projectId: p.coreProjectId, plannedHours: 10 });
  await s.modules['mon-projet-de-vie'].projects.setTaskShare(ctx, p.budgetId, task.task.id, { expectedRevision: s.state.budgets[p.budgetId].revision, amount: 1000 });
  const input = { budgetId: p.budgetId, taskId: task.task.id, direction: 'charge', label: 'Matériel', amount: 100, date: '2026-10-10', realizedDate: '2026-10-20', accountingDate: '2026-11-02', status: 'realized', costCenterRef: 'std:logement' };
  const create = changes => s.modules.budget.createEntry(ctx, { ...input, ...changes, requestKey: key() });
  return { s, ctx, p, task, input, create, reads: s.modules['mon-projet-de-vie'].reads };
}

test('projets : cycle annoncé et cycle payé gardent la trace ; seul le cycle imputé compte le flux', async t => {
  const { s, ctx, create, reads, p, task } = await fixture(t);
  await create({ date: '2026-09-20' });
  const rev = s.state.revision;
  const sept = reads.projectFlows(ctx, { period: '2026-09' });
  const oct = reads.projectFlows(ctx, { period: '2026-10' });
  const nov = reads.projectFlows(ctx, { period: '2026-11' });
  assert.equal(sept.totals.paidCents, 0); assert.equal(sept.announcementTrace.length, 1); assert.equal(sept.paymentTrace.length, 0);
  assert.equal(oct.totals.paidCents, 0); assert.equal(oct.paymentTrace.length, 1);
  assert.equal(nov.totals.paidCents, 10000); assert.equal(nov.lines[0].project.coreProjectId, p.coreProjectId); assert.equal(nov.lines[0].taskId, task.task.id);
  assert.equal(reads.register(ctx, { period: '2026-09' }).announcementTrace.length, 1);
  for (const periodKey of ['2026-08', '2026-09']) await s.modules['mon-projet-de-vie'].closePeriod(ctx, { requestKey: key(), periodKey });
  assert.equal(s.modules['mon-projet-de-vie'].bilans.detail(ctx, '2026-09').bilan.announcementTrace.length, 1);
  assert.equal(s.state.revision, rev + 2, 'les seules écritures sont les deux clôtures');
});

test('aperçu : patrimoine immédiatement débité, cycle inchangé, aucune écriture', async t => {
  const { s, ctx, input, reads, create } = await fixture(t, 'patrimoine');
  const revision = s.state.revision;
  const preview = await reads.previewEntry(ctx, input);
  assert.equal(preview.source, 'patrimoine');
  assert.equal(preview.after.netCents, preview.before.netCents);
  assert.equal(preview.after.stockCents, preview.before.stockCents - 10000);
  assert.equal(s.state.revision, revision);
  await create({});
  assert.equal(reads.summary(ctx).figures['bpm.patrimoineDisponible'].valueCents, preview.after.stockCents);
  assert.equal(reads.projectFlows(ctx, { source: 'patrimoine' }).totals.netCents, -10000);
  assert.equal(reads.projectFlows(ctx, { source: 'cycle' }).totals.count, 0);
});

test('aperçu : le cycle d’imputation est celui de la validation, pas celui de l’ouverture du formulaire', async t => {
  const { ctx, input, reads } = await fixture(t);
  const preview = await reads.previewEntry(ctx, { ...input, accountingDate: '2026-10-22' });
  assert.equal(preview.context.period.key, '2026-10');
  assert.equal(preview.after.netCents, preview.before.netCents - 10000);
});

test('prévisions : tâches, quotidien et patrimoine séparés, sans double compte à la validation ni à la clôture', async t => {
  const { s, ctx, reads, create } = await fixture(t);
  await operation(s, ctx, { direction: 'income', amount: 1000, date: '2026-11-02' });
  await operation(s, ctx, { direction: 'income', amount: 200, date: '2026-10-02' });
  await create({ date: '2026-11-10', status: 'planned' });
  const wealth = await at('2026-09-01', () => s.modules['mon-projet-de-vie'].projects.createProject(ctx, { requestKey: key(), title: 'Voyage', amount: 500, fundingSource: 'patrimoine' }));
  const wt = await s.modules['mon-projet-de-vie'].projects.createTask(ctx, { requestKey: key(), title: 'Billets', projectId: wealth.coreProjectId });
  await create({ budgetId: wealth.budgetId, taskId: wt.task.id, date: '2026-11-12', amount: 50, status: 'planned' });
  let forecast = reads.financialOutlook(ctx);
  assert.equal(forecast.waitingCents, 20000);
  const cycle = forecast.cycles[0];
  assert.equal(cycle.actualCents, 100000);
  assert.equal(cycle.expectedCents, 90000);
  assert.equal(cycle.wealthChargeCents, 5000);
  assert.equal(cycle.stockAfterCents, 1305000);
  assert.deepEqual(cycle.projects.map(x => [x.name, x.cycleCents, x.patrimoineCents]), [['Cuisine', -10000, 0], ['Voyage', 0, -5000]]);
  const pending = forecast.pending.find(l => l.project.name === 'Cuisine');
  await s.modules.budget.realizeOperation(ctx, pending.operationId, { expectedRevision: pending.revision, realizedDate: '2026-11-03', accountingDate: '2026-11-03' });
  forecast = reads.financialOutlook(ctx);
  assert.equal(forecast.cycles[0].actualCents, 90000);
  assert.equal(forecast.cycles[0].projectChargeCents, 0);
  assert.equal(forecast.cycles[0].stockAfterCents, 1305000);
  for (const periodKey of ['2026-08', '2026-09', '2026-10']) await s.modules['mon-projet-de-vie'].closePeriod(ctx, { requestKey: key(), periodKey });
  forecast = reads.financialOutlook(ctx);
  assert.equal(forecast.waitingCents, 0);
  assert.equal(forecast.cycles[0].stockAfterCents, 1305000);
});

test('lectures : gains positifs, annulations exclues, isolement entre utilisateurs et patrimoine sans cycle', async t => {
  const { s, ctx, reads, create } = await fixture(t, 'patrimoine');
  const expense = await create({});
  await create({ direction: 'income', costCenterRef: 'std:autresRevenus', amount: 30, label: 'Remboursement' });
  assert.deepEqual([reads.projectFlows(ctx, { source: 'patrimoine' }).totals.paidCents, reads.projectFlows(ctx, { source: 'patrimoine' }).totals.netCents], [10000, -7000]);
  await s.modules.budget.cancelOperation(ctx, expense.operation.id, { expectedRevision: expense.operation.revision });
  assert.equal(reads.projectFlows(ctx, { source: 'patrimoine' }).totals.netCents, 3000);
  const other = await makeUser(s, { openingStock: 500 });
  assert.deepEqual(reads.projectFlows(other.ctx, { source: 'all' }).lines, []);
  assert.equal(reads.financialOutlook(other.ctx).stockCents, 50000);
  assert.deepEqual(reads.financialOutlook(other.ctx).cycles, []);
});

test('solde prévu à la clôture : achats de projet saisis comptés avant le paiement, une seule fois après, puis à la clôture', async t => {
  const { s, ctx, p, task, reads, create } = await fixture(t);
  const lu = (cle, periodKey) => Math.round(s.modules['mon-projet-de-vie'].figure(ctx, cle, { periodKey }).value * 100);
  const chiffres = (periodKey = '2026-11') => ['bpm.resultatPeriode', 'bpm.resteAPayer', 'bpm.resteAPayerProjets', 'bpm.resteARecevoirProjets', 'bpm.soldeAttendu'].map((cle) => lu(cle, periodKey));
  await operation(s, ctx, { direction: 'income', amount: 1000, date: '2026-11-02' });
  assert.deepEqual(chiffres(), [100000, 0, 0, 0, 100000], 'l’enveloppe et la part seules ne changent pas le solde');

  // Avant le paiement : achat et remboursement saisis sur le cycle, achat d'un autre cycle, projet du patrimoine.
  const achat = await create({ date: '2026-11-02', realizedDate: undefined, accountingDate: undefined, status: 'planned' });
  await create({ date: '2026-11-20', realizedDate: undefined, accountingDate: undefined, status: 'planned', direction: 'income', costCenterRef: 'std:autresRevenus', label: 'Remboursement', amount: 30 });
  await create({ date: '2026-12-10', realizedDate: undefined, accountingDate: undefined, status: 'planned', amount: 40 });
  const voyage = await at('2026-09-01', () => s.modules['mon-projet-de-vie'].projects.createProject(ctx, { requestKey: key(), title: 'Voyage', amount: 500, fundingSource: 'patrimoine' }));
  const billets = await s.modules['mon-projet-de-vie'].projects.createTask(ctx, { requestKey: key(), title: 'Billets', projectId: voyage.coreProjectId });
  await create({ budgetId: voyage.budgetId, taskId: billets.task.id, date: '2026-11-12', realizedDate: undefined, accountingDate: undefined, status: 'planned', amount: 50 });
  assert.deepEqual(chiffres(), [100000, 0, 10000, 3000, 93000]);
  assert.equal(reads.financialOutlook(ctx).cycles[0].expectedCents, 93000, 'même solde que les perspectives de trésorerie');
  const detail = s.modules['mon-projet-de-vie'].figure(ctx, 'bpm.resteAPayerProjets', { periodKey: '2026-11' });
  assert.match(JSON.stringify(detail), /Matériel · Cuisine/);

  // Après le paiement, à un montant différent : l'achat quitte le prévu et entre dans le réalisé.
  await s.modules.budget.realizeOperation(ctx, achat.operation.id, { expectedRevision: achat.operation.revision, realizedDate: '2026-11-03', accountingDate: '2026-11-03', realizedAmount: 110 });
  assert.deepEqual(chiffres(), [89000, 0, 0, 3000, 92000]);
  assert.equal(reads.financialOutlook(ctx).cycles[0].expectedCents, 92000);

  // Un projet sans enveloppe reste hors du budget de vie : son achat prévu ne compte ni ici ni dans les perspectives.
  const cabane = await s.modules['mon-projet-de-vie'].projects.createProject(ctx, { requestKey: key(), title: 'Cabane' });
  const plans = await s.modules['mon-projet-de-vie'].projects.createTask(ctx, { requestKey: key(), title: 'Plans', projectId: cabane.coreProjectId });
  await create({ budgetId: cabane.budgetId, taskId: plans.task.id, date: '2026-11-25', realizedDate: undefined, accountingDate: undefined, status: 'planned', amount: 800 });
  assert.deepEqual(chiffres(), [89000, 0, 0, 3000, 92000]);
  assert.equal(reads.financialOutlook(ctx).cycles[0].expectedCents, 92000);
  // Ses entrées comptent toujours à leur réception : prévues puis reçues, elles donnent le même solde.
  const don = await create({ budgetId: cabane.budgetId, taskId: plans.task.id, date: '2026-11-03', realizedDate: undefined, accountingDate: undefined, status: 'planned', direction: 'income', costCenterRef: 'std:autresRevenus', label: 'Don', amount: 20 });
  assert.deepEqual(chiffres(), [89000, 0, 0, 5000, 94000]);
  await s.modules.budget.realizeOperation(ctx, don.operation.id, { expectedRevision: don.operation.revision, realizedDate: '2026-11-03', accountingDate: '2026-11-03' });
  assert.deepEqual(chiffres(), [91000, 0, 0, 3000, 94000]);

  // Une échéance récurrente d'un projet compte à chacune de ses dates.
  await s.modules.budget.createRecurrence(ctx, { requestKey: key(), budgetId: p.budgetId, taskId: task.task.id, direction: 'charge', label: 'Location', costCenterRef: 'std:logement', amount: 10, cadence: 'weekly', firstDate: '2026-11-16', endDate: '2026-12-02' });
  assert.deepEqual(chiffres(), [91000, 0, 3000, 3000, 91000]);

  // À la clôture : seul le réalisé est capitalisé, ce qui restait prévu n'y entre pas.
  for (const periodKey of ['2026-08', '2026-09', '2026-10']) await s.modules['mon-projet-de-vie'].closePeriod(ctx, { requestKey: key(), periodKey });
  await at('2026-12-01', async () => {
    const { closure } = await s.modules['mon-projet-de-vie'].closePeriod(ctx, { requestKey: key(), periodKey: '2026-11' });
    assert.equal(closure.resultCents, 91000);
    assert.deepEqual(chiffres('2026-12'), [0, 0, 4000, 0, -4000], 'chaque achat compte dans le cycle de sa date prévue');
  });
});

test('projet sans enveloppe : ses dépenses à payer sont listées, jamais totalisées (Mouvements, flux de projets, Calendrier, Météo, Règlements)', async t => {
  const { s, ctx, reads, create, p } = await fixture(t);
  await create({ label: 'Carrelage', date: '2026-11-20', amount: 100, status: 'planned' });
  const sans = await s.modules['mon-projet-de-vie'].projects.createProject(ctx, { requestKey: key(), title: 'Jardin' });
  const tache = await s.modules['mon-projet-de-vie'].projects.createTask(ctx, { requestKey: key(), title: 'Planter', projectId: sans.coreProjectId });
  const jardin = { budgetId: sans.budgetId, taskId: tache.task.id, status: 'planned' };
  await create({ ...jardin, label: 'Arbres', date: '2026-11-20', amount: 70 });
  await create({ ...jardin, label: 'Revente', direction: 'income', costCenterRef: 'std:autresRevenus', date: '2026-11-21', amount: 5 });

  const r = reads.register(ctx, { scope: 'life-with-projects', period: '2026-11', groupBy: 'project' });
  const arbres = r.lines.find(l => l.label === 'Arbres');
  assert.deepEqual(r.lines.map(l => [l.label, l.awaitingEnvelope]).sort(), [['Arbres', true], ['Carrelage', false], ['Revente', false]]);
  assert.equal(r.totals.byDirection.charge.openCents, 10000);
  assert.equal(r.totals.byDirection.charge.plannedCents, 10000);
  assert.equal(r.totals.byDirection.income.openCents, 500, 'une entrée de projet compte toujours');
  assert.equal(r.totals.awaitingEnvelopeCents, 7000);
  const groupe = r.groups.find(g => g.key === sans.budgetId);
  assert.deepEqual([groupe.toPayCents, groupe.awaitingEnvelopeCents, groupe.lineIds.length], [500, 7000, 2]);
  assert.equal(r.groups.find(g => g.key === p.budgetId).awaitingEnvelopeCents, 0);

  const flux = reads.projectFlows(ctx, { source: 'all', until: '2026-11-30' });
  assert.deepEqual([flux.totals.pendingPaidCents, flux.totals.pendingReceivedCents, flux.totals.pendingCount], [10000, 500, 3]);

  const evenements = s.modules.calendar.read(ctx, 'budgetPatrimoine', { from: '2026-11-01', to: '2026-11-30' }).events;
  const lu = titre => evenements.find(e => e.title === titre);
  assert.deepEqual([lu('Arbres').outOfTotals, lu('Arbres').amountCents, lu('Carrelage').outOfTotals, lu('Revente').outOfTotals], [true, 7000, false, false]);
  assert.ok(lu('Arbres').details.some(d => d.label === 'Enveloppe'));
  assert.ok(!lu('Carrelage').details.some(d => d.label === 'Enveloppe'));

  const prevision = s.modules['mon-projet-de-vie'].meteo.report(ctx).forecast;
  assert.equal(prevision.items.find(x => x.label === 'Arbres').awaitingEnvelope, true);
  assert.equal(prevision.horizons.at(-1).outgoingCents, 10000);

  // L'enveloppe attribuée, la dépense compte.
  await s.modules['mon-projet-de-vie'].projects.allocate(ctx, sans.budgetId, { amount: 200, expectedRevision: s.state.budgets[sans.budgetId].revision });
  const apres = reads.register(ctx, { scope: 'life-with-projects', period: '2026-11' });
  assert.equal(apres.lines.find(l => l.id === arbres.id).awaitingEnvelope, false);
  assert.deepEqual([apres.totals.byDirection.charge.openCents, apres.totals.awaitingEnvelopeCents], [17000, 0]);
});
