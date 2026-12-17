// Les listes fermées des garanties de la base (base-de-donnees/schema/declarations.mjs) reprennent exactement celles du code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LISTES_GARANTIES as L } from '../../base-de-donnees/schema/declarations.mjs';
import { DIRECTIONS } from '../src/modules/budget/views.mjs';
import { FUNDING_SOURCES, OVERRUN_STATUS } from '../src/modules/budget/funding-rules.mjs';
import { CADENCES } from '../src/modules/cycle/cadences.mjs';
import { TASK_STATUSES } from '../src/modules/core/rules.mjs';
import { LISTES_SYSTEME } from '../src/socle/listes-systeme.mjs';

const trie = (l) => [...l].sort();

test('garanties : les listes contrôlées par la base sont celles du code', () => {
  assert.deepEqual(trie(L.sens), trie(DIRECTIONS));
  assert.deepEqual(trie(L.statutTache), trie(TASK_STATUSES));
  assert.deepEqual(trie(L.cadence), trie(CADENCES));
  assert.deepEqual(trie(L.source), trie(FUNDING_SOURCES));
  assert.deepEqual(trie(L.statutDepassement), trie(Object.keys(OVERRUN_STATUS)));
  const demandes = LISTES_SYSTEME.find((l) => l.key === 'demandes.statut').valeurs.map((v) => v.cle);
  assert.deepEqual(trie(L.statutDemande), trie(demandes));
});
