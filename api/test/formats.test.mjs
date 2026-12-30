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
