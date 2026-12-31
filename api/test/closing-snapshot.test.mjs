// La clôture est rejouable. Chaque tentative doit repartir de ses propres données, même à solde égal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { at, camille, key, makeSocle, operation, TODAY } from './helpers.mjs';

const input = () => ({ requestKey: key(), periodKey: '2026-08', expectedResultCents: 0 });
const count = (s, collection) => Object.keys(s.state[collection]).length;

for (const command of ['closePeriod', 'finalizeClosing']) {
  test(`${command} · une écriture concurrente à solde identique renouvelle le bilan et les sources`, async (t) => {
    const { socle: s, pgUrl } = await makeSocle();
    t.after(() => s.close());
    const { ctx } = await camille(s);
    const other = await createSocle({ pgUrl, modules: SOCLE_MODULES });
    t.after(() => other.close());

    // Intercaler une vraie écriture entre calcul et commit. La base refuse la révision périmée.
    const engine = s.store.engine;
    const commit = engine.commit.bind(engine);
    t.mock.method(engine, 'commit', async (...args) => {
      await operation(other, ctx, { direction: 'income', label: 'Prime', amount: 120, date: '2026-08-10' });
      await operation(other, ctx, { direction: 'charge', label: 'Chaise', amount: 120, date: '2026-08-12' });
      return commit(...args);
    }, { times: 1 });

    const payload = input();
    const { closure } = await s.modules['mon-projet-de-vie'][command](ctx, payload);
    assert.equal(s.store.stats.retries, 1);
    assert.equal(closure.resultCents, 0);
    assert.equal(closure.figures['bpm.revenus'].value, 120);
    assert.equal(closure.figures['bpm.charges'].value, 120);
    assert.deepEqual([...closure.sourceOperationIds].sort(), Object.keys(s.state.operations).sort());
    assert.equal(closure.bilan.flows.receivedCents, 12000);
    assert.equal(closure.bilan.flows.spentCents, 12000);
    assert.equal(closure.bilan.biggest.label, 'Chaise');
    assert.equal(closure.bilan.patrimoine.capitalizedCents, 0);
    assert.equal(closure.bilan.recordedAt, TODAY);
    if (closure.journey) assert.equal(closure.journey.finalizedAt, TODAY);

    // Un rejeu avec la même clé relit le premier bilan et conserve le jour d'enregistrement.
    const replay = await at('2026-11-04', () => s.modules['mon-projet-de-vie'][command](ctx, payload));
    assert.equal(replay.replayed, true);
    assert.deepEqual(replay.closure.bilan, closure.bilan);
    const [record] = Object.values(s.state.closures);
    assert.equal(record.revision, 1);
    const [cap] = Object.values(s.state.capitalizations);
    assert.equal(cap.sourceId, record.id);
    assert.equal(cap.sourceKind, 'closure');
    assert.equal(closure.capitalizationId, cap.id);
    assert.equal(count(s, 'closures'), 1);
    assert.equal(count(s, 'capitalizations'), 1);
  });

  test(`${command} · un défaut de calcul du bilan laisse le cycle ouvert et son résultat non capitalisé`, async (t) => {
    const { socle: s } = await makeSocle();
    t.after(() => s.close());
    const { ctx } = await camille(s);
    const payload = input();
    const bpm = s.modules['mon-projet-de-vie'];
    t.mock.method(bpm.bilans, 'forClosure', () => {
      throw Object.assign(new Error('Calcul impossible'), { code: 'FORMULA_INVALID' });
    }, { times: 1 });
    await assert.rejects(bpm[command](ctx, payload), { code: 'FORMULA_INVALID' });
    assert.equal(count(s, 'closures'), 0);
    assert.equal(count(s, 'capitalizations'), 0);
    assert.ok((await bpm[command](ctx, payload)).closure.bilan);
  });
}

test('clôture · sans contrôle d’intégrité, l’utilisateur voit le blocage et ne peut pas finaliser', async (t) => {
  const { socle: s } = await makeSocle();
  t.after(() => s.close());
  const { ctx } = await camille(s);
  const bpm = s.modules['mon-projet-de-vie'];
  t.mock.method(s.inspector, 'checks', () => { throw new Error('Contrôle interrompu'); });
  const journey = bpm.closingJourney(ctx);
  assert.equal(journey.canClose, false);
  const integrity = journey.checks.items.find((c) => c.key === 'integrity');
  assert.equal(integrity.state, 'fail');
  assert.match(integrity.value, /indisponible/);
  await assert.rejects(bpm.finalizeClosing(ctx, input()), { code: 'CLOSING_INCOHERENT' });
  await assert.rejects(bpm.closePeriod(ctx, input()), { code: 'CLOSING_INCOHERENT' });
  assert.equal(count(s, 'closures'), 0);
  assert.equal(count(s, 'capitalizations'), 0);
});
