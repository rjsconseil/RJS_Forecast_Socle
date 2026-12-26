import { test } from 'node:test';
import assert from 'node:assert/strict';
import { at, camille, key, makeSocle, TODAY } from './helpers.mjs';
import { fundingFigures, taskFunding, projectFundingSource, projectAccountingDate } from '../src/modules/budget/api.mjs';
import { projectVariables } from '../src/modules/budget/project-analysis.mjs';

// Chiffres d'une tâche calculés par la base (lecture financementTaches) : part de 100 €, 10 h prévues.
async function taskFigures(cases) {
  const { socle: s } = await makeSocle();
  const { ctx } = await camille(s);
  const out = [];
  for (const [hours, paidCents = 0, share = 10000] of cases) {
    const p = await s.modules['mon-projet-de-vie'].projects.createProject(ctx, { requestKey: key(), title: `Cuisine ${out.length}`, amount: 500 });
    const t = await s.modules['mon-projet-de-vie'].projects.createTask(ctx, { requestKey: key(), title: 'Pose', projectId: p.coreProjectId, plannedHours: 10 });
    await s.modules['mon-projet-de-vie'].projects.setTaskShare(ctx, p.budgetId, t.task.id, { amount: share / 100, expectedRevision: s.state.budgets[p.budgetId].revision });
    await s.modules.core.updateTask(ctx, t.task.id, { expectedRevision: s.state.tasks[t.task.id].revision, spentHours: hours });
    if (paidCents) await s.modules.budget.createOperation(ctx, { requestKey: key(), budgetId: p.budgetId, taskId: t.task.id, direction: 'charge', label: 'Achat', amount: paidCents / 100, date: TODAY, status: 'realized', costCenterRef: 'std:logement', fund: true });
    out.push(await s.store.within(ctx.userId, () => s.withRuntime(() => {
      const st = s.stateOf(ctx);
      return taskFunding(st, fundingFigures(st, st.budgets[p.budgetId]), t.task.id);
    })));
  }
  await s.close();
  return out;
}

test('reste de tâche : seul le temps compte, les achats restent une information à part', async () => {
  const [base, purchased, latePurchase, over, late] = await taskFigures([[4], [4, 6000], [12, 6000], [2, 12500], [12.5]]);
  assert.deepEqual([base.remainingCents, base.cashRemainingCents], [6000,10000]);
  assert.deepEqual([purchased.timeConsumptionPercent, purchased.purchaseEquivalentHours, purchased.remainingCents, purchased.cashRemainingCents], [40,6,6000,4000]);
  assert.equal(latePurchase.remainingCents, -2000);
  assert.deepEqual([over.timeRemainingPct, over.remainingCents, over.over, over.cashRemainingCents], [80,8000,true,-2500]);
  assert.deepEqual([late.timeRemainingPct, late.remainingCents, late.over], [-25,-2500,true]);
});

test('source et date comptables : le flux prime, données historiques lisibles sans migration', () => {
  assert.equal(projectFundingSource({ fundingSource: 'cycle' }, { fundingSource: 'patrimoine' }), 'cycle');
  assert.equal(projectFundingSource({}, { fundingSource: 'patrimoine' }), 'patrimoine');
  assert.equal(projectAccountingDate({ realizedDate:'2026-10-30', accountingDate:'2026-11-03' }), '2026-11-03');
  assert.equal(projectAccountingDate({ realizedDate:'2026-10-30' }), '2026-10-30');
});

test('prélèvements cumulés du patrimoine : immédiats sans cycle, revenus déduits et date de lecture respectée', async () => {
  // Sommes calculées par la base (lecture sommesPeriodes) ; la liste des mouvements reste le détail du chiffre.
  const { socle: s } = await makeSocle();
  const { ctx } = await camille(s);
  const p = await at('2026-10-01', () => s.modules['mon-projet-de-vie'].projects.createProject(ctx, { requestKey: key(), title: 'Maison', amount: 1000, fundingSource: 'patrimoine' }));
  const t = await s.modules['mon-projet-de-vie'].projects.createTask(ctx, { requestKey: key(), title: 'Toiture', projectId: p.coreProjectId });
  const op = (label, direction, amount, date, fundingSource = 'patrimoine') => at(date, () => s.modules.budget.createOperation(ctx, { requestKey: key(), budgetId: p.budgetId, taskId: t.task.id, direction, label, amount, date, status: 'realized', fundingSource, costCenterRef: direction === 'income' ? 'std:salaires' : 'std:logement', fund: true }));
  const ids = [
    (await op('Ancienne', 'charge', 200, '2026-10-10')).operation.id,
    (await op('Charge', 'charge', 300, TODAY)).operation.id,
    (await op('Remboursement', 'income', 50, TODAY)).operation.id,
  ];
  await op('Au cycle', 'charge', 900, TODAY, 'cycle');
  const lire = (period) => s.store.within(ctx.userId, () => s.withRuntime(() => {
    const st = s.stateOf(ctx);
    const life = Object.values(st.budgets).find((b) => b.id === st.budgets[p.budgetId].parentBudgetId);
    return projectVariables.find((v) => v.name === 'projets.prelevementsCumules').resolve({ state: st, budgetId: life.id, period });
  }));
  const jour = await lire(null);
  assert.equal(jour.value, 450, 'la validation du jour affecte immédiatement le patrimoine sans période');
  assert.deepEqual(jour.sources.map((x) => x.id), ids);
  assert.equal((await lire({ start: '2026-10-01', end: '2026-10-31' })).value, 200, 'une lecture historique garde sa borne de date');
  await s.close();
});

test('réservations : enveloppe, parts et autorisations ne produisent ni flux, ni charge, ni prélèvement', async () => {
  const { socle:s } = await makeSocle();
  const { ctx } = await camille(s);
  const p = await s.modules['mon-projet-de-vie'].projects.createProject(ctx,{requestKey:key(),title:'Cuisine',amount:100, fundingSource:'patrimoine'});
  const t = await s.modules['mon-projet-de-vie'].projects.createTask(ctx,{requestKey:key(),title:'Pose',projectId:p.coreProjectId,plannedHours:10});
  const before=Object.keys(s.state.operations).length;
  await s.modules['mon-projet-de-vie'].projects.setTaskShare(ctx,p.budgetId,t.task.id,{amount:150,authorizeOverrun:true,expectedRevision:s.state.budgets[p.budgetId].revision});
  const fig=fundingFigures(s.state,s.state.budgets[p.budgetId]);
  assert.deepEqual([fig.ceilingCents,fig.sharesCents,fig.paidCents],[15000,15000,0]);
  assert.equal(Object.keys(s.state.operations).length,before);
  const value=k=>s.modules['mon-projet-de-vie'].figure(ctx,k).value;
  assert.deepEqual([value('bpm.charges'),value('bpm.chargesProjets'),value('bpm.prelevementsProjets')],[0,0,0]);
  await at('2026-11-30',()=>s.modules['mon-projet-de-vie'].projects.billOverruns(ctx,{}));
  assert.equal(Object.keys(s.state.operations).length,before,'la consolidation administrative ne facture aucun flux');
  assert.deepEqual([value('bpm.charges'),value('bpm.chargesProjets'),value('bpm.prelevementsProjets')],[0,0,0]);
  assert.equal(process.env.SOCLE_TODAY,TODAY);
});
