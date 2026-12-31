// Formats des chiffres (Réglage du site › Formats) : paramètres globaux du grand noyau, lus par tout le site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSocle, rejects } from './helpers.mjs';

test('formats des chiffres : valeurs d’origine, réglage global, garde-fous et retour à l’origine', async () => {
  const { socle, reload } = await makeSocle();
  const admin = socle.modules.administration;
  const formats = () => admin.formats({}).formats;
  // Règle du 1/12/2026 : centimes dans les tableaux et les saisies, euro arrondi dans les cartes, % à une décimale.
  assert.deepEqual(formats(), { tableauDecimales: 2, carteDecimales: 0, pourcentageDecimales: 1, separateurDecimal: ',', separateurMilliers: 'espace', espaceAvantPourcentage: true, dateStyle: 'court', abregerGrandsMontants: true, heureStyle: 'h' });
  const rev = (k) => admin.formats({}).parameters.find((p) => p.key === k).revision;

  await admin.setParameter('format.pourcentage.decimales', { value: 2, expectedRevision: rev('format.pourcentage.decimales') });
  await rejects(admin.setParameter('format.pourcentage.decimales', { value: 3, expectedRevision: rev('format.pourcentage.decimales') }), 'VALIDATION');
  await rejects(admin.setParameter('format.separateur.decimal', { value: ';', expectedRevision: 0 }), 'VALIDATION');
  // Le point ne peut pas séparer à la fois les décimales et les milliers.
  await admin.setParameter('format.separateur.decimal', { value: '.', expectedRevision: 0 });
  await rejects(admin.setParameter('format.separateur.milliers', { value: 'point', expectedRevision: 0 }), 'VALIDATION');
  assert.equal(formats().pourcentageDecimales, 2);
  assert.equal(formats().separateurDecimal, '.');
  // Réglage global : il survit au rechargement et vaut sans utilisateur (le site le lit au démarrage).
  const after = (await reload()).modules.administration;
  assert.equal(after.formats({}).formats.separateurDecimal, '.');
  const r = after.formats({}).parameters.find((p) => p.key === 'format.separateur.decimal').revision;
  await after.resetParameter('format.separateur.decimal', { expectedRevision: r });
  assert.equal(after.formats({}).formats.separateurDecimal, ',');
});

test('formats des chiffres : le serveur écrit ses montants et ses dates selon les mêmes réglages que le site', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const { centsTexte, date, eurosAbreges, pourcentage, formatsEnVigueur } = await import('../../m_moteur/api/m_settings/m_number_format.mjs');
  const { fmt, frDate } = await import('../src/modules/mon-projet-de-vie/format.mjs');
  // Formats d'origine : mêmes écritures qu'avant (espaces simples dans les phrases du serveur).
  assert.equal(fmt(123450), '1 234,50 €');
  assert.equal(fmt(-123450), '-1 234,50 €');
  assert.equal(frDate('2026-11-03'), '3 nov. 2026');
  assert.equal(pourcentage(20.53), '20,5 %');
  assert.equal(eurosAbreges(12300), '12,3 k€');
  // Réglés une fois : le serveur suit à la lecture suivante de l'état.
  const rev = (k) => admin.formats({}).parameters.find((p) => p.key === k).revision;
  await admin.setParameter('format.date.style', { value: 'long', expectedRevision: rev('format.date.style') });
  await admin.setParameter('format.montant.abreger', { value: false, expectedRevision: rev('format.montant.abreger') });
  await admin.setParameter('format.separateur.milliers', { value: 'aucun', expectedRevision: rev('format.separateur.milliers') });
  await rejects(admin.setParameter('format.date.style', { value: 'iso', expectedRevision: rev('format.date.style') }), 'VALIDATION');
  socle.stateOf({});
  assert.equal(formatsEnVigueur().dateStyle, 'long');
  assert.equal(date('2026-11-03'), '3 novembre 2026');
  assert.equal(centsTexte(123450), '1234,50 €');
  assert.equal(eurosAbreges(12300), '12300 €');
  await admin.setParameter('format.date.style', { value: 'numerique', expectedRevision: rev('format.date.style') });
  socle.stateOf({});
  assert.equal(frDate('2026-11-03'), '03/11/2026');
  for (const k of ['format.date.style', 'format.montant.abreger', 'format.separateur.milliers']) await admin.resetParameter(k, { expectedRevision: rev(k) });
  socle.stateOf({});
  assert.equal(fmt(123450), '1 234,50 €');
});

test('contrôle des formats : les écritures de chiffres hors des formats réglés ne dépassent pas le plafond', async () => {
  const { releveFormats, verifier, plafond } = await import('../../scripts/controle-formats.mjs');
  const releve = releveFormats();
  assert.deepEqual(verifier(releve), []);
  assert.ok(releve.length <= plafond());
  assert.ok(!releve.some((r) => r.fichier === 'web/src/app/core/format.ts' || r.fichier === 'm_moteur/api/m_settings/m_number_format.mjs'), 'les deux formateurs réglés ne sont pas comptés');
  assert.ok(!releve.some((r) => r.fichier.startsWith('api/src/modules/mon-projet-de-vie/')), 'le serveur BPM écrit ses montants par les formats réglés');
  assert.match(verifier([...releve, ...Array.from({ length: plafond() + 1 - releve.length }, () => ({}))])[0], /plus que le plafond/);
});

