import { test } from 'node:test';
import assert from 'node:assert/strict';
import { at, camille, key, makeSocle } from './helpers.mjs';

// Règlements par cycle : chaque projet de la vie, ce qui lui est attribué et ce qui a été réglé à chaque cycle,
// séparé selon la source de financement (budget du cycle / patrimoine). Les postes n'y figurent jamais.
async function fixture(t) {
  const { socle: s } = await makeSocle(); t.after(() => s.close());
  const { ctx } = await camille(s);
  const projets = s.modules['mon-projet-de-vie'].projects;
  const cuisine = await at('2026-09-01', () => projets.createProject(ctx, { requestKey: key(), title: 'Cuisine', amount: 1000, fundingSource: 'cycle' }));
  const voyage = await at('2026-09-01', () => projets.createProject(ctx, { requestKey: key(), title: 'Voyage', amount: 500, fundingSource: 'patrimoine' }));
  const tache = async (p, title, amount) => {
    const t = await projets.createTask(ctx, { requestKey: key(), title, projectId: p.coreProjectId });
    await projets.setTaskShare(ctx, p.budgetId, t.task.id, { expectedRevision: s.state.budgets[p.budgetId].revision, amount });
    return t.task.id;
  };
  const tc = await tache(cuisine, 'Installer', 1000);
  const tv = await tache(voyage, 'Billets', 500);
  const depense = (p, taskId, amount, d, status = 'realized') => s.modules.budget.createEntry(ctx, {
    requestKey: key(), budgetId: p.budgetId, taskId, direction: 'charge', label: 'Dépense', amount, date: d, status, costCenterRef: 'std:logement',
    ...(status === 'realized' ? { realizedDate: d, accountingDate: d } : {}),
  });
  await depense(cuisine, tc, 100, '2026-10-10');
  await depense(voyage, tv, 300, '2026-11-03');
  await depense(cuisine, tc, 40, '2026-12-15', 'planned');
  return { s, ctx, lire: (q) => s.modules['mon-projet-de-vie'].reglementsParCycle(ctx, q) };
}

test('règlements par cycle : projets séparés budget / patrimoine, réglé par cycle, prévu au cycle suivant', async (t) => {
  const { s, lire } = await fixture(t);
  const revision = s.state.revision;
  const r = lire({});
  assert.equal(s.state.revision, revision, 'aucune écriture');
  assert.deepEqual(r.cycles.map((c) => [c.key, c.etat]), [['2026-09', 'a-cloturer'], ['2026-10', 'a-cloturer'], ['2026-11', 'en-cours']]);
  assert.ok(r.cycles.every((c) => /^[A-Z]{3}\d{2}_\d{5}$/.test(c.idCycle)), 'chaque cycle porte son ID_CYCLE');
  assert.equal(r.prochain.key, '2026-12'); assert.equal(r.prochain.etat, 'prevu');
  const [budget, patrimoine] = r.sources;
  assert.equal(budget.source, 'cycle'); assert.equal(patrimoine.source, 'patrimoine');
  assert.deepEqual(budget.projets.map((p) => [p.name, p.allocationCents, p.paidCents, p.remainingCents]), [['Cuisine', 100000, 10000, 90000]]);
  assert.deepEqual(budget.projets[0].colonnes, [
    { key: '2026-09', etat: 'a-cloturer', paidCents: 0 }, { key: '2026-10', etat: 'a-cloturer', paidCents: 10000 },
    { key: '2026-11', etat: 'en-cours', paidCents: 0 }, { key: '2026-12', etat: 'prevu', pendingPaidCents: 4000 },
  ]);
  assert.deepEqual(budget.totaux.colonnes.map((c) => c.paidCents ?? c.pendingPaidCents), [0, 10000, 0, 4000]);
  assert.deepEqual(patrimoine.projets.map((p) => [p.name, p.paidCents, p.colonnes[2].paidCents]), [['Voyage', 30000, 30000]]);
  assert.equal(r.totaux.projectCount, 2);
  assert.equal(r.totaux.allocationCents, 150000);
  assert.equal(r.totaux.remainingCents, 110000);
  assert.equal(r.totaux.periodPaidCents, 0, 'réglé ce cycle sur le budget');
  assert.equal(r.totaux.wealthChargeCents, 30000, 'réglé ce cycle sur le patrimoine');
  assert.equal(r.totaux.depassementCents, 0);
});

test('règlements par cycle : nombre de cycles lu, borné de 1 à 12', async (t) => {
  const { lire } = await fixture(t);
  assert.deepEqual(lire({ cycles: '1' }).cycles.map((c) => c.key), ['2026-11']);
  for (const cycles of ['0', '13', 'deux']) assert.throws(() => lire({ cycles }), (e) => e.code === 'VALIDATION');
});
