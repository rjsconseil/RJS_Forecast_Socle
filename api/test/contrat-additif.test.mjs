import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { champsChubRetires, champsRetires, cheminsDesChamps, contratsEcritureRetires, routesRetirees } from '../scripts/contrat-additif.mjs';

test('l’API ne fait qu’ajouter : un retrait de route ou de champ est repéré, un ajout jamais', () => {
  const avant = { bpm: ['GET /api/mon-projet-de-vie/a', 'POST /api/mon-projet-de-vie/b'], 'couche HTTP': ['GET /api/health'] };
  assert.deepEqual(routesRetirees(avant, { bpm: ['GET /api/mon-projet-de-vie/a', 'POST /api/mon-projet-de-vie/b', 'GET /api/mon-projet-de-vie/c'], 'couche HTTP': ['GET /api/health'] }), []);
  assert.deepEqual(routesRetirees(avant, { bpm: ['GET /api/mon-projet-de-vie/a', 'POST /api/mon-projet-de-vie/b2'], 'couche HTTP': ['GET /api/health'] }), ['POST /api/mon-projet-de-vie/b']);
  // Une route qui change de module n'est pas un retrait.
  assert.deepEqual(routesRetirees(avant, { budget: ['GET /api/mon-projet-de-vie/a'], bpm: ['POST /api/mon-projet-de-vie/b'], 'couche HTTP': ['GET /api/health'] }), []);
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

test('demandes CHUB : une demande ou un champ retiré est repéré, un ajout jamais', () => {
  const avant = { 'CHUB.A': { entree: { id: 'texte' }, sortie: { total: 'nombre', 'liste[].x': 'date' } }, 'CHUB.B': { entree: {}, sortie: {} } };
  assert.deepEqual(champsChubRetires(avant, { ...avant, 'CHUB.C': { entree: {}, sortie: {} }, 'CHUB.A': { entree: { id: 'texte', note: 'facultatif' }, sortie: { total: 'nombre | vide', 'liste[].x': 'date' } } }), []);
  assert.deepEqual(champsChubRetires(avant, { 'CHUB.A': { entree: {}, sortie: { total: 'nombre' } } }), ['CHUB.A [envoyé] : id', 'CHUB.A [reçu] : liste[].x', 'CHUB.B (demande retirée)']);
  // L'inventaire des tables suit la base ; le reste de la réponse reste un contrat.
  const inventaire = { 'CHUB.OM.DIAGNOSTIC.LIRE': { entree: {}, sortie: { 'objects.foyers[].nom': 'texte', revision: 'nombre' } } };
  assert.deepEqual(champsChubRetires(inventaire, { 'CHUB.OM.DIAGNOSTIC.LIRE': { entree: {}, sortie: {} } }), ['CHUB.OM.DIAGNOSTIC.LIRE [reçu] : revision']);
  // Les champs de Programme qui répétaient ceux du noyau sont partis ; ailleurs, les mêmes noms restent un contrat.
  const doublon = { 'CHUB.PRG.TACHES.LISTER': { entree: {}, sortie: { 'items[].notes': 'texte', 'items[].title': 'texte' } }, 'CHUB.A': { entree: {}, sortie: { notes: 'texte' } } };
  const sansRien = { 'CHUB.PRG.TACHES.LISTER': { entree: {}, sortie: {} }, 'CHUB.A': { entree: {}, sortie: {} } };
  assert.deepEqual(champsChubRetires(doublon, sansRien), ['CHUB.A [reçu] : notes', 'CHUB.PRG.TACHES.LISTER [reçu] : items[].title']);
});

test('la photo des routes, des écritures POST/PUT et les réponses de recette se lisent comme contrat additif', () => {
  const routes = JSON.parse(readFileSync(new URL('./contrat/routes-api.json', import.meta.url), 'utf8'));
  assert.deepEqual(routesRetirees(routes, routes), []);
  const ecritures = JSON.parse(readFileSync(new URL('./contrat/ecritures-api.json', import.meta.url), 'utf8'));
  assert.ok(Object.keys(ecritures).length >= 50, 'au moins 50 routes POST/PUT critiques figées (dont /api/financement/*)');
  assert.equal(Object.keys(ecritures).filter((r) => r.includes('/api/financement/')).length, 13, 'les 13 écritures /api/financement/* doivent être sous contrat');
  assert.deepEqual(contratsEcritureRetires(ecritures, ecritures), []);
  const recette = JSON.parse(readFileSync(new URL('../../web/src/app/mon-projet-de-vie/testing/api-fixtures.json', import.meta.url), 'utf8'));
  assert.ok(cheminsDesChamps(recette).size > 100, 'les réponses de recette décrivent les champs de l’API');
});
