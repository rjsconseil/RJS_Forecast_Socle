// Argent de Budget Famille : les totaux par groupe, le budget type, ce qui presse et la répartition. Les sommes viennent de la
// base ; une dépense privée n'entre dans aucun total montré à quelqu'un d'autre (vérifié avec Alice, Bruno et Chloé).
import test from 'node:test';
import assert from 'node:assert/strict';
import { creerFoyer, servirSite } from './famille-support.mjs';

const MESURES = ['nombre', 'aReglerNombre', 'retards', 'revenusRecusCents', 'aRecevoirCents', 'depensesRegleesCents', 'aReglerCents', 'retardsCents', 'horsCycleCents', 'internesCents', 'depensesTotalCents'];
const somme = (groupes, mesure) => groupes.reduce((total, g) => total + g.chiffres[mesure], 0);
const groupe = (groupes, libelle) => groupes.find((g) => g.libelle === libelle);

/** Un mois de novembre complet : revenus reçu et attendu, courses, loyer, retard, projet, épargne, versement et dépenses privées. */
async function moisDeNovembre(site) {
  const { creer, dire, lire } = site;
  const foyer = await creerFoyer(site);
  const { compte: { Alice, Bruno, Chloé }, membre, poste } = foyer;
  const regle = (jour) => ({ statut: 'regle', datePrevue: jour, datePaiement: jour });
  const noter = (qui, entree) => creer(qui, 'MOUVEMENTS.CREER', entree);
  await creer(Alice, 'PATRIMOINE.MOUVEMENTER', { origine: 'depart', montant: 2000 });
  const { projetId } = await creer(Alice, 'PROJETS.CREER', { titre: 'Japon', gabarit: 'voyage', enveloppeCycle: 1000, enveloppePatrimoine: 500, participants: [membre.Alice, membre.Bruno, membre.Chloé] });
  const { id, revision } = (await lire(Alice, 'BUDGET.LIRE')).postes.find((p) => p.nom === 'Courses');
  await dire(Alice, 'POSTES.MODIFIER', { entree: { id, plafond: 150 }, contexte: { expectedRevision: revision } });
  await noter(Alice, { libelle: 'Marché d’octobre', montant: 120, posteId: id, payeurId: membre.Alice, ...regle('2026-10-05') });
  await noter(Alice, { nature: 'recette', libelle: 'Salaire Alice', montant: 3000, posteId: poste.Salaires.id, beneficiaireId: membre.Alice, ...regle('2026-11-01') });
  await noter(Alice, { nature: 'recette', libelle: 'Salaire Bruno', montant: 2000, posteId: poste.Salaires.id, beneficiaireId: membre.Bruno, datePrevue: '2026-11-28' });
  await noter(Alice, { libelle: 'Marché', montant: 100, posteId: id, payeurId: membre.Alice, ...regle('2026-11-02') });
  await noter(Alice, { libelle: 'Drive', montant: 45, posteId: id, payeurId: membre.Bruno, datePrevue: '2026-11-10' });
  await noter(Alice, { libelle: 'Boulanger', montant: 30, posteId: id, payeurId: membre.Alice, datePrevue: '2026-11-02' });
  await noter(Alice, { libelle: 'Loyer', montant: 900, posteId: poste.Logement.id, payeurId: null, ...regle('2026-11-03') });
  await noter(Bruno, { libelle: 'Guide', montant: 200, projetId, payeurId: membre.Bruno, ...regle('2026-11-03') });
  await noter(Bruno, { libelle: 'Billets', montant: 80, projetId, payeurId: membre.Bruno, source: 'patrimoine', ...regle('2026-11-03') });
  await noter(Bruno, { nature: 'versement', libelle: 'Virement', montant: 150, payeurId: membre.Bruno, ...regle('2026-11-03') });
  for (const [qui, libelle, montant] of [[Alice, 'Cadeau pour Chloé', 60], [Bruno, 'Cadeau pour Alice', 25], [Chloé, 'Bonbons', 12]]) await noter(qui, { libelle, montant, prive: true, ...regle('2026-11-03') });
  return { ...foyer, projetId, courses: id };
}

