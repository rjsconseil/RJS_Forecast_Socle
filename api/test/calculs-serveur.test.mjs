// Calculs du serveur (Réglages › Calculs de base) : les chiffres calculés ligne à ligne par le serveur sont déclarés
// par leur nom, avec une formule réglable pour tout le site (une formule par ligne, additionnée, pour un agrégat).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSocle, makeUser, rejects } from './helpers.mjs';
import { agregat, calcul } from '../src/produit/calculs/index.mjs';
import { calculsDeclares, exempleDe, FAMILLES_CALCULS, reinitialiserCalculs } from '../../m_moteur/api/m_settings/m_calculations.mjs';
import { CHAMPS } from '../src/produit/champs.mjs';
import { scan } from '../../m_moteur/api/m_services/m_introspection/m_screen_control.mjs';
import { capReport } from '../src/modules/budget/lines.mjs';

test('calculs du serveur : chacun a un nom unique, une famille, une description et des champs nommés', () => {
  const list = calculsDeclares();
  assert.ok(list.length >= 20);
  assert.equal(new Set(list.map((d) => d.key)).size, list.length);
  for (const d of list) {
    assert.ok(FAMILLES_CALCULS.includes(d.famille), d.key);
    assert.ok(d.label && d.description, d.key);
    if (d.sorte === 'agregat') assert.ok(d.regle, d.key);
    else assert.ok(exempleDe(d.key).value !== undefined, d.key);
  }
  // Un champ servi qu'un écran affiche tel quel a son nom au dictionnaire des champs (même nom pour le même chiffre).
  const affiches = new Set(scan().champs.map((c) => c.champ));
  const inconnus = list.flatMap((d) => d.champs).filter((c) => affiches.has(c) && !Object.hasOwn(CHAMPS, c));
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
  assert.equal(regle.parameter.key, 'calcul.budget.ouvert');
  assert.equal(regle.formula, 'si(estOuvert, montantPrevu, 0)');
  assert.match(regle.regle, /en retard, du jour ou à venir/);
  assert.ok(regle.references.includes('estOuvert'));
  assert.equal(regle.evaluation.value, 120, 'ligne d’exemple ouverte : 120 €');
});

test('calculs du serveur : la règle d’un agrégat se règle aussi, par sa formule par ligne', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await makeUser(socle);
  const admin = socle.modules.administration;
  reinitialiserCalculs();
  const lignes = [
    { direction: 'charge', plannedCents: 1000, realizedCents: 900, settled: true, status: 'paid' },
    { direction: 'charge', plannedCents: 2000, realizedCents: 0, settled: false, status: 'late' },
    { direction: 'income', plannedCents: 5000, realizedCents: 0, settled: false, status: 'pending' },
    { direction: 'charge', plannedCents: 700, realizedCents: 0, settled: false, status: 'unrealized' },
  ];
  assert.equal(agregat('budget.ouvert', lignes), 7000);
  assert.equal(agregat('budget.ouvertSigne', lignes), 3000);
  assert.equal(agregat('budget.soldeRegle', lignes), -900);

  await rejects(admin.setParameter('calcul.budget.ouvert', { value: 'si(estInconnu, montantPrevu, 0)', expectedRevision: 0 }), 'FORMULA_INVALID');
  // Ne plus compter les entrées attendues dans le montant ouvert.
  await admin.setParameter('calcul.budget.ouvert', { value: 'si(estOuvert, si(estEntree, 0, montantPrevu), 0)', expectedRevision: 0 });
  socle.stateOf({});
  assert.equal(agregat('budget.ouvert', lignes), 2000, 'le réglage vaut dès la lecture suivante');
  const apercu = admin.previewMetric(ctx, 'budget.ouvert', { formula: 'montantPrevu' });
  assert.equal(apercu.preview.value, 120);
  assert.match(apercu.preview.explanation, /ligne d’exemple/);

  await admin.resetParameter('calcul.budget.ouvert', { expectedRevision: 1 });
  socle.stateOf({});
  assert.equal(agregat('budget.ouvert', lignes), 7000);
});

test('calculs du serveur, famille Patrimoine : mêmes résultats que la projection et les objectifs d’avant', () => {
  reinitialiserCalculs();
  const reel = calcul('patrimoine.rendementReel', { taux: 4, inflation: 2 });
  assert.equal(reel, ((1 + 4 / 100) / (1 + 2 / 100) - 1) * 100, 'non arrondi');
  assert.equal(calcul('patrimoine.capitalApresRendement', { capital: 1000000, taux: 4, annees: 0.5 }), Math.round(1000000 * 1.04 ** 0.5));
  assert.equal(calcul('patrimoine.indicePrix', { indice: 1.02, inflation: 2, annees: 1 }), 1.02 * 1.02);
  assert.equal(calcul('patrimoine.couvert', { capital: 800000, reserve: 900000, objectif: 520000 }), 0, 'rien de disponible');
  assert.equal(calcul('patrimoine.couverture', { couvert: 0, objectif: null }), null, 'hors horizon');
  assert.equal(calcul('patrimoine.coutFutur', { objectif: 500000, inflation: 2, annees: -1 }), 500000, 'échéance passée : pas d’inflation');
  assert.equal(calcul('patrimoine.provisionParPeriode', { cout: 530604, periodes: 0 }), null);
  assert.equal(calcul('patrimoine.provisionParPeriode', { cout: 530604, periodes: 36 }), Math.ceil(530604 / 36));
  assert.equal(calcul('patrimoine.stockApres', { stockAvant: null, resultat: 45000, preleve: 0 }), null);
  assert.equal(calcul('patrimoine.progression', { stock: 1225000, objectif: 0 }), null);
  assert.equal(agregat('patrimoine.retenuParLeCycle', [{ fundingSource: 'cycle', paidCents: 300 }, { fundingSource: 'patrimoine', paidCents: 200 }]), 300);
  assert.equal(agregat('patrimoine.preleveHorsCycle', [{ fundingSource: 'cycle', paidCents: 300 }, { fundingSource: 'patrimoine', paidCents: 200 }]), 200);
});

