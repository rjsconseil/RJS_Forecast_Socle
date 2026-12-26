// Garde-fou « aucun calcul métier en JavaScript » (scripts/controle-calculs-js.mjs) : plafonds par famille.
import test from 'node:test';
import assert from 'node:assert/strict';
import { familleDe, scan, verify, METIER } from '../../scripts/controle-calculs-js.mjs';

test('calculs JS : chaque famille métier reste sous son plafond', () => {
  const rapport = scan();
  assert.deepEqual(verify(rapport).problems, []);
  for (const f of rapport.fonctions) assert.ok(f.calculs > 0 && f.lignes.length > 0);
  assert.ok(METIER.every((f) => typeof f === 'string'));
});

test('calculs JS : familles des fichiers', () => {
  assert.equal(familleDe('modules/budget/funding-rules.mjs'), 'financement');
  assert.equal(familleDe('modules/budget/lines.mjs'), 'budget');
  assert.equal(familleDe('modules/mon-projet-de-vie/closing.mjs'), 'cycle');
  assert.equal(familleDe('modules/mon-projet-de-vie/life.mjs'), 'mon-projet-de-vie');
  assert.equal(familleDe('socle/calc/formula.mjs'), 'reglages');
  assert.equal(familleDe('socle/validation.mjs'), 'technique');
});
