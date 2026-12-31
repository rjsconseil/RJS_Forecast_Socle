// Textes de l'interface (Réglages › Vocabulaire) : les phrases que le serveur écrit pour les écrans se règlent en un
// seul endroit ; un texte réglé garde les valeurs `{nom}` de son texte d'origine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camille, makeSocle, rejects } from './helpers.mjs';
import { TEXTES_ORIGINE, texteDuSite, validateTextes } from '../../m_moteur/api/m_services/m_text/m_index.mjs';

const origine = () => TEXTES_ORIGINE.map(({ cle, texte }) => ({ cle, texte }));
const avec = (cle, texte) => origine().map((x) => (x.cle === cle ? { cle, texte } : x));

test('textes de l’interface : valeurs remplies, garde-fous, réglage lu par la météo puis retour à l’origine', async () => {
  assert.equal(texteDuSite('meteo.cap.reste', { reste: '120 €' }), '120 € restent à constituer. Un objectif ne réserve pas d’argent.');
  assert.throws(() => texteDuSite('meteo.inconnu'));
  assert.throws(() => validateTextes(origine().slice(1)), /mêmes textes/);
  assert.throws(() => validateTextes(avec('meteo.regle.soleil', '  ')), /non vide/);
  assert.throws(() => validateTextes(avec('meteo.cap.reste', 'Il manque {montant}.')), /\{montant\} n’existe pas/);
  validateTextes(avec('meteo.cap.reste', 'Encore {reste} à réunir.'));

  const { socle, reload } = await makeSocle();
  const admin = socle.modules.administration;
  const { ctx } = await camille(socle);
  const t = () => admin.vocabulaire({}).textesDeLInterface;
  assert.equal(t().textes.length, TEXTES_ORIGINE.length);
  assert.deepEqual(t().textes.find((x) => x.cle === 'meteo.cap.reste').valeurs, ['reste']);
  assert.equal(t().parameter.origin, 'défaut du code');

  await rejects(admin.setParameter('vocabulaire.textes', { value: avec('meteo.cap.reste', '{x}'), expectedRevision: t().parameter.revision }), 'VALIDATION');
  await admin.setParameter('vocabulaire.textes', { value: avec('meteo.regle.soleil', 'Rien à signaler.'), expectedRevision: t().parameter.revision });
  const regle = socle.modules['mon-projet-de-vie'].meteo.report(ctx).legend.rule;
  assert.equal(regle.find((r) => r.weather === 'soleil').when, 'Rien à signaler.');

  // Réglage global : il survit au rechargement, puis on reprend les textes d'origine.
  const after = (await reload()).modules.administration;
  const p = after.vocabulaire({}).textesDeLInterface;
  assert.equal(p.textes.find((x) => x.cle === 'meteo.regle.soleil').texte, 'Rien à signaler.');
  assert.equal(p.textes.find((x) => x.cle === 'meteo.regle.soleil').origine, 'Tous les signaux sont en règle.');
  await after.resetParameter('vocabulaire.textes', { expectedRevision: p.parameter.revision });
  after.vocabulaire({});
  assert.equal(texteDuSite('meteo.regle.soleil'), 'Tous les signaux sont en règle.');
});

test('textes de l’interface : l’historique et le journal ne gardent que les textes réécrits', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  await admin.setParameter('vocabulaire.textes', { value: avec('meteo.regle.soleil', 'Rien à signaler.'), expectedRevision: 0 });
  const [entree] = socle.parameters.effective(socle.stateOf({}), 'vocabulaire.textes').history;
  assert.equal(entree.diff, true);
  assert.deepEqual(entree.value.map(({ cle, texte }) => [cle, texte]), [['meteo.regle.soleil', 'Rien à signaler.']]);
  assert.deepEqual(entree.previous.map(({ cle, texte }) => [cle, texte]), [['meteo.regle.soleil', 'Tous les signaux sont en règle.']]);
  assert.equal(socle.stateOf({}).settingsJournal['vocabulaire.textes#1'].value.length, 1);
  // La valeur en vigueur reste entière.
  assert.equal(socle.parameters.value(socle.stateOf({}), 'vocabulaire.textes').length, TEXTES_ORIGINE.length);
});