test('calculs du serveur, famille Mes projets : mêmes résultats que les chiffres des tâches et des enveloppes d’avant', () => {
  reinitialiserCalculs();
  assert.equal(calcul('financement.resteSelonLeTemps', { part: 45000, heuresPrevues: 10, heuresPassees: 4 }), 27000);
  assert.equal(calcul('financement.resteSelonLeTemps', { part: 45000, heuresPrevues: 10, heuresPassees: 12 }), -9000, 'temps dépassé : reste négatif');
  assert.equal(calcul('financement.resteSelonLeTemps', { part: 45000, heuresPrevues: null, heuresPassees: 4 }), null);
  assert.equal(calcul('financement.tempsConsomme', { heuresPrevues: 3, heuresPassees: 1 }), 33.3);
  assert.equal(calcul('financement.partInutilisee', { terminee: 1, ouvert: 0, part: 45000, paye: 40000 }), 5000);
  assert.equal(calcul('financement.partInutilisee', { terminee: 1, ouvert: 0, part: null, paye: 40000 }), 0, 'sans part : rien à rendre');
  assert.equal(calcul('financement.partInutilisee', { terminee: 0, ouvert: 0, part: 45000, paye: 0 }), 0);
  assert.equal(calcul('projets.avancement', { terminees: 0, taches: 0 }), 0);
  assert.equal(calcul('projets.avancement', { terminees: 1, taches: 3 }), 33);
  assert.equal(calcul('projets.tempsSurPrevu', { passees: 1800, prevues: 4000, toutesEstimees: 0 }), null);
  assert.equal(calcul('financement.complementDemande', { demande: 30000, part: 45000 }), 0);
  assert.equal(calcul('financement.enveloppeApresAbandon', { enveloppe: 200000, paye: 120000, facture: 0 }), 120000);
  assert.equal(agregat('financement.sommeDesEnveloppes', [{ allocationCents: 1000 }, { allocationCents: null }]), 1000);
  assert.equal(agregat('financement.depassementsAccordes', [{ status: 'approved', amountCents: 500 }, { status: 'billed', amountCents: 300 }]), 500);
});

test('calculs du serveur : la source des lignes d’un agrégat se choisit parmi les formes qui lisent le même objet', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await makeUser(socle);
  const admin = socle.modules.administration;
  reinitialiserCalculs();
  const bilans = [
    { patrimoine: { capitalizedCents: 1000, projectsCents: 300, withdrawnCents: 50 } },
    { patrimoine: { capitalizedCents: 2000, projectsCents: 100, withdrawnCents: 0 } },
  ];
  assert.equal(agregat('patrimoine.verseDesCyclesClos', bilans), 3000);
  // Les trois montants d'un bilan de cycle sont des sources possibles les uns des autres.
  const c = admin.calculsDeBase(ctx, {}).calculs.find((x) => x.key === 'patrimoine.verseDesCyclesClos');
  assert.equal(c.ligne.cle, 'bilan.verse');
  assert.equal(c.ligne.objet, 'bilan de cycle');
  assert.deepEqual(c.sources.map((s) => s.cle), ['bilan.verse', 'bilan.projets', 'bilan.preleve']);
  assert.equal(c.sourceParameter.key, 'calcul-source.patrimoine.verseDesCyclesClos');

  await rejects(admin.setParameter('calcul-source.patrimoine.verseDesCyclesClos', { value: 'ligneDeBudget', expectedRevision: 0 }), 'VALIDATION');
  await admin.setParameter('calcul-source.patrimoine.verseDesCyclesClos', { value: 'bilan.projets', expectedRevision: 0 });
  socle.stateOf({});
  assert.equal(agregat('patrimoine.verseDesCyclesClos', bilans), 400, 'la nouvelle source vaut dès la lecture suivante');
  assert.equal(admin.calculsDeBase(ctx, {}).calculs.find((x) => x.key === 'patrimoine.verseDesCyclesClos').ligne.cle, 'bilan.projets');

  // Ligne de budget : une source qui n'a pas les valeurs employées par la formule est refusée, avec un message clair.
  await rejects(admin.setParameter('calcul-source.budget.ouvert', { value: 'reglementDeProjet', expectedRevision: 0 }), 'FORMULA_INVALID');
  // « Payé » n'emploie que estEntree et montantRegle : il peut lire la forme « Ligne réglée ».
  await admin.setParameter('calcul-source.budget.paye', { value: 'reglementDeProjet', expectedRevision: 0 });
  socle.stateOf({});
  assert.equal(agregat('budget.paye', [{ direction: 'income', realizedCents: 900 }, { direction: 'charge', realizedCents: 100 }]), 100);
  // Une forme sans voisine (agrégat qui lit seul son objet) n'a pas de paramètre de choix.
  assert.equal(admin.calculsDeBase(ctx, {}).calculs.find((x) => x.key === 'projets.heuresPassees').sourceParameter, null);

  await admin.resetParameter('calcul-source.patrimoine.verseDesCyclesClos', { expectedRevision: 1 });
  await admin.resetParameter('calcul-source.budget.paye', { expectedRevision: 1 });
  socle.stateOf({});
  assert.equal(agregat('patrimoine.verseDesCyclesClos', bilans), 3000);
  reinitialiserCalculs();
});
