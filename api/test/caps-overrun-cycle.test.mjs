// Dépassement de plafond d'un poste par des dépenses payées : un fait du cycle. Il se lit sur les mouvements
// (`paidOverCents` du registre), il ne bloque jamais la clôture, il est gardé au bilan, et il ne change plus quand le
// plafond change après la clôture (plafonds figés dans la clôture, `closure.capsCents`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { at, key, makeSocle, makeUser, vue } from './helpers.mjs';

async function setup() {
  const { socle } = await makeSocle({ closingLock: true });
  const { ctx } = await makeUser(socle, { label: 'Plafonds', openingStock: 1000, anchorDay: 1, cycleStartDate: '2026-11-01' });
  const budget = socle.modules.budget;
  const bpm = socle.modules['mon-projet-de-vie'];
  const lifeId = bpm.closingJourney(ctx).context.budgets.find((b) => b.role === 'life').id;
  const setCap = (amount) => budget.setCaps(ctx, lifeId, { expectedRevision: socle.state.budgets[lifeId].revision, caps: { 'std:divers': amount }, merge: true });
  await budget.createOperation(ctx, { requestKey: key('op'), status: 'realized', direction: 'income', label: 'Salaire', amount: 2000, date: '2026-11-01', costCenterRef: 'std:salaires' });
  await setCap(100);
  // Deux dépenses payées du poste « Divers » : 155 € pour un plafond de 100 €.
  for (const [label, amount] of [['Cinéma', 60], ['Concert', 95]]) {
    await budget.createOperation(ctx, { requestKey: key('op'), status: 'realized', direction: 'charge', label, amount, date: '2026-11-02', costCenterRef: 'std:divers' });
  }
  return { socle, ctx, budget, bpm, setCap };
}

test('mouvements : le poste porte son dépassement payé du cycle', async () => {
  const t = await setup();
  const reg = t.bpm.reads.register(t.ctx, { groupBy: 'center' });
  assert.equal(reg.caps.centers['std:divers'].paidOverCents, 5500);
  assert.equal(reg.caps.centers['std:divers'].paidCents, 15500);
  assert.equal(reg.caps.centers['std:divers'].capCents, 10000);
  // Vue par défaut de Mouvements dans BPM-Astra : le budget de vie avec les projets. Les plafonds y sont aussi.
  const withProjects = t.bpm.reads.register(t.ctx, { groupBy: 'center', scope: 'life-with-projects' });
  assert.equal(withProjects.caps.centers['std:divers'].paidOverCents, 5500);
  assert.ok(withProjects.groups.some((g) => g.key === 'std:divers'));
});

test('clôture : le dépassement est un fait marquant (bilan), ni contrôle ni frein, puis figé', async () => {
  const t = await setup();
  await at('2026-12-02', async () => {
    await vue(t.socle); // lots de la clôture relus au jour donné
    let j = t.bpm.closingJourney(t.ctx);
    assert.equal(j.checks.items.find((c) => c.key === 'caps'), undefined, 'un dépassement n’est pas une incohérence');
    assert.deepEqual(j.checks.blocking, []);
    const provisional = t.bpm.bilans.build(t.ctx, { key: '2026-11', start: '2026-11-01', end: '2026-11-30', closureId: null });
    assert.deepEqual(provisional.caps.over.map((o) => [o.label, o.overCents]), [['Divers', 5500]]);
    assert.equal(j.canClose, true, 'un poste en dépassement ne bloque pas la clôture');

    const r = await t.bpm.finalizeClosing(t.ctx, { requestKey: key('fin'), periodKey: '2026-11', expectedResultCents: j.closing.preview.resultCents });
    assert.deepEqual(r.closure.capsCents, { 'std:divers': 10000 });
    assert.deepEqual(r.closure.bilan.caps.over.map((o) => [o.label, o.capCents, o.paidCents, o.overCents]), [['Divers', 10000, 15500, 5500]]);

    // Le plafond est relevé ensuite : novembre garde son dépassement, décembre suit le nouveau plafond.
    await t.setCap(500);
    const nov = t.bpm.reads.capsReview(t.ctx, { period: '2026-11' }).centers.find((c) => c.ref === 'std:divers');
    assert.equal(nov.capCents, 10000);
    assert.equal(nov.paidOverCents, 5500);
    const dec = t.bpm.reads.capsReview(t.ctx, { period: '2026-12' }).centers.find((c) => c.ref === 'std:divers');
    assert.equal(dec.capCents, 50000);
    j = t.bpm.closingJourney(t.ctx);
    assert.equal(j.period.key, '2026-12');
  });
});

test('bilan provisoire : tous les postes en dépassement, avec leur montant', async () => {
  const t = await setup();
  const b = t.bpm.bilans.build(t.ctx, { key: '2026-11', start: '2026-11-01', end: '2026-11-30', closureId: null });
  assert.equal(b.caps.overCount, 1);
  assert.equal(b.caps.overCents, 5500);
  assert.match(b.highlights.find((h) => h.kind === 'caps').text, /« Divers » en dépassement de 55,00/);
});
