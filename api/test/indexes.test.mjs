import test from 'node:test';
import assert from 'node:assert/strict';
import { tous, objectsWith } from '../../m_moteur/api/m_storage/m_memory_index.mjs';

test('tous : objets dans l’ordre, liste figée et mémorisée sur une collection gelée', () => {
  const c = Object.freeze({ a: { id: 'a', k: 1 }, b: { id: 'b', k: 2 }, c: { id: 'c', k: 1 } });
  const liste = tous(c);
  assert.deepEqual(liste.map((o) => o.id), ['a', 'b', 'c']);
  assert.ok(Object.isFrozen(liste));
  assert.equal(tous(c), liste, 'même collection → même liste');
  assert.deepEqual(objectsWith(c, 'k', 1).map((o) => o.id), ['a', 'c']);
});

test('tous : recalculé sur un brouillon, vide sans collection', () => {
  const brouillon = { a: { id: 'a' } };
  assert.deepEqual(tous(brouillon).map((o) => o.id), ['a']);
  brouillon.b = { id: 'b' };
  assert.deepEqual(tous(brouillon).map((o) => o.id), ['a', 'b']);
  assert.deepEqual(tous(undefined), []);
});
