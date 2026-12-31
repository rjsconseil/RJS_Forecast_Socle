// Les listes fermées des garanties de la base (base-de-donnees/schema/declarations.mjs) reprennent exactement celles du code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LISTES_GARANTIES as L } from '../../base-de-donnees/schema/declarations.mjs';
import { DIRECTIONS } from '../src/modules/budget/views.mjs';
import { FUNDING_SOURCES, OVERRUN_STATUS } from '../src/modules/budget/funding-rules.mjs';
import {
  ENVELOPE_STATUSES, FUNDING_SOURCES as FN_SOURCES, OVERRUN_REASONS as FN_OVERRUN_REASONS,
  OVERRUN_STATUSES as FN_OVERRUN_STATUSES, REQUEST_STATUSES as FN_REQUEST_STATUSES,
  RETURN_CADENCES as FN_RETURN_CADENCES, TASK_COST_MODES as FN_TASK_COST_MODES,
} from '../src/modules/financement/api.mjs';
import { CADENCES } from '../src/modules/cycle/cadences.mjs';
import { GOAL_TYPES } from '../src/modules/patrimoine/api.mjs';
import { TASK_STATUSES } from '../src/modules/core/rules.mjs';
import { LISTES_SYSTEME } from '../../m_moteur/api/m_settings/m_system_lists.mjs';

const trie = (l) => [...l].sort();

test('garanties : les listes contrôlées par la base sont celles du code', () => {
  assert.deepEqual(trie(L.sens), trie(DIRECTIONS));
  assert.deepEqual(trie(L.statutTache), trie(TASK_STATUSES));
  assert.deepEqual(trie(L.cadence), trie(CADENCES));
  // Une enveloppe peut réunir plusieurs sources ; une dépense n'en a qu'une.
  assert.deepEqual(trie(L.source), trie([...FUNDING_SOURCES, 'multi']));
  assert.deepEqual(trie(L.statutDepassement), trie(Object.keys(OVERRUN_STATUS)));
  const demandes = LISTES_SYSTEME.find((l) => l.key === 'demandes.statut').valeurs.map((v) => v.cle);
  assert.deepEqual(trie(L.statutDemande), trie(demandes));
  // Cohérence zone Financement (FN_) : mêmes listes entre declarations.mjs et modules/financement/api.mjs.
  assert.deepEqual(trie(L.source), trie([...FN_SOURCES, 'multi']));
  assert.deepEqual(trie(L.statutEnveloppe), trie(ENVELOPE_STATUSES));
  assert.deepEqual(trie(L.modeCoutTache), trie(FN_TASK_COST_MODES));
  assert.deepEqual(trie(L.statutDepassement), trie(FN_OVERRUN_STATUSES));
  assert.deepEqual(trie(L.raisonDepassement), trie(FN_OVERRUN_REASONS));
  assert.deepEqual(trie(L.statutDemande), trie(FN_REQUEST_STATUSES));
  assert.deepEqual(trie(L.cadenceRetour), trie(FN_RETURN_CADENCES));
  assert.deepEqual(trie(L.typeObjectif), trie(Object.keys(GOAL_TYPES)));
});
