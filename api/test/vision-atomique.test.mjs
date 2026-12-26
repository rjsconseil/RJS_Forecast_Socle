import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSocle, camille, rejects } from './helpers.mjs';

async function contexte(t) {
  const { socle } = await makeSocle();
  t.after(() => socle.close());
  const { ctx, bundle } = await camille(socle);
  const lire = () => ({
    composition: socle.state.bpmCompositions[bundle.bpmCompositionId],
    budget: socle.state.budgets[bundle.budgetId],
    patrimoine: socle.state.patrimoines[bundle.patrimoineId],
    revision: socle.state.revision,
  });
  const { composition, patrimoine } = lire();
  const cap = {
    expectedRevision: composition.revision, horizonYears: 11, savingsTarget: 250,
    wealthTarget: { expectedRevision: patrimoine.revision, objective: 65000 },
  };
  return { ctx, socle, lire, cap, enregistrer: (body) => socle.modules['mon-projet-de-vie'].updateVision(ctx, body) };
}

test('cap combiné · une révision par propriétaire, une commande et un seul enregistrement', async (t) => {
  const { lire, enregistrer, cap } = await contexte(t);
  const avant = lire();
  const result = await enregistrer(cap);
  const apres = lire();
  assert.equal(apres.patrimoine.objectiveCents, 6500000);
  assert.equal(apres.patrimoine.horizonYears, 11);
  assert.equal(apres.budget.savingsTargetCents, 25000);
  assert.equal(apres.revision, avant.revision + 1);
  for (const owner of ['composition', 'budget', 'patrimoine']) {
    assert.equal(apres[owner].revision, avant[owner].revision + 1);
    assert.equal(apres[owner].lastChange.command, 'updateVision');
  }
  assert.equal(result.revision, apres.composition.revision);
  assert.equal(result.vision.horizonYears, 11);
});

test('cap combiné · les deux versions sont obligatoires, toute erreur annule même la première modification', async (t) => {
  const { lire, enregistrer, cap } = await contexte(t);
  const avant = lire();
  for (const wealthTarget of [null, {}, { objective: 50 }, { expectedRevision: 1 }, { ...cap.wealthTarget, objective: -1 }]) {
    await rejects(enregistrer({ ...cap, wealthTarget }), 'VALIDATION');
    assert.deepEqual(lire(), avant);
  }
  await rejects(enregistrer({ ...cap, expectedRevision: 900 }), 'STALE_VERSION');
  assert.deepEqual(lire(), avant);
});

test('cap combiné · un autre écran a déjà changé le patrimoine, aucun écrasement partiel', async (t) => {
  const { ctx, socle, lire, enregistrer, cap } = await contexte(t);
  await socle.modules.patrimoine.updatePatrimoine(ctx, lire().patrimoine.id, { ...cap.wealthTarget, objective: 52000 });
  const avant = lire();
  await rejects(enregistrer(cap), 'STALE_VERSION');
  assert.deepEqual(lire(), avant);
  assert.equal(lire().patrimoine.objectiveCents, 5200000);
});

test('cap combiné · retirer la cible explicitement, sans modifier le point de départ ni les hypothèses', async (t) => {
  const { lire, enregistrer, cap } = await contexte(t);
  const avant = lire().patrimoine;
  await enregistrer({ expectedRevision: cap.expectedRevision, savingsTarget: 0,
    wealthTarget: { ...cap.wealthTarget, objective: null, openingStock: 999 } });
  const { patrimoine, budget } = lire();
  assert.equal(patrimoine.objectiveCents, null);
  assert.equal(patrimoine.openingStockCents, avant.openingStockCents);
  assert.equal(patrimoine.horizonYears, avant.horizonYears);
  assert.equal(patrimoine.annualReturnPct, avant.annualReturnPct);
  assert.equal(patrimoine.inflationPct, avant.inflationPct);
  assert.equal(patrimoine.contributionCents, avant.contributionCents);
  assert.equal(budget.savingsTargetCents, 0);
});
