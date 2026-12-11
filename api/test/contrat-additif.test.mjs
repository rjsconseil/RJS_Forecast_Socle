import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { champsRetires, cheminsDesChamps, routesRetirees } from '../scripts/contrat-additif.mjs';

test('l’API ne fait qu’ajouter : un retrait de route ou de champ est repéré, un ajout jamais', () => {
  const avant = { bpm: ['GET /api/bpm/a', 'POST /api/bpm/b'], 'couche HTTP': ['GET /api/health'] };
  assert.deepEqual(routesRetirees(avant, { bpm: ['GET /api/bpm/a', 'POST /api/bpm/b', 'GET /api/bpm/c'], 'couche HTTP': ['GET /api/health'] }), []);
  assert.deepEqual(routesRetirees(avant, { bpm: ['GET /api/bpm/a', 'POST /api/bpm/b2'], 'couche HTTP': ['GET /api/health'] }), ['POST /api/bpm/b']);
  // Une route qui change de module n'est pas un retrait.
  assert.deepEqual(routesRetirees(avant, { budget: ['GET /api/bpm/a'], bpm: ['POST /api/bpm/b'], 'couche HTTP': ['GET /api/health'] }), []);
  assert.deepEqual([...cheminsDesChamps({ a: { b: 1 }, l: [{ x: 1 }, { y: 2 }] })], ['a', 'a.b', 'l', 'l[].x', 'l[].y']);
  assert.deepEqual(champsRetires({ a: { b: 1, c: 2 } }, { a: { b: 1, d: 3 } }), ['a.c']);
  assert.deepEqual(champsRetires({ a: 1 }, { a: 1, z: 2 }), []);
});

test('la photo des routes et les réponses de recette se lisent comme contrat additif', () => {
  const routes = JSON.parse(readFileSync(new URL('./contrat/routes-api.json', import.meta.url), 'utf8'));
  assert.deepEqual(routesRetirees(routes, routes), []);
  const recette = JSON.parse(readFileSync(new URL('../../web/src/app/bpm/testing/api-fixtures.json', import.meta.url), 'utf8'));
  assert.ok(cheminsDesChamps(recette).size > 100, 'les réponses de recette décrivent les champs de l’API');
});
