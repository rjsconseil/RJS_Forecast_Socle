// Section Réglages : journal des réglages (qui a changé quoi, quand) et points de restauration (REG_settings_snapshots).
import test from 'node:test';
import assert from 'node:assert/strict';
import { tableOf } from '../src/socle/data/engines/tables.mjs';
import { DatabaseSync } from 'node:sqlite';
import { camille, makeSocle, rejects } from './helpers.mjs';
import { droitsEffectifs, FAMILLES_APPLICATIONS, familleDeLaRoute, familleDuParametre, permet, TOUTES_LES_FAMILLES, validerDroits } from '../src/socle/droits-reglages.mjs';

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

test('journal complet : plus de 50 changements d’un même réglage restent lisibles, dans un ordre stable', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const admin = socle.modules.administration;
  for (let i = 0; i < 55; i += 1) await admin.setParameter(PCT, { value: i % 2, expectedRevision: i }, ctx);
  const j = admin.settingsJournal(ctx, { limit: 1000 });
  const mine = j.entries.filter((e) => e.key === PCT);
  assert.equal(mine.length, 55, 'aucun changement perdu');
  assert.deepEqual(mine.map((e) => e.revision), Array.from({ length: 55 }, (_, i) => 55 - i), 'révision décroissante, même à la même milliseconde');
  const page = admin.settingsJournal(ctx, { limit: 10, offset: 10 });
  assert.equal(page.entries.length, 10);
  assert.equal(page.offset, 10);
  assert.deepEqual(page.entries.map((e) => e.revision), j.entries.slice(10, 20).map((e) => e.revision));
});

test('export puis import : le fichier devient un point de restauration, vérifié valeur par valeur', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  const admin = socle.modules.administration;
  await admin.setParameter(TABLE, { value: 0, expectedRevision: 0 }, ctx);
  const fichier = admin.exportSettings(ctx);
  assert.equal(fichier.format, 'rjs-forecast-reglages');
  assert.deepEqual(fichier.values[TABLE], { value: 0, isDefault: false });
  assert.equal(fichier.values[PCT].isDefault, true);
  // Le site change, puis on réimporte le fichier : rien n'est appliqué tant qu'on ne restaure pas.
  await admin.setParameter(TABLE, { value: 2, expectedRevision: 1 }, ctx);
  const withOld = { ...fichier, values: { ...fichier.values, 'reglage.disparu': { value: 1, isDefault: false } } };
  const r = await admin.importSettings(ctx, { fichier: withOld, label: 'Réglages de la copie' });
  assert.deepEqual(r.ignored, ['reglage.disparu']);
  assert.equal(value(socle, TABLE), 2, 'importer n’applique rien');
  const point = admin.settingsSnapshots(ctx).snapshots.find((p) => p.id === r.snapshot.id);
  assert.equal(point.imported, true);
  assert.deepEqual(point.changes.map((c) => [c.key, c.to]), [[TABLE, 0]]);
  await admin.restoreSettingsSnapshot(ctx, r.snapshot.id, {});
  assert.equal(value(socle, TABLE), 0);
  // Fichiers refusés : pas un export, mauvaise version, valeur hors règles (rien n'est importé).
  const before = admin.settingsSnapshots(ctx).snapshots.length;
  await rejects(admin.importSettings(ctx, { fichier: { format: 'autre' } }), 'VALIDATION');
  await rejects(admin.importSettings(ctx, { fichier: { ...fichier, version: 9 } }), 'VALIDATION');
  await rejects(admin.importSettings(ctx, { fichier: { ...fichier, values: { [TABLE]: { value: 'beaucoup', isDefault: false } } } }), 'VALIDATION');
  assert.equal(admin.settingsSnapshots(ctx).snapshots.length, before);
});

test('journal et droits des réglages ont leurs tables dans la section Réglages', () => {
  assert.equal(tableOf('settingsJournal'), 'REG_settings_journal');
  assert.equal(tableOf('settingsRights'), 'REG_settings_rights');
});