test('format des heures : « 14 h 05 » à l’origine, « 14:05 » au choix, refusé hors des deux styles', async () => {
  const { heure, appliquerFormats, FORMATS_ORIGINE } = await import('../../m_moteur/api/m_settings/m_number_format.mjs');
  const t = new Date(2026, 10, 3, 9, 5);
  appliquerFormats(FORMATS_ORIGINE);
  assert.equal(heure(t), '9 h 05');
  appliquerFormats({ ...FORMATS_ORIGINE, heureStyle: 'deux-points' });
  assert.equal(heure(t), '09:05');
  appliquerFormats(FORMATS_ORIGINE);
  const { socle } = await makeSocle();
  await rejects(socle.modules.administration.setParameter('format.heure.style', { value: '24h', expectedRevision: 0 }), 'VALIDATION');
});

test('formats : le point ne sert jamais aux deux séparateurs, dans un sens comme dans l’autre, et une restauration passe de l’un à l’autre', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const rev = (k) => admin.formats({}).parameters.find((p) => p.key === k).revision;
  const regler = (k, value) => admin.setParameter(k, { value, expectedRevision: rev(k) });
  // Point 1 : décimale au point, milliers à l'espace. Puis l'inverse : décimale à la virgule, milliers au point.
  await regler('format.separateur.decimal', '.');
  const point = (await admin.createSettingsSnapshot({}, { label: 'Décimale au point' })).snapshot;
  const fichier = admin.exportSettings({});
  await regler('format.separateur.decimal', ',');
  await regler('format.separateur.milliers', 'point');
  await rejects(regler('format.separateur.decimal', '.'), 'VALIDATION');
  // Le fichier se contrôle d'un bloc : « . » y va avec des milliers à l'espace.
  await admin.importSettings({}, { fichier });
  await admin.restoreSettingsSnapshot({}, point.id, {});
  assert.equal(admin.formats({}).formats.separateurDecimal, '.');
  assert.equal(admin.formats({}).formats.separateurMilliers, 'espace');
});

test('formats : un montant arrondi à zéro s’écrit sans signe', async () => {
  const { euros, nombre, appliquerFormats, FORMATS_ORIGINE } = await import('../../m_moteur/api/m_settings/m_number_format.mjs');
  appliquerFormats(FORMATS_ORIGINE);
  assert.equal(euros(-0.4, 'carte'), '0 €');
  assert.equal(euros(-0.001), '0,00 €');
  assert.equal(euros(-1234.5), '-1 234,50 €');
  assert.equal(nombre(-0.01, 2, 2), '-0,01');
});

test('formats par profil : validation croisée des séparateurs (y compris remise à null) et restauration avec inversion', async () => {
  const { camille } = await import('./helpers.mjs');
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const { ctx } = await camille(socle);
  const prefRev = (k) => admin.preferences(ctx).preferences.find((p) => p.key === k).revision;
  const siteRev = (k) => admin.formats(ctx).parameters.find((p) => p.key === k).revision;

  // Profil fixe decimal='.' → milliers='point' doit être refusé sur la valeur effective du profil.
  await admin.setPreference(ctx, 'format.separateur.decimal', { value: '.', expectedRevision: prefRev('format.separateur.decimal') });
  await rejects(admin.setPreference(ctx, 'format.separateur.milliers', { value: 'point', expectedRevision: prefRev('format.separateur.milliers') }), 'VALIDATION');
  const momentPointDecimal = admin.journalDesPreferences(ctx).entries[0].at;

  // Inversion manuelle vers decimal=',' + milliers='point', puis restauration multi-passes vers momentPointDecimal.
  await admin.setPreference(ctx, 'format.separateur.decimal', { value: ',', expectedRevision: prefRev('format.separateur.decimal') });
  await admin.setPreference(ctx, 'format.separateur.milliers', { value: 'point', expectedRevision: prefRev('format.separateur.milliers') });
  const r = await admin.restaurerPreferences(ctx, { at: momentPointDecimal });
  assert.deepEqual([...r.restored].sort(), ['format.separateur.decimal', 'format.separateur.milliers']);
  assert.equal(admin.formatsDuProfil(ctx).formats.separateurDecimal, '.');
  assert.equal(admin.formatsDuProfil(ctx).formats.separateurMilliers, 'espace');

  // Remise à null : si le site passe à decimal='.' et que le profil a decimal=',' + milliers='point',
  // remettre decimal à null (hériter '.' du site) doit être refusé car collision avec milliers='point' du profil.
  await admin.setParameter('format.separateur.decimal', { value: '.', expectedRevision: siteRev('format.separateur.decimal') }, ctx);
  await admin.setPreference(ctx, 'format.separateur.decimal', { value: ',', expectedRevision: prefRev('format.separateur.decimal') });
  await admin.setPreference(ctx, 'format.separateur.milliers', { value: 'point', expectedRevision: prefRev('format.separateur.milliers') });
  await rejects(admin.setPreference(ctx, 'format.separateur.decimal', { value: null, expectedRevision: prefRev('format.separateur.decimal') }), 'VALIDATION');
});
