// Domaine PARAM_ : une base dont les tables techniques portent encore leur ancien nom (SY_store, SY_tables, SY_journal,
// SY_partitions) les retrouve sous leur nouveau nom (PARAM_…) à l'ouverture, données gardées, rien n'est copié.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { RENOMMAGES } from '../src/socle/data/engines/tables-techniques.mjs';
import { makeSocle } from './helpers.mjs';

const tables = (file) => {
  const db = new DatabaseSync(file);
  try {
    const noms = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND (name LIKE 'SY\\_%' ESCAPE '\\' OR name LIKE 'PARAM\\_%' ESCAPE '\\')").all().map((r) => r.name);
    const index = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL AND (name LIKE 'SY\\_journal%' ESCAPE '\\' OR name LIKE 'PARAM\\_journal%' ESCAPE '\\')").all().map((r) => r.name).sort();
    const journal = noms.includes('PARAM_journal') ? db.prepare('SELECT COUNT(*) AS n FROM PARAM_journal').get().n : db.prepare('SELECT COUNT(*) AS n FROM SY_journal').get().n;
    return { noms: noms.sort(), index, journal };
  } finally { db.close(); }
};

test('SQLite : les tables techniques SY_ d’une ancienne base deviennent PARAM_, données gardées', async () => {
  const { socle, dataFile, reload } = await makeSocle();
  await socle.modules.administration.setParameter('format.pourcentage.decimales', { value: 0, expectedRevision: 0, note: 'Essai' });
  const file = dataFile.replace(/\.json$/, '.sqlite');
  await socle.close();
  const avant = tables(file);
  assert.ok(avant.journal > 0);
  // Remet la base dans l'état d'avant le 17/12/2026 : anciens noms de tables et d'index.
  const db = new DatabaseSync(file);
  for (const [ancien, nouveau] of Object.entries(RENOMMAGES)) {
    if (!avant.noms.includes(nouveau)) continue;
    for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND sql IS NOT NULL").all(nouveau)) db.exec(`DROP INDEX "${name}"`);
    db.exec(`ALTER TABLE "${nouveau}" RENAME TO "${ancien}"`);
  }
  db.exec('CREATE INDEX SY_journal_user ON SY_journal (user_id, seq)');
  db.close();
  assert.ok(tables(file).noms.includes('SY_journal'));
  const again = await reload();
  assert.equal(again.parameters.value(again.stateOf(null), 'format.pourcentage.decimales'), 0);
  await again.close();
  const apres = tables(file);
  assert.deepEqual(apres.noms.filter((n) => Object.keys(RENOMMAGES).includes(n)), [], 'plus aucune table technique sous son ancien nom');
  assert.equal(apres.journal, avant.journal, 'le journal est gardé tel quel');
  assert.deepEqual(apres.index, ['PARAM_journal_at', 'PARAM_journal_user']);
});