test('familles des réglages : chaque paramètre et chaque route d’administration ont la leur', () => {
  assert.equal(familleDuParametre('metric.bpm.resultatPeriode'), 'calculs');
  assert.equal(familleDuParametre('calcul.budget.marge'), 'calculs');
  assert.equal(familleDuParametre('format.pourcentage.decimales'), 'formats');
  assert.equal(familleDuParametre('liste.cadences'), 'formats');
  assert.equal(familleDuParametre('budget.centresStandards'), 'formats');
  assert.equal(familleDuParametre('vocabulaire.poste'), 'vocabulaire');
  assert.equal(familleDuParametre('bpm.verrouCycleSuivant'), 'parametres');
  assert.deepEqual(familleDeLaRoute('PUT', '/api/admin/parameters/calcul.budget.marge'), { famille: 'calculs', niveau: 'regler' });
  assert.deepEqual(familleDeLaRoute('POST', '/api/admin/metrics/bpm.x/preview'), { famille: 'calculs', niveau: 'voir' }, 'un aperçu n’écrit rien');
  assert.deepEqual(familleDeLaRoute('POST', '/api/admin/reglages/points/rst_1/restore'), { famille: 'historique', niveau: 'regler' });
  assert.equal(familleDeLaRoute('PUT', '/api/admin/reglages/droits/usr_1'), null, 'les droits : administration seule');
  assert.equal(familleDeLaRoute('GET', '/api/admin/modules'), null);
  assert.equal(permet({ formats: 'regler' }, 'formats', 'voir'), true);
  assert.equal(permet({ formats: 'voir' }, 'formats', 'regler'), false);
  assert.equal(permet({ formats: 'aucun', calculs: 'voir' }, '*', 'voir'), true);
  assert.ok(Object.values(droitsEffectifs({}, { userId: 'u', role: 'admin' })).every((n) => n === 'regler'));
  assert.ok(Object.values(droitsEffectifs({}, { sansCompte: true })).every((n) => n === 'regler'));
  assert.equal(droitsEffectifs({ settingsRights: { u: { familles: { vocabulaire: 'voir' } } } }, { userId: 'u', role: 'member' }).vocabulaire, 'voir');
  assert.throws(() => validerDroits({ couleurs: 'voir' }), /Famille de réglages inconnue/);
  assert.throws(() => validerDroits({ formats: 'tout' }), /Niveau inconnu/);
});

test('familles des réglages : une famille par application autonome, qui suit Paramètres du site tant qu’aucun droit ne lui est donné', () => {
  const apps = FAMILLES_APPLICATIONS.map((f) => f.key);
  assert.ok(apps.includes('aa.budget') && apps.includes('aa.patrimoine'), 'chaque application déclarée a sa famille');
  assert.deepEqual(TOUTES_LES_FAMILLES.map((f) => f.key).slice(0, 5), ['calculs', 'formats', 'parametres', 'vocabulaire', 'historique']);
  assert.equal(familleDuParametre('aa.budget.reserveSecurite'), 'aa.budget');
  assert.equal(familleDuParametre('calcul.aa.budget.aInvestir'), 'aa.budget');
  assert.equal(familleDuParametre('liste.aa.patrimoine.genres'), 'aa.patrimoine');
  assert.equal(familleDuParametre('aa.inconnue.x'), 'parametres', 'une application non déclarée n’a pas de famille');
  assert.deepEqual(familleDeLaRoute('PUT', '/api/admin/parameters/aa.budget.reserveSecurite'), { famille: 'aa.budget', niveau: 'regler' });
  // Droits donnés avant les familles d'applications : chaque application suit Paramètres du site.
  const anciens = droitsEffectifs({ settingsRights: { u: { familles: { parametres: 'voir' } } } }, { userId: 'u', role: 'member' });
  assert.equal(anciens['aa.budget'], 'voir');
  // Un droit propre à une application l'emporte, sans toucher aux autres.
  const propres = droitsEffectifs({ settingsRights: { u: { familles: { parametres: 'voir', 'aa.budget': 'regler', 'aa.disparue': 'regler' } } } }, { userId: 'u', role: 'member' });
  assert.equal(propres['aa.budget'], 'regler');
  assert.equal(propres['aa.patrimoine'], 'voir');
  assert.equal('aa.disparue' in propres, false, 'une famille disparue est écartée');
  assert.equal(permet(propres, 'aa.budget', 'regler'), true);
  assert.equal(permet(propres, 'aa.patrimoine', 'regler'), false);
  // Saisie : une application non précisée prend le niveau de Paramètres du site.
  const saisis = validerDroits({ parametres: 'regler', 'aa.cycles': 'aucun' });
  assert.equal(saisis['aa.budget'], 'regler');
  assert.equal(saisis['aa.cycles'], 'aucun');
  assert.throws(() => validerDroits({ 'aa.disparue': 'voir' }), /Famille de réglages inconnue/);
});

