// Section Réglages : journal des réglages (qui a changé quoi, quand) et points de restauration (REG_settings_snapshots).
import test from 'node:test';
import assert from 'node:assert/strict';
import { tableOf } from '../src/socle/data/engines/tables.mjs';
import { DatabaseSync } from 'node:sqlite';
import { camille, makeSocle, rejects } from './helpers.mjs';

const PCT = 'format.pourcentage.decimales';
const TABLE = 'format.montant.tableau.decimales';
const value = (socle, k) => socle.parameters.value(socle.stateOf(null), k);
const rev = (socle, k) => socle.parameters.effective(socle.stateOf(null), k).revision;

test('les points de restauration sont rangés dans la section Réglages', () => {
  assert.equal(tableOf('settingsSnapshots'), 'REG_settings_snapshots');
});

test('journal des réglages : chaque changement avec son auteur, sa note et la valeur d’avant, le plus récent d’abord', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const admin = socle.modules.administration;
  await admin.setParameter(PCT, { value: 0, expectedRevision: 0, note: 'Pourcentages entiers' }, ctx);
  await admin.setParameter(TABLE, { value: 0, expectedRevision: 0 }, ctx);
  await admin.resetParameter(PCT, { expectedRevision: 1 }, ctx);
  const j = admin.settingsJournal(ctx);
  const mine = j.entries.filter((e) => e.key === PCT || e.key === TABLE);
  assert.deepEqual(mine.map((e) => [e.key, e.revision, e.value, e.previous]), [[PCT, 2, 1, 0], [TABLE, 1, 0, 2], [PCT, 1, 0, 1]]);
  assert.deepEqual(mine[2].by, { id: ctx.userId, label: 'Camille' });
  assert.equal(mine[2].note, 'Pourcentages entiers');
  assert.equal(mine[0].isDefault, true, 'retour au défaut du code');
  assert.ok(j.total >= 3 && j.parameters >= 2);
  // Sans contexte (scripts, tests historiques) : pas d'auteur.
  assert.equal(j.entries.find((e) => e.key === 'bpm.verrouCycleSuivant').by, null);
});

test('point de restauration : photographier, changer, restaurer (tout ou rien), puis défaire la restauration', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const admin = socle.modules.administration;
  await admin.setParameter(TABLE, { value: 1, expectedRevision: 0 }, ctx);
  await rejects(admin.createSettingsSnapshot(ctx, { label: '  ' }), 'VALIDATION');
  const { snapshot } = await admin.createSettingsSnapshot(ctx, { label: 'Avant essais', note: 'Réglages validés' });
  // Rien n'a changé : le point ne propose rien.
  let list = admin.settingsSnapshots(ctx).snapshots;
  assert.equal(list.length, 1);
  assert.deepEqual(list[0].changes, []);
  assert.equal(list[0].label, 'Avant essais');
  assert.equal(list[0].by.label, 'Camille');
  assert.equal(list[0].administered >= 2, true);
  // Deux changements après le point.
  await admin.setParameter(PCT, { value: 2, expectedRevision: 0 }, ctx);
  await admin.setParameter(TABLE, { value: 0, expectedRevision: 1 }, ctx);
  list = admin.settingsSnapshots(ctx).snapshots;
  assert.deepEqual(list[0].changes.map((c) => [c.key, c.from, c.to, c.toDefault]).sort(), [[PCT, 2, 1, true], [TABLE, 0, 1, false]].sort());
  // Restaurer : les deux reviennent, PCT à sa valeur d'origine du code.
  const r = await admin.restoreSettingsSnapshot(ctx, snapshot.id, {});
  assert.equal(r.written, true);
  assert.deepEqual(r.restored.sort(), [PCT, TABLE].sort());
  assert.equal(value(socle, TABLE), 1);
  assert.equal(value(socle, PCT), 1);
  assert.equal(socle.parameters.effective(socle.stateOf(null), PCT).origin, 'défaut du code');
  const restoredEntry = admin.settingsJournal(ctx).entries.find((e) => e.key === TABLE);
  assert.equal(restoredEntry.note, 'Restauration de « Avant essais »');
  assert.equal(restoredEntry.restoredFrom, snapshot.id);
  // Un point « avant restauration » a été pris tout seul : il défait la restauration.
  list = admin.settingsSnapshots(ctx).snapshots;
  const before = list.find((s) => s.id === r.before);
  assert.equal(before.automatic, true);
  assert.equal(before.label, 'Avant restauration de « Avant essais »');
  await admin.restoreSettingsSnapshot(ctx, before.id, {});
  assert.equal(value(socle, PCT), 2);
  assert.equal(value(socle, TABLE), 0);
  // Restaurer un point déjà en place n'écrit rien.
  const again = await admin.restoreSettingsSnapshot(ctx, before.id, {});
  assert.equal(again.written, false);
  // Supprimer un point.
  await admin.deleteSettingsSnapshot(ctx, snapshot.id, {});
  assert.equal(admin.settingsSnapshots(ctx).snapshots.some((s) => s.id === snapshot.id), false);
  await rejects(admin.restoreSettingsSnapshot(ctx, snapshot.id, {}), 'NOT_FOUND');
  await rejects(admin.deleteSettingsSnapshot(ctx, 'rst_inconnu', {}), 'NOT_FOUND');
});

test('restauration tout ou rien : une valeur refusée par les règles d’aujourd’hui n’écrit rien', async () => {
  const { socle: first, dataFile, reload } = await makeSocle();
  const { ctx } = await camille(first);
  let admin = first.modules.administration;
  const { snapshot } = await admin.createSettingsSnapshot(ctx, { label: 'Point' });
  await admin.setParameter(PCT, { value: 0, expectedRevision: 0 }, ctx);
  await admin.setParameter(TABLE, { value: 0, expectedRevision: 0 }, ctx);
  // Point abîmé dans la base : une valeur hors bornes pour TABLE.
  const socleBefore = await reload();
  await socleBefore.close();
  const db = new DatabaseSync(dataFile.replace(/\.json$/, '.sqlite'));
  const row = db.prepare('SELECT data FROM REG_settings_snapshots WHERE id = ?').get(snapshot.id);
  const data = JSON.parse(row.data);
  data.values[TABLE] = { value: 9, isDefault: false, revision: 1 };
  db.prepare('UPDATE REG_settings_snapshots SET data = ? WHERE id = ?').run(JSON.stringify(data), snapshot.id);
  db.close();
  const socle = await reload();
  admin = socle.modules.administration;
  await rejects(admin.restoreSettingsSnapshot(ctx, snapshot.id, {}), 'VALIDATION');
  assert.equal(value(socle, PCT), 0, 'rien n’a été écrit');
  assert.equal(rev(socle, PCT), 1);
  assert.equal(admin.settingsSnapshots(ctx).snapshots.length, 1, 'pas de point « avant restauration » laissé derrière');
});