test('famille · argent : chaque regroupement s’additionne au cycle, sans aucune dépense privée', async (t) => {
  const site = await servirSite(t);
  const { lire } = site;
  const { compte: { Alice, Bruno, Chloé }, membre, courses, projetId } = await moisDeNovembre(site);
  const liste = (qui, entree) => lire(qui, 'MOUVEMENTS.LISTER', entree);

  const { bilan } = await liste(Alice);
  assert.deepEqual(MESURES.map((m) => bilan[m]), [9, 2, 1, 300000, 200000, 120000, 7500, 3000, 8000, 15000, 127500]);
  assert.deepEqual([bilan.soldeProjeteCents, bilan.precedentCents, bilan.ecartCents], [372500, 12000, 115500]);
  for (const qui of [Alice, Bruno]) {
    for (const axe of ['date', 'poste', 'personne', 'projet']) {
      const { groupes, bilan: lu } = await liste(qui, { groupe: axe });
      const partages = groupes.filter((g) => g.axe === axe);
      for (const mesure of MESURES) assert.equal(somme(partages, mesure), lu[mesure], `${axe} : ${mesure}`);
      assert.deepEqual(partages.map((g) => g.nombre), partages.map((g) => g.chiffres.nombre), `${axe} : autant de lignes que la base en compte`);
      assert.deepEqual(groupes.filter((g) => g.axe === 'prive').map((g) => [g.nombre, g.chiffres.depensesTotalCents]), [[1, qui === Alice ? 6000 : 2500]], 'la sienne, à part');
    }
  }
  const parPoste = (await liste(Alice, { groupe: 'poste' })).groupes;
  assert.deepEqual(parPoste.map((g) => g.libelle ?? g.axe), ['Salaires', 'Logement', 'Courses', 'poste', 'prive'], 'le plus lourd d’abord');
  assert.deepEqual([groupe(parPoste, 'Courses').plafond.niveau, groupe(parPoste, 'Courses').chiffres.precedentCents, groupe(parPoste, 'Courses').chiffres.ecartCents], ['over', 12000, 5500]);
  assert.deepEqual((await liste(Alice, { groupe: 'date' })).groupes.map((g) => g.axe === 'date' && g.cle), ['2026-11-03', '2026-11-10', '2026-11-28', '2026-11-02', '2026-11-01', false], 'aujourd’hui et la suite, puis ce qui est passé');
  assert.deepEqual((await liste(Alice, { groupe: 'personne' })).groupes.map((g) => [g.libelle, g.nombre]), [['Alice', 3], ['Bruno', 5], [null, 1], [null, 1]], 'dans l’ordre du foyer, puis le pot commun');

  // Un filtre garde le sous-total de la base quand elle a exactement ces lignes ; sinon, seulement leur nombre.
  const croises = (await liste(Alice, { groupe: 'personne', posteId: courses })).groupes;
  assert.deepEqual(croises.map((g) => [g.libelle, g.nombre, g.chiffres.depensesTotalCents, g.chiffres.part]), [['Alice', 2, 13000, 74.3], ['Bruno', 1, 4500, 25.7]]);
  assert.deepEqual((await liste(Alice, { groupe: 'poste', membreId: membre.Bruno })).groupes.map((g) => [g.libelle, g.nombre, g.chiffres?.depensesTotalCents]).slice(0, 2), [['Salaires', 1, 0], ['Courses', 1, 4500]], 'le salaire de Bruno est à Bruno');
  assert.deepEqual((await liste(Alice, { groupe: 'poste', texte: 'marché' })).groupes.map((g) => [g.libelle, g.nombre, g.chiffres]), [['Courses', 1, null]]);
  const aPayer = await liste(Alice, { groupe: 'date', vue: 'a_payer' });
  assert.deepEqual([aPayer.compteurs, aPayer.total, aPayer.groupes.map((g) => g.cle)], [{ tous: 10, entrees: 2, depenses: 7, retards: 1, aPayer: 2 }, 2, ['2026-11-10', '2026-11-02']]);
  assert.equal((await site.refus(Alice, 'MOUVEMENTS.LISTER', { groupe: 'humeur' })).body.error.code, 'VALIDATION');
  assert.deepEqual((await liste(Alice, { projetId })).mouvements.length, 2, 'un projet seul donne toutes ses lignes');

  // Chloé lit ses dépenses et celles du projet où elle est, sans aucun montant du foyer.
  const chloe = await liste(Chloé, { groupe: 'projet' });
  assert.deepEqual(chloe.groupes.map((g) => [g.axe, g.libelle, g.nombre, g.chiffres?.depensesTotalCents ?? null]), [['projet', 'Japon', 2, null], ['prive', null, 1, 1200]]);
  assert.deepEqual([chloe.bilan, chloe.poche, chloe.priorite.depasse, chloe.priorite.retards], [null, { pocheCents: 4000, pocheDepenseCents: 1200, pocheResteCents: 2800 }, null, 0]);
});