test('journal des réglages : une ligne par changement dans REG_settings_journal, gardée après rechargement, sans doublon avec l’historique', async () => {
  const { socle: first, dataFile, reload } = await makeSocle();
  const { ctx } = await camille(first);
  await first.modules.administration.setParameter(PCT, { value: 0, expectedRevision: 0, note: 'Entiers' }, ctx);
  const socle = await reload();
  await socle.close();
  const db = new DatabaseSync(dataFile.replace(/\.json$/, '.sqlite'));
  const rows = db.prepare('SELECT id, data FROM REG_settings_journal').all().map((r) => ({ id: r.id, ...JSON.parse(r.data) }));
  db.close();
  const mine = rows.find((r) => r.id === `${PCT}#1`);
  assert.ok(mine, 'ligne écrite');
  assert.equal(mine.famille, 'formats');
  assert.equal(mine.note, 'Entiers');
  assert.equal(mine.userId, undefined, 'partition commune');
  assert.deepEqual(mine.by, { id: ctx.userId, label: 'Camille' });
  const again = await reload();
  const j = again.modules.administration.settingsJournal(ctx);
  assert.equal(j.entries.filter((e) => e.key === PCT).length, 1, 'une seule fois');
  assert.equal(j.entries.find((e) => e.key === PCT).famille, 'formats');
  await again.close();
});

test('points de restauration : ils peuvent garder les préférences du profil qui les prend, que lui seul retrouve', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const { ctx } = await camille(socle);
  const { makeUser } = await import('./helpers.mjs');
  const { ctx: autre } = await makeUser(socle, { label: 'Lou' });

  await admin.setPreference(ctx, PCT, { value: 2, expectedRevision: 0 });
  await admin.setPreference(ctx, 'format.heure.style', { value: 'deux-points', expectedRevision: 0 });
  const { snapshot } = await admin.createSettingsSnapshot(ctx, { label: 'Mon affichage', avecPreferences: true });
  const sans = await admin.createSettingsSnapshot(ctx, { label: 'Sans préférences' });

  await admin.setPreference(ctx, PCT, { value: 0, expectedRevision: 1 });
  await admin.setPreference(ctx, 'format.heure.style', { value: null, expectedRevision: 1 });
  const row = admin.settingsSnapshots(ctx).snapshots.find((s) => s.id === snapshot.id);
  assert.equal(row.preferences.autreProfil, false);
  assert.equal(row.preferences.propres, 2);
  assert.deepEqual(row.preferences.changes.map((c) => [c.key, c.from, c.to]).sort(), [['format.heure.style', null, 'deux-points'], [PCT, 0, 2]]);
  assert.equal(admin.settingsSnapshots(ctx).snapshots.find((s) => s.id === sans.snapshot.id).preferences, null);
  assert.equal(admin.settingsSnapshots(autre).snapshots.find((s) => s.id === snapshot.id).preferences.autreProfil, true, 'un autre profil voit qu’elles ne sont pas les siennes');

  // Un autre profil restaure : les préférences de Camille sont laissées de côté (rien ne change pour lui).
  const r0 = await admin.restoreSettingsSnapshot(autre, snapshot.id, {});
  assert.deepEqual(r0.preferences, []);
  assert.equal(r0.preferencesAutreProfil, true);

  const r = await admin.restoreSettingsSnapshot(ctx, snapshot.id, {});
  assert.deepEqual(r.preferences.sort(), ['format.heure.style', PCT]);
  assert.equal(admin.formatsDuProfil(ctx).formats.pourcentageDecimales, 2);
  assert.equal(admin.formatsDuProfil(ctx).formats.heureStyle, 'deux-points');
  assert.ok(admin.journalDesPreferences(ctx).entries.some((e) => e.note === 'Restauration de « Mon affichage »'), 'la restauration entre au journal des préférences');
  // Le point « avant restauration » garde les préférences d'avant : la restauration se défait.
  const before = admin.settingsSnapshots(ctx).snapshots.find((s) => s.id === r.before);
  assert.ok(before.preferences);
  await admin.restoreSettingsSnapshot(ctx, r.before, {});
  assert.equal(admin.formatsDuProfil(ctx).formats.pourcentageDecimales, 0);
  assert.equal(admin.formatsDuProfil(ctx).formats.heureStyle, 'h');
});
