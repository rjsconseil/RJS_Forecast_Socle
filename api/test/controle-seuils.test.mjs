// Garde-fou des seuils (scripts/controle-seuils.mjs) : aucune borne de saisie métier écrite en dur dans le serveur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { plafond, releveSeuils, verifier } from '../../scripts/controle-seuils.mjs';

test('contrôle des seuils : aucune borne de saisie métier écrite en dur (plafond 0)', () => {
  assert.equal(plafond(), 0);
  assert.deepEqual(verifier(), [], JSON.stringify(releveSeuils()));
});
