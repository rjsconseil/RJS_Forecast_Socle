// Calculs du serveur (Réglages › Calculs de base) : les chiffres calculés ligne à ligne par le serveur sont déclarés
// par leur nom, avec une formule réglable pour tout le site (ou une règle en clair pour un agrégat).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSocle, makeUser, rejects } from './helpers.mjs';
import { agregat, calcul } from '../src/socle/calc/catalogue/index.mjs';
import { calculsDeclares, exempleDe, FAMILLES_CALCULS, reinitialiserCalculs } from '../src/socle/calc/calculs-serveur.mjs';
import { CHAMPS } from '../src/socle/calc/champs.mjs';
import { capReport } from '../src/modules/budget/lines.mjs';

test('calculs du serveur : chacun a un nom unique, une famille, une description et des champs nommés', () => {
  const list = calculsDeclares();
  assert.ok(list.length >= 20);
  assert.equal(new Set(list.map((d) => d.key)).size, list.length);
  for (const d of list) {
    assert.ok(FAMILLES_CALCULS.includes(d.famille), d.key);
    assert.ok(d.label && d.description, d.key);
    assert.ok(d.champs.length, `${d.key} : au moins un champ servi`);
    if (d.sorte === 'agregat') assert.ok(d.regle, d.key);
    else assert.ok(exempleDe(d.key).value !== undefined, d.key);
  }
  // Les champs servis sont ceux du dictionnaire des champs (même nom pour le même chiffre), sauf ceux qu'aucun écran
  // n'affiche tels quels (ils servent à d'autres calculs).
  const inconnus = list.flatMap((d) => d.champs).filter((c) => !Object.hasOwn(CHAMPS, c) && !['netPlannedCents', 'usedPct', 'paidOverCents'].includes(c));
  assert.deepEqual(inconnus, []);
});

test('calculs du serveur : mêmes résultats que les calculs qu’ils remplacent (centimes, inconnu, arrondis)', () => {
  reinitialiserCalculs();
  assert.equal(calcul('budget.marge', { plafond: 50000, paye: 32000, aPayer: 8000 }), 10000);
  assert.equal(calcul('budget.marge', { plafond: null, paye: 32000, aPayer: 8000 }), null, 'sans plafond, marge inconnue');
  assert.equal(calcul('budget.depassement', { marge: -4000 }), 4000);
  assert.equal(calcul('budget.consommationPlafond', { engage: 40000, plafond: 0 }), null);
  assert.equal(calcul('budget.consommationPlafond', { engage: 1, plafond: 3 }), 33.3);
  assert.equal(calcul('budget.partDuPoste', { paye: 300, base: 0 }), null);
  assert.equal(calcul('budget.partDuPoste', { paye: 300, base: 1200 }), 25);
  assert.equal(calcul('budget.provisionParPeriode', { objectif: 100001, periodes: 12 }), 8334, 'arrondi au centime supérieur');
  const lignes = [
    { direction: 'income', plannedCents: 1000, realizedCents: 900, settled: true, status: 'settled' },
    { direction: 'charge', plannedCents: 400, realizedCents: null, settled: false, status: 'late' },
    { direction: 'charge', plannedCents: 300, realizedCents: null, settled: false, status: 'unrealized' },
    { direction: 'charge', plannedCents: 50, realizedCents: null, settled: false, status: 'pending', special: true },
  ];
  assert.equal(agregat('budget.prevu', lignes), 1750);
  assert.equal(agregat('budget.regle', lignes), 900);
  assert.equal(agregat('budget.ouvert', lignes), 450);
  assert.equal(agregat('budget.nonRealise', lignes), 300);
  assert.equal(agregat('budget.exceptionnel', lignes), 50);
  assert.equal(agregat('budget.soldePrevu', lignes), 250);
  assert.equal(agregat('budget.soldeRegle', lignes), 900);
  assert.equal(agregat('budget.ouvertSigne', lignes), -450);
  assert.throws(() => calcul('budget.prevu', {}), /agrégat|calcul à formule/);
  assert.throws(() => calcul('budget.inconnu', {}), /inconnu/);
});

test('calculs du serveur : la formule se règle pour tout le site, refuse un nom inconnu, puis revient à l’origine', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await makeUser(socle);
  const admin = socle.modules.administration;
  const capped = () => capReport({ centers: [{ ref: 'std:divers', label: 'Divers', direction: 'charge' }], caps: { 'std:divers': 50000 }, realized: [{ direction: 'charge', standardCostCenter: 'divers', realizedCents: 32000 }], planned: [{ direction: 'charge', standardCostCenter: 'divers', plannedCents: 8000, settled: false }] }).centers[0];
  assert.equal(capped().marginCents, 10000);

  await rejects(admin.setParameter('calcul.budget.marge', { value: 'plafond - patrimoine', expectedRevision: 0 }), 'FORMULA_INVALID');
  await admin.setParameter('calcul.budget.marge', { value: 'plafond - paye', expectedRevision: 0 });
  socle.stateOf({});
  assert.equal(capped().marginCents, 18000, 'le réglage vaut dès la lecture suivante');

  const c = admin.calculsDeBase(ctx, {}).calculs.find((x) => x.key === 'budget.marge');
  assert.equal(c.group, 'Calculs du serveur · Budget');
  assert.equal(c.sorte, 'formule');
  assert.equal(c.formula, 'plafond - paye');
  assert.equal(c.defaultFormula, 'plafond - paye - aPayer');
  assert.equal(c.parameter.key, 'calcul.budget.marge');
  assert.equal(c.evaluation.value, 180, 'exemple en euros : 500 − 320');
  const apercu = admin.previewMetric(ctx, 'budget.marge', { formula: 'plafond - paye - aPayer' });
  assert.equal(apercu.preview.value, 100);
  assert.equal(apercu.current.value, 180);

  await admin.resetParameter('calcul.budget.marge', { expectedRevision: 1 });
  socle.stateOf({});
  assert.equal(capped().marginCents, 10000);

  const regle = admin.calculsDeBase(ctx, {}).calculs.find((x) => x.key === 'budget.ouvert');
  assert.equal(regle.sorte, 'agregat');
  assert.equal(regle.parameter, null);
  assert.match(regle.formula, /en retard, du jour ou à venir/);
});
