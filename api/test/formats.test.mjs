// Formats des chiffres (Réglage du site › Formats) : paramètres globaux du grand noyau, lus par tout le site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSocle, rejects } from './helpers.mjs';

test('formats des chiffres : valeurs d’origine, réglage global, garde-fous et retour à l’origine', async () => {
  const { socle, reload } = await makeSocle();
  const admin = socle.modules.administration;
  const formats = () => admin.formats({}).formats;
  // Règle du 1/12/2026 : centimes dans les tableaux et les saisies, euro arrondi dans les cartes, % à une décimale.
  assert.deepEqual(formats(), { tableauDecimales: 2, carteDecimales: 0, pourcentageDecimales: 1, separateurDecimal: ',', separateurMilliers: 'espace', espaceAvantPourcentage: true });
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
