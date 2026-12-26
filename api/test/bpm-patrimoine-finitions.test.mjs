import { test } from 'node:test';
import assert from 'node:assert/strict';
import { at, camille, key, makeSocle } from './helpers.mjs';

// Page Patrimoine : composition du patrimoine à date (départ, versements des cycles, prélevé par les projets),
// ID_CYCLE sur chaque versement, patrimoine négatif présenté comme une information (jamais une alerte).
test('patrimoine : prélevé par les projets, ID des cycles versés, négatif en simple information', async (t) => {
  const { socle: s } = await makeSocle(); t.after(() => s.close());
  const { ctx } = await camille(s);
  const projets = s.modules['mon-projet-de-vie'].projects;
  const w = await at('2026-09-01', () => projets.createProject(ctx, { requestKey: key(), title: 'Voyage', amount: 20000, fundingSource: 'patrimoine' }));
  const tache = await projets.createTask(ctx, { requestKey: key(), title: 'Billets', projectId: w.coreProjectId });
  await projets.setTaskShare(ctx, w.budgetId, tache.task.id, { expectedRevision: s.state.budgets[w.budgetId].revision, amount: 20000 });
  const depense = (amount, d) => s.modules.budget.createEntry(ctx, { requestKey: key(), budgetId: w.budgetId, taskId: tache.task.id, direction: 'charge', label: 'Billets', amount, date: d, realizedDate: d, accountingDate: d, status: 'realized', costCenterRef: 'std:logement' });
  await depense(300, '2026-11-03');
  await s.modules['mon-projet-de-vie'].closePeriod(ctx, { requestKey: key(), periodKey: '2026-08' });
  let p = s.modules['mon-projet-de-vie'].life.lifeManagement(ctx);
  assert.equal(p.patrimoine.wealthChargeCents, 30000, 'prélevé par le projet financé par le patrimoine');
  assert.equal(p.patrimoine.stockCents, p.patrimoine.openingStockCents + p.patrimoine.capitalizedCents - p.patrimoine.wealthChargeCents, 'départ + versements − prélevé = patrimoine à date');
  assert.match(p.results.rows[0].idCycle, /^[A-Z]{3}\d{2}_\d{5}$/, 'chaque versement porte l’ID de son cycle');
  await depense(p.patrimoine.stockCents / 100 + 100, '2026-11-03');
  p = s.modules['mon-projet-de-vie'].life.lifeManagement(ctx);
  assert.ok(p.patrimoine.stockCents < 0);
  assert.equal(p.patrimoine.health, 'watch', 'un patrimoine négatif est une information, pas une alerte');
});
