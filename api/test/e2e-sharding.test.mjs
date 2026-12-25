// Sharding CI E2E Chromium : garantit que la répartition en lots couvre 100 % des étapes sans oubli ni doublon.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ETAPES_E2E, etapesDuLotE2e, lireLotE2e } from '../../scripts/e2e-lots.mjs';

test('sharding E2E · 2 lots couvrent 100 % des étapes sans doublon ni oubli et respectent les lectures avant écritures', () => {
  const lot1 = etapesDuLotE2e(1, 2);
  const lot2 = etapesDuLotE2e(2, 2);
  assert.ok(lot1.length >= 1 && lot2.length >= 1, 'aucun lot vide');
  const reunion = [...lot1, ...lot2];
  assert.equal(new Set(reunion).size, reunion.length, 'aucun doublon entre lots');
  assert.deepEqual([...reunion].sort(), [...ETAPES_E2E].sort(), 'réunion exacte de toutes les étapes E2E');
  // Dans le lot 1, les captures d'écrans (lecture seule) passent strictement avant tout scénario d'écriture.
  assert.ok(lot1.indexOf('ecrans') >= 0 && lot1.indexOf('ecrans') < lot1.indexOf('gestes'));
  assert.ok(lot1.indexOf('ecrans') < lot1.indexOf('mpv'));
  // Le scénario 7 mois (`projets`, ~50 % du temps total) tourne isolé en parallèle dans le lot 2.
  assert.deepEqual(lot2, ['projets']);

  assert.deepEqual(etapesDuLotE2e(1, 1), [...ETAPES_E2E]);
  assert.deepEqual(lireLotE2e('1/2'), { index: 1, total: 2 });
  assert.equal(lireLotE2e(undefined), null);
  assert.throws(() => lireLotE2e('0/2'));
  assert.throws(() => lireLotE2e('3/2'));
  assert.throws(() => lireLotE2e('abc'));
});
