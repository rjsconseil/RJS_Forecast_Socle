// Paramètres par profil : un paramètre de portée « profil » (les formats des chiffres) garde la valeur du site, que
// chaque profil peut remplacer pour lui seul (table REG_profile_parameters, dans la partition du profil).
import test from 'node:test';
import assert from 'node:assert/strict';
import { tableOf } from '../src/socle/data/engines/tables.mjs';
import { camille, makeSocle, makeUser, rejects } from './helpers.mjs';

const PCT = 'format.pourcentage.decimales';
const DATE = 'format.date.style';

test('préférences des profils : rangées dans la section Réglages', () => {
  assert.equal(tableOf('profileParameters'), 'REG_profile_parameters');
});

test('préférences des profils : chacun règle les siennes, les autres gardent la valeur du site', async () => {
  const { socle, reload } = await makeSocle();
  const admin = socle.modules.administration;
  const { ctx } = await camille(socle);
  const { ctx: autre } = await makeUser(socle, { label: 'Lou' });

  const prefs = admin.preferences(ctx).preferences;
  assert.ok(prefs.some((p) => p.key === PCT) && prefs.every((p) => p.key.startsWith('format.')), 'les formats des chiffres se règlent par profil');
  const pct = () => admin.preferences(ctx).preferences.find((p) => p.key === PCT);
  assert.deepEqual({ value: pct().value, propre: pct().propre, revision: pct().revision }, { value: 1, propre: false, revision: 0 });

  await admin.setPreference(ctx, PCT, { value: 2, expectedRevision: 0 });
  await admin.setPreference(ctx, DATE, { value: 'numerique', expectedRevision: 0 });
  assert.deepEqual({ value: pct().value, valeurDuSite: pct().valeurDuSite, propre: pct().propre, revision: pct().revision }, { value: 2, valeurDuSite: 1, propre: true, revision: 1 });
  assert.equal(admin.formatsDuProfil(ctx).formats.pourcentageDecimales, 2, 'le site de ce profil lit sa préférence');
  assert.equal(admin.formatsDuProfil(ctx).formats.dateStyle, 'numerique');
  assert.equal(admin.formatsDuProfil(autre).formats.pourcentageDecimales, 1, 'un autre profil garde la valeur du site');
  assert.equal(admin.formats(ctx).formats.pourcentageDecimales, 1, 'Réglages montre toujours la valeur du site');
  assert.equal(socle.parameters.value(socle.stateOf(ctx), PCT), 1, 'le serveur garde la valeur du site');

  // La valeur du site change : un profil qui a sa préférence la garde, les autres suivent.
  await admin.setParameter(PCT, { value: 0, expectedRevision: 0 }, ctx);
  assert.equal(admin.formatsDuProfil(ctx).formats.pourcentageDecimales, 2);
  assert.equal(admin.formatsDuProfil(autre).formats.pourcentageDecimales, 0);

  await rejects(admin.setPreference(ctx, PCT, { value: 9, expectedRevision: 1 }), 'VALIDATION');
  await rejects(admin.setPreference(ctx, PCT, { value: 1, expectedRevision: 0 }), 'STALE_VERSION');
  await rejects(admin.setPreference(ctx, 'bpm.verrouCycleSuivant', { value: true, expectedRevision: 0 }), 'FORBIDDEN_BY_RULE');
  await rejects(admin.setPreference({}, PCT, { value: 1, expectedRevision: 0 }), 'FORBIDDEN_BY_RULE');

  // Gardée après un redémarrage, puis rendue au site.
  const apres = (await reload()).modules.administration;
  assert.equal(apres.formatsDuProfil(ctx).formats.pourcentageDecimales, 2);
  await apres.setPreference(ctx, PCT, { value: null, expectedRevision: 1 });
  assert.equal(apres.formatsDuProfil(ctx).formats.pourcentageDecimales, 0, 'rendue au site');
  assert.equal(apres.preferences(ctx).preferences.find((p) => p.key === PCT).propre, false);
});

test('préférences des profils : journal du profil et retour à un état passé', async () => {
  const { socle, reload } = await makeSocle();
  const admin = socle.modules.administration;
  const { ctx } = await camille(socle);
  const { ctx: autre } = await makeUser(socle, { label: 'Lou' });
  const pct = (c = ctx) => admin.preferences(c).preferences.find((p) => p.key === PCT);

  await admin.setPreference(ctx, PCT, { value: 2, expectedRevision: 0 });
  const apresPremier = admin.journalDesPreferences(ctx).entries[0].at;
  await admin.setPreference(ctx, DATE, { value: 'numerique', expectedRevision: 0 });
  await admin.setPreference(ctx, PCT, { value: null, expectedRevision: 1 });

  // Le journal garde tout, même après un retour à la valeur du site (la ligne reste, sa révision continue).
  const j = admin.journalDesPreferences(ctx);
  assert.equal(j.total, 3);
  assert.deepEqual(j.entries.filter((e) => e.key === PCT).map((e) => [e.revision, e.previous, e.value]), [[2, 2, null], [1, null, 2]]);
  assert.equal(j.entries.find((e) => e.key === PCT && e.revision === 2).valueLabel, 'Valeur du site');
  assert.deepEqual({ propre: pct().propre, revision: pct().revision }, { propre: false, revision: 2 });
  assert.equal(admin.journalDesPreferences(autre).total, 0, 'chaque profil ne voit que son journal');

  // Retour à l'état juste après le premier changement : pourcentage à 2, date rendue au site.
  const r = await admin.restaurerPreferences(ctx, { at: apresPremier });
  assert.deepEqual([...r.restored].sort(), [DATE, PCT].sort());
  assert.equal(admin.formatsDuProfil(ctx).formats.pourcentageDecimales, 2);
  assert.notEqual(admin.formatsDuProfil(ctx).formats.dateStyle, 'numerique');
  assert.ok(admin.journalDesPreferences(ctx).entries.slice(0, 2).every((e) => e.note?.startsWith('Retour à l’état du')));
  await rejects(admin.restaurerPreferences(ctx, {}), 'VALIDATION');

  // Gardé après un redémarrage.
  const apres = (await reload()).modules.administration;
  assert.equal(apres.journalDesPreferences(ctx).total, 5);
});
