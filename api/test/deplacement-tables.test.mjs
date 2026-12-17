// Une collection qui change de section change de table : à l'ouverture, le moteur renomme sa table et met PARAM_tables à
// jour, sans rien copier ni effacer (ex. `parameters` : SY_parameters → REG_parameters, section technique Réglages).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { relocationsOf, tableOf } from '../src/socle/data/engines/tables.mjs';
import { makeSocle, rejects } from './helpers.mjs';

/** Remet une base dans l'état d'avant : la collection `parameters` rangée dans le système (SY_parameters). */
function asBefore(file) {
  const db = new DatabaseSync(file);
  db.exec(`ALTER TABLE REG_parameters RENAME TO SY_parameters;
    DROP INDEX IF EXISTS REG_parameters_user; CREATE INDEX SY_parameters_user ON SY_parameters (user_id);
    UPDATE PARAM_tables SET table_name = 'SY_parameters', section = 'SY' WHERE collection = 'parameters';`);
  db.close();
}
const KEY = 'format.pourcentage.decimales';
const value = (socle, k) => socle.parameters.value(socle.stateOf(null), k);
const tablesIn = (file) => {
  const db = new DatabaseSync(file);
  try {
    return {
      registry: { ...db.prepare("SELECT table_name, section FROM PARAM_tables WHERE collection = 'parameters'").get() },
      names: db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('SY_parameters', 'REG_parameters')").all().map((r) => r.name).sort(),
      rows: Object.fromEntries(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('SY_parameters', 'REG_parameters')").all()
        .map((r) => [r.name, db.prepare(`SELECT COUNT(*) AS n FROM "${r.name}"`).get().n])),
    };
  } finally {
    db.close();
  }
};

test('catalogue : les paramètres du site sont rangés dans la section Réglages (REG_parameters)', () => {
  assert.equal(tableOf('parameters'), 'REG_parameters');
  assert.deepEqual(relocationsOf(new Map([['parameters', 'SY_parameters'], ['users', 'SY_users']])),
    [{ collection: 'parameters', from: 'SY_parameters', to: 'REG_parameters', section: 'REG' }]);
  assert.deepEqual(relocationsOf(new Map([['parameters', 'REG_parameters']])), []);
});

test('SQLite : une base où les paramètres sont encore dans SY_parameters les retrouve dans REG_parameters, valeurs gardées', async () => {
  const { socle, dataFile, reload } = await makeSocle();
  await socle.modules.administration.setParameter(KEY, { value: 0, expectedRevision: 0, note: 'Essai' });
  const file = dataFile.replace(/\.json$/, '.sqlite');
  await socle.close();
  asBefore(file);
  assert.deepEqual(tablesIn(file).registry, { table_name: 'SY_parameters', section: 'SY' });
  const again = await reload();
  // Les valeurs réglées sont relues telles quelles, depuis la nouvelle table.
  assert.equal(value(again, KEY), 0);
  assert.equal(value(again, 'bpm.verrouCycleSuivant'), false);
  assert.deepEqual((await again.data.describe()).engine.relocated.tables, [{ collection: 'parameters', from: 'SY_parameters', to: 'REG_parameters' }]);
  await again.close();
  const after = tablesIn(file);
  assert.deepEqual(after.registry, { table_name: 'REG_parameters', section: 'REG' });
  assert.deepEqual(after.names, ['REG_parameters']);
  // Une seconde ouverture ne trouve plus rien à déplacer.
  const third = await reload();
  assert.equal(value(third, KEY), 0);
  await third.close();
  assert.deepEqual(tablesIn(file).names, ['REG_parameters']);
});

test('SQLite : si la table d’arrivée existe déjà, rien n’est déplacé et l’ouverture s’arrête', async () => {
  const { socle, dataFile, reload } = await makeSocle();
  const file = dataFile.replace(/\.json$/, '.sqlite');
  await socle.close();
  asBefore(file);
  const db = new DatabaseSync(file);
  db.exec('CREATE TABLE REG_parameters (id TEXT PRIMARY KEY, user_id TEXT, revision INTEGER NOT NULL, data TEXT NOT NULL)');
  db.close();
  await rejects(reload(), 'PERSISTENCE_UNAVAILABLE');
  const after = tablesIn(file);
  assert.deepEqual(after.registry, { table_name: 'SY_parameters', section: 'SY' });
  assert.ok(after.rows.SY_parameters > 0, 'les paramètres restent dans leur table d’origine');
});
