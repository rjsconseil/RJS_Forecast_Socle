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
