// ID_CYCLE (règle de Roosevelt du 10/12/2026) : chaque cycle ouvert reçoit une fois un identifiant MMMAA_NNNNN,
// enregistré dans la section Cycles (table CL_cycles), gardé par sa clôture et lu partout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { at, key, makeSocle, makeUser } from './helpers.mjs';
import { CYCLE_ID_PATTERN, cycleIdOf, periodByKey, periodContaining } from '../src/modules/cycle/api.mjs';
import { tableOf } from '../../m_moteur/api/m_storage/m_table_names.mjs';

const opened = (socle, cycleLinkId) =>
  Object.values(socle.state.cycles).filter((c) => c.cycleLinkId === cycleLinkId).sort((a, b) => a.rank - b.rank).map((c) => c.idCycle);

test('format MMMAA_NNNNN : mois où le cycle commence, année sur deux chiffres, rang sur cinq chiffres', () => {
  const first = periodByKey('2026-11', 1);
  assert.equal(cycleIdOf(first, first.index), 'NOV26_00001');
  assert.equal(cycleIdOf(periodByKey('2026-12', 1), first.index), 'DEC26_00002');
  assert.equal(cycleIdOf(periodByKey('2027-01', 1), first.index), 'JAN27_00003');
  // Jour d'ancrage au 25 : le cycle du 25 févr. au 24 mars porte le mois où il commence.
  const feb = periodContaining('2027-03-01', 25);
  assert.equal(cycleIdOf(feb, first.index), 'FEV27_00004');
  // Le rang ne coupe pas au-delà de 99 999.
  assert.equal(cycleIdOf({ ...first, index: first.index + 100000 }, first.index).split('_')[1], '100001');
  for (const id of ['NOV26_00001', 'AOU27_00010']) assert.match(id, CYCLE_ID_PATTERN);
  assert.equal(cycleIdOf(first, first.index + 1), null, 'aucun ID avant le premier cycle');
});

test('les cycles sont rangés dans la zone Moteur (M_cycles)', () => {
  assert.equal(tableOf('cycles'), 'M_cycles');
});

test('ouverture : le premier cycle reçoit son ID avec l\'utilisateur, les suivants à leur ouverture, une seule fois', async () => {
  const { socle } = await makeSocle();
  const { ctx, bundle } = await at('2026-11-15', () => makeUser(socle, { openingStock: 1000, anchorDay: 1, cycleStartDate: '2026-11-01' }));
  assert.deepEqual(opened(socle, bundle.cycleLinkId), ['NOV26_00001']);

  // Le temps passe : la lecture donne déjà l'ID, l'ouverture l'enregistre une fois.
  await at('2027-01-10', async () => {
    const clock = socle.modules['mon-projet-de-vie'].cycleClock(ctx);
    assert.deepEqual([clock.current.idCycle, clock.current.opened], ['JAN27_00003', false]);
    const rev = socle.state.revision;
    const r = await socle.modules['mon-projet-de-vie'].openCycles(ctx);
    assert.equal(r.opened, 2);
    assert.deepEqual([r.clock.current.idCycle, r.clock.current.opened], ['JAN27_00003', true]);
    assert.deepEqual(opened(socle, bundle.cycleLinkId), ['NOV26_00001', 'DEC26_00002', 'JAN27_00003']);
    const again = await socle.modules['mon-projet-de-vie'].openCycles(ctx);
    assert.equal(again.opened, 0);
    assert.equal(socle.state.revision, rev + 1, 'aucune écriture quand tout est enregistré');
  });
});

test('clôture : elle garde l\'ID du cycle clos et ouvre le suivant ; l\'ID est figé ensuite', async () => {
  const { socle } = await makeSocle();
  const { ctx, bundle } = await at('2026-11-15', () => makeUser(socle, { openingStock: 1000, anchorDay: 1, cycleStartDate: '2026-11-01' }));
  await at('2026-12-02', async () => {
    const r = await socle.modules['mon-projet-de-vie'].closePeriod(ctx, { requestKey: key('clo'), periodKey: '2026-11' });
    assert.equal(r.closure.idCycle, 'NOV26_00001');
    assert.deepEqual(opened(socle, bundle.cycleLinkId), ['NOV26_00001', 'DEC26_00002']);
    assert.equal(socle.modules['mon-projet-de-vie'].closures(ctx)[0].idCycle, 'NOV26_00001');
    assert.equal(socle.modules['mon-projet-de-vie'].dashboard(ctx, { periodKey: '2026-11' }).period.idCycle, 'NOV26_00001');
  });
});

test('reconfiguration avant toute clôture : les cycles enregistrés sont renumérotés, sans doublon', async () => {
  const { socle } = await makeSocle();
  const { ctx, bundle } = await at('2026-12-10', () => makeUser(socle, { openingStock: 1000, anchorDay: 1, cycleStartDate: '2026-11-01' }));
  assert.deepEqual(opened(socle, bundle.cycleLinkId), ['NOV26_00001', 'DEC26_00002']);
  await at('2026-12-10', async () => {
    const cycle = socle.state.cycleLinks[bundle.cycleLinkId];
    await socle.modules['mon-projet-de-vie'].configureCycle(ctx, { anchorDay: 1, startDate: '2026-12-01', expectedRevision: cycle.revision });
    const ids = opened(socle, bundle.cycleLinkId);
    assert.equal(ids[0], 'DEC26_00001');
    assert.equal(new Set(Object.values(socle.state.cycles).filter((c) => c.cycleLinkId === bundle.cycleLinkId).map((c) => c.periodKey)).size, ids.length);
  });
});