test('famille · argent : ce qui presse, les plafonds et qui a payé', async (t) => {
  const site = await servirSite(t);
  const { lire } = site;
  const { compte: { Alice, Chloé }, membre, courses } = await moisDeNovembre(site);
  const { priorite } = await lire(Alice, 'MOUVEMENTS.LISTER', { vue: 'entrees', posteId: courses });
  assert.deepEqual([priorite.retards, priorite.retard.libelle, priorite.prochain.libelle, priorite.prochain.dateCompte], [1, 'Boulanger', 'Drive', '2026-11-10'], 'les filtres n’y changent rien');
  assert.deepEqual([priorite.depasses, priorite.depasse], [1, { posteId: courses, nom: 'Courses', depassementCents: 2500 }]);

  const { plafonds, postes, comptes } = await lire(Alice, 'BUDGET.LIRE');
  assert.deepEqual([plafonds.regleCents, plafonds.aReglerCents, plafonds.consommeCents, plafonds.precedentCents, plafonds.ecartCents, plafonds.aSurveiller, plafonds.depasses], [10000, 7500, 17500, 12000, 5500, 0, 1]);
  assert.deepEqual(postes.find((p) => p.id === courses).payeurs, [{ membreId: membre.Alice, montantCents: 13000, part: 74.3 }, { membreId: membre.Bruno, montantCents: 4500, part: 25.7 }]);
  assert.deepEqual((await lire(Alice, 'POSTES.EXPLIQUER', { id: courses })).payeurs.map((p) => p.montantCents), [13000, 4500]);
  assert.equal(comptes.length, 4, 'les parents lisent les comptes de chacun');
  const vuParChloe = await lire(Chloé, 'BUDGET.LIRE');
  assert.deepEqual([vuParChloe.regulier, vuParChloe.seriesArretees, vuParChloe.comptes.map((c) => c.nom), vuParChloe.postes.every((p) => !p.payeurs.length)], [null, [], ['Chloé'], true]);
});

test('famille · argent : le budget type ramène chaque échéance à un mois', async (t) => {
  const site = await servirSite(t);
  const { lire, creer, dire } = site;
  const { compte: { Alice }, poste } = await creerFoyer(site);
  const vide = (await lire(Alice, 'BUDGET.LIRE')).regulier;
  assert.deepEqual([vide.nombre, vide.entreesCents, vide.chargesCents, vide.soldeCents, vide.partCharges], [0, 0, 0, 0, null]);
  for (const [libelle, montant, cadence, nom] of [['Salaire', 3000, 'monthly', 'Salaires'], ['Loyer', 900, 'monthly', 'Logement'], ['Panier', 20, 'weekly', 'Courses'], ['Assurance', 90, 'quarterly', 'Assurances'], ['Taxe', 600, 'yearly', 'Logement'], ['Piano', 40, 'monthly', 'Activités des enfants']]) {
    await creer(Alice, 'SERIES.CREER', { libelle, montant, cadence, debut: '2026-11-05', posteId: poste[nom].id });
  }
  const piano = (await lire(Alice, 'BUDGET.LIRE')).series.find((s) => s.libelle === 'Piano');
  await dire(Alice, 'SERIES.ARRETER', { entree: { id: piano.id }, contexte: { expectedRevision: piano.revision } });
  const { regulier, series, seriesArretees } = await lire(Alice, 'BUDGET.LIRE');
  assert.deepEqual(Object.fromEntries(series.map((s) => [s.libelle, s.moyenneCents])), { Salaire: 300000, Loyer: 90000, Panier: 8667, Assurance: 3000, Taxe: 5000 });
  assert.deepEqual([regulier.nombre, regulier.entreesCents, regulier.chargesCents, regulier.soldeCents, regulier.partCharges], [5, 300000, 106667, 193333, 35.6]);
  assert.deepEqual([seriesArretees.map((s) => [s.libelle, s.moyenneCents]), series[0].prochaine], [[['Piano', null]], '2026-11-05']);
});

test('famille · argent : la répartition du récapitulatif, tout le foyer ou hors projets', async (t) => {
  const site = await servirSite(t);
  const { lire } = site;
  const { compte: { Alice }, projetId } = await moisDeNovembre(site);
  const repartition = async (entree) => (await lire(Alice, 'RECAPITULATIF.LIRE', entree)).repartitions;
  const lignes = (parts) => parts.map((p) => [p.libelle ?? p.cle, p.depensesTotalCents, p.part]);
  const tout = await repartition({});
  assert.deepEqual(lignes(tout.poste), [['Logement', 90000, 70.6], [null, 20000, 15.7], ['Courses', 17500, 13.7]]);
  assert.deepEqual(lignes(tout.groupe), [['logement', 90000, 70.6], [null, 20000, 15.7], ['quotidien', 17500, 13.7]]);
  assert.deepEqual(lignes(tout.personne), [[null, 90000, 70.6], ['Bruno', 24500, 19.2], ['Alice', 13000, 10.2]]);
  assert.deepEqual(lignes(tout.projet), [[null, 107500, 84.3], ['Japon', 20000, 15.7]]);
  assert.equal(tout.total.depensesTotalCents, 127500, 'le total réunit les parts');
  const horsProjets = await repartition({ perimetre: 'hors_projets' });
  assert.deepEqual([lignes(horsProjets.poste), horsProjets.projet, horsProjets.total.depensesTotalCents], [[['Logement', 90000, 83.7], ['Courses', 17500, 16.3]], [], 107500]);
  assert.deepEqual(Object.values(await repartition({ perimetre: `sans:${projetId}` })), [[], [], [], [], null], 'la base ne le calcule pas : on ne montre rien');
  assert.deepEqual(lignes((await repartition({ jour: '2026-10-31' })).poste), [['Courses', 12000, 100]], 'à une autre date, la base relit');
});
