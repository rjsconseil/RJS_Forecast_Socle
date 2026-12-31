// Exports CSV de l'inspecteur : une cellule ne peut pas devenir une formule de tableur, et un retour chariot reste dans sa cellule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCsv } from '../../m_moteur/api/m_objects/m_inspector.mjs';

const cellule = (v) => toCsv([{ v }], ['v']).slice(2, -1);

test('export CSV : formules neutralisées (chaînes et tableaux), nombres gardés, retours chariot protégés', () => {
  assert.equal(cellule('=1+1'), "'=1+1");
  assert.equal(cellule('-2+3+cmd|x'), "'-2+3+cmd|x");
  assert.equal(cellule(['=CMD|x', 'suite']), "'=CMD|x|suite");
  assert.equal(cellule(['+1+1']), "'+1+1");
  assert.equal(cellule(['\r=1+1']), "\"'\r=1+1\"");
  assert.equal(cellule('-12'), '-12');
  assert.equal(cellule('-12.5'), '-12.5');
  assert.equal(cellule(-12.5), '-12.5');
  assert.equal(cellule(true), 'true');
  assert.equal(cellule('a\rb'), '"a\rb"');
});
