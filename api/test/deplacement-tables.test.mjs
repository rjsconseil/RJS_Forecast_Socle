// Une collection qui change de section change de table : à l'ouverture, le moteur renomme sa table et met PARAM_tables à
// jour, sans rien copier ni effacer (ex. `parameters` : SY_parameters → REG_parameters, section technique Réglages).
// Le renommage lui-même est essayé sur PostgreSQL dans sgbd.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { relocationsOf, tableOf } from '../src/socle/data/engines/tables.mjs';

test('catalogue : les paramètres du site sont rangés dans la section Réglages (REG_parameters)', () => {
  assert.equal(tableOf('parameters'), 'REG_parameters');
  assert.deepEqual(relocationsOf(new Map([['parameters', 'SY_parameters'], ['users', 'SY_users']])),
    [{ collection: 'parameters', from: 'SY_parameters', to: 'REG_parameters', section: 'REG' }]);
  assert.deepEqual(relocationsOf(new Map([['parameters', 'REG_parameters']])), []);
});
