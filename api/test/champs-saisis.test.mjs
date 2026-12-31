// Champs saisis (Réglages › Calculs › Champs saisis) : chaque entrée demandée à l'utilisateur, tirée des contrôles
// d'entrée du serveur, avec son nom, sa description, ses valeurs possibles et les écrans qui la demandent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/produit/champs.mjs';
import {
  argumentsDeLAppel, champDeLArgument, champDuDictionnaire, optionsDe, registreDesSaisies, SAISIES, valeursDuTableau, valeursPossibles,
} from '../../m_moteur/api/m_settings/m_input_fields.mjs';

test('champs saisis : lecture des appels de contrôle', () => {
  assert.equal(champDeLArgument("'amount'"), 'amount');
  assert.equal(champDeLArgument("f('label')"), 'label');
  assert.equal(champDeLArgument('`entries[${i}].cadence`'), 'cadence');
  assert.equal(champDeLArgument('`caps.${ref}`'), 'caps');
  const src = "text('label', input.label, { max: 120, required: true })";
  assert.deepEqual(argumentsDeLAppel(src, src.indexOf('(')).map((a) => a.trim()), ["'label'", 'input.label', '{ max: 120, required: true }']);
  assert.deepEqual(optionsDe('{ max: 120, required: true }'), { max: 120, required: true });
  assert.ok(valeursDuTableau("['monthly', 'once']").valeurs.includes('monthly'));
});

test('champs saisis : valeurs possibles en clair', () => {
  assert.equal(valeursPossibles('text', { max: 120, required: true }), 'Texte de 120 caractères au plus, obligatoire');
  assert.equal(valeursPossibles('integer', { min: 1, max: 28 }), 'Nombre entier de 1 à 28');
  assert.equal(valeursPossibles('oneOf', {}, ['a', 'b']), 'Un choix parmi : a, b');
  assert.match(valeursPossibles('money', { positive: true }), /strictement positif/);
});

test('champs saisis : un nombre source d’un calcul garde le nom du dictionnaire des champs', () => {
  assert.equal(champDuDictionnaire('amount', 'money'), 'amountCents');
  assert.equal(champDuDictionnaire('label', 'text'), null);
});

test('champs saisis : registre complet, chaque entrée nommée et décrite', () => {
  const registre = registreDesSaisies();
  assert.ok(registre.length >= 40);
  const sansNom = registre.filter((e) => !SAISIES[e.champ] && !e.champDuDictionnaire).map((e) => e.champ);
  assert.deepEqual(sansNom, [], 'Entrées à déclarer dans SAISIES (champs-saisis.mjs)');
  const montant = registre.find((e) => e.champ === 'amount');
  assert.equal(montant.labelKey, 'metric-label.champ.amountCents');
  assert.equal(montant.descriptionKey, 'saisie-description.amount');
  assert.ok(montant.controles.length >= 1 && montant.ecrans.length >= 1);
  const libelle = registre.find((e) => e.champ === 'label');
  assert.equal(libelle.labelKey, 'saisie-label.label');
  assert.equal(registreDesSaisies({ nomDe: () => 'X' }).find((e) => e.champ === 'label').nom, 'X');
});

test('champs saisis : le bloc d’une saisie est le dernier intitulé qui la précède', async () => {
  const { titreAvant } = await import('../../m_moteur/api/m_settings/m_input_fields.mjs');
  const src = `<h2>{{ 'libelle.a.b.premier' | texte }}</h2><input name="x" /><h3 class="t">{{ 'libelle.a.b.second' | texte }}</h3><input formControlName="y" />`;
  assert.equal(titreAvant(src, src.indexOf('name="x"')), 'libelle.a.b.premier');
  assert.equal(titreAvant(src, src.indexOf('formControlName="y"')), 'libelle.a.b.second');
  assert.equal(titreAvant(src, 0), null);
});
