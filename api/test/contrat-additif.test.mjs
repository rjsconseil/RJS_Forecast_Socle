import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { champsRetires, cheminsDesChamps, contratsEcritureRetires, routesRetirees } from '../scripts/contrat-additif.mjs';

test('l’API ne fait qu’ajouter : un retrait de route ou de champ est repéré, un ajout jamais', () => {
  const avant = { bpm: ['GET /api/bpm/a', 'POST /api/bpm/b'], 'couche HTTP': ['GET /api/health'] };
  assert.deepEqual(routesRetirees(avant, { bpm: ['GET /api/bpm/a', 'POST /api/bpm/b', 'GET /api/bpm/c'], 'couche HTTP': ['GET /api/health'] }), []);
  assert.deepEqual(routesRetirees(avant, { bpm: ['GET /api/bpm/a', 'POST /api/bpm/b2'], 'couche HTTP': ['GET /api/health'] }), ['POST /api/bpm/b']);
  // Une route qui change de module n'est pas un retrait.
  assert.deepEqual(routesRetirees(avant, { budget: ['GET /api/bpm/a'], bpm: ['POST /api/bpm/b'], 'couche HTTP': ['GET /api/health'] }), []);
  assert.deepEqual([...cheminsDesChamps({ a: { b: 1 }, l: [{ x: 1 }, { y: 2 }] })], ['a', 'a.b', 'l', 'l[].x', 'l[].y']);
  assert.deepEqual(champsRetires({ a: { b: 1, c: 2 } }, { a: { b: 1, d: 3 } }), ['a.c']);
  assert.deepEqual(champsRetires({ a: 1 }, { a: 1, z: 2 }), []);

  const ecrAvant = { 'POST /api/projects': { status: 201, requestFields: ['title', 'priority'], responseFields: ['project', 'project.id'] } };
  assert.deepEqual(contratsEcritureRetires(ecrAvant, {
    'POST /api/projects': { status: 201, requestFields: ['title', 'priority', 'note'], responseFields: ['project', 'project.id', 'project.revision'] },
  }), []);
  assert.deepEqual(contratsEcritureRetires(ecrAvant, {
    'POST /api/projects': { status: 201, requestFields: ['title'], responseFields: ['project'] },
  }), ['POST /api/projects [request] : priority', 'POST /api/projects [response] : project.id']);
});

test('la photo des routes, des écritures POST/PUT et les réponses de recette se lisent comme contrat additif', () => {
  const routes = JSON.parse(readFileSync(new URL('./contrat/routes-api.json', import.meta.url), 'utf8'));
  assert.deepEqual(routesRetirees(routes, routes), []);
  const ecritures = JSON.parse(readFileSync(new URL('./contrat/ecritures-api.json', import.meta.url), 'utf8'));
  assert.ok(Object.keys(ecritures).length >= 50, 'au moins 50 routes POST/PUT critiques figées (dont /api/financement/*)');
  assert.equal(Object.keys(ecritures).filter((r) => r.includes('/api/financement/')).length, 12, 'les 12 écritures /api/financement/* doivent être sous contrat');
  assert.deepEqual(contratsEcritureRetires(ecritures, ecritures), []);
  const recette = JSON.parse(readFileSync(new URL('../../web/src/app/bpm/testing/api-fixtures.json', import.meta.url), 'utf8'));
  assert.ok(cheminsDesChamps(recette).size > 100, 'les réponses de recette décrivent les champs de l’API');
});
