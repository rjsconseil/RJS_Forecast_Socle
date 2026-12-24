// L'épargne du foyer, vue par le CHUB : l'état de chaque objectif et sa raison, l'aperçu avant d'écrire, l'épargne visée d'un
// cycle figée à sa clôture, le bilan et la comparaison de deux photos. Le jour des essais est le 3 novembre 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { creerFoyer, servirSite } from './famille-support.mjs';

/** Un foyer ouvert depuis mai, avec une épargne de départ, et de quoi créer un objectif déjà alimenté. */
async function ouvrirEpargne(t, { demarrage = '2026-05-01', depart = 10000 } = {}) {
  const site = await servirSite(t);
  const foyer = await creerFoyer(site, { demarrage });
  const { compte } = foyer;
  const bouger = (entree) => site.creer(compte.Alice, 'PATRIMOINE.MOUVEMENTER', entree);
  await bouger({ origine: 'depart', montant: depart, jour: demarrage });
  const lire = (qui = 'Alice') => site.lire(compte[qui], 'PATRIMOINE.LIRE');
  /** Crée un objectif, puis y verse chaque somme : { 'AAAA-MM-JJ': euros }. */
  const viser = async (nom, cible, echeance, versements = {}) => {
    const { objectifId } = await site.creer(compte.Alice, 'OBJECTIFS.CREER', { nom, cible, echeance });
    for (const [jour, montant] of Object.entries(versements)) await bouger({ objectifId, montant, jour });
    return objectifId;
  };
  const changer = async (id, entree) => site.dire(compte.Alice, 'OBJECTIFS.MODIFIER', { entree: { id, ...entree }, contexte: { expectedRevision: (await lire()).objectifs.find((o) => o.id === id).revision } });
  return { ...site, ...foyer, bouger, lireEpargne: lire, viser, changer };
}
const parNom = (liste, nom) => liste.find((o) => o.nom === nom);

test('famille · objectifs : l’état, sa raison, le rythme et les essais', async (t) => {
  const f = await ouvrirEpargne(t);
  await f.viser('Vacances', 3000, '2027-05-01', { '2026-05-10': 600, '2026-08-05': 200, '2026-09-05': 200, '2026-10-05': 200 });
  await f.viser('Vélo', 800, '2027-03-01', { '2026-07-10': 100, '2026-08-10': 150, '2026-09-10': 150, '2026-10-10': 150 });
  await f.viser('Voiture', 5000, '2026-12-01', { '2026-08-20': 100, '2026-09-20': 100, '2026-10-20': 100 });
  await f.viser('Piano', 1200, '2026-10-15', { '2026-08-20': 400 });
  await f.viser('Cabane', 2000, null);
  await f.viser('Robot', 900, null, { '2026-05-12': 300 });
  await f.viser('Jardin', 900, '2027-08-01', { '2026-05-12': 300 });
  await f.viser('Livres', 200, '2027-01-01', { '2026-10-02': 200 });
  await f.viser('Tente', 400, '2027-02-01', { '2026-11-02': 100 });
  await f.viser('Fête', 300, '2026-11-30', { '2026-11-02': 100 });
  await f.changer(await f.viser('Surf', 500, null, { '2026-10-02': 500 }), { statut: 'atteint' });
  await f.changer(await f.viser('Moto', 5000, null), { statut: 'abandonne' });

  const { objectifs, visees } = await f.lireEpargne();
  const etats = Object.fromEntries(objectifs.map((o) => [o.nom, [o.suivi.etat, o.suivi.raison]]));
  assert.deepEqual(etats, {
    Vacances: ['a_surveiller', 'court'], 'Vélo': ['en_bonne_voie', 'tient'], Voiture: ['en_retard', 'trop_court'], Piano: ['en_retard', 'date_passee'],
    Cabane: ['a_surveiller', 'rien'], Robot: ['a_surveiller', 'arret'], Jardin: ['en_retard', 'arret'], Livres: ['atteint', 'reuni'],
    Tente: ['en_bonne_voie', 'demarre'], 'Fête': ['a_surveiller', 'proche'], Surf: ['atteint', 'atteint'], Moto: ['abandonne', 'abandonne'],
  });
  const vacances = parNom(objectifs, 'Vacances');
  assert.deepEqual([vacances.chiffres.placeCents, vacances.chiffres.resteCents, vacances.chiffres.effortMensuelCents], [120000, 180000, 30000]);
  assert.deepEqual([vacances.suivi.rythmeCents, vacances.suivi.tenue, vacances.suivi.manqueCents, vacances.suivi.cycles, vacances.suivi.atteintLe, vacances.suivi.moisDeRetard, vacances.suivi.joursRestants, vacances.suivi.dernierLe],
    [20000, 67, 10000, 9, '2027-08-03', 3, 179, '2026-10-05']);
  assert.equal(parNom(objectifs, 'Vélo').suivi.atteintLe, '2027-01-03', 'la date où il sera atteint, avant sa date voulue');
  assert.deepEqual([visees.enCours, visees.enBonneVoie, visees.aSurveiller, visees.enRetard, visees.atteints, visees.abandonnes], [9, 2, 4, 3, 2, 1]);
  assert.equal(visees.prochainId, parNom(objectifs, 'Vélo').id);
  assert.equal(visees.resteCents, visees.viseCents - visees.placeCents);

  // « Et si on mettait 50 € de plus ? » : le montant exact qui manque fait tenir la date, moins ne suffit pas.
  assert.deepEqual(vacances.essais.map((e) => [e.plusCents, e.juste, e.parCycleCents, e.cycles, e.moisGagnes, e.tenu]), [
    [2000, false, 22000, 9, 0, false], [5000, false, 25000, 8, 1, false], [10000, true, 30000, 6, 3, true], [20000, false, 40000, 5, 4, true],
  ]);
  assert.deepEqual(parNom(objectifs, 'Surf').essais, []);
  // Le cycle en cours demande 300 € aux vacances. La tente a reçu 100 € sur les 133,34 € qu'il lui fallait ; la cabane, sans date, ne demande rien.
  const cycle = (nom) => { const c = parNom(objectifs, nom).cyclePresent; return [c.viseeCents, c.placeCents, c.manqueCents, c.tenu]; };
  assert.deepEqual([cycle('Vacances'), cycle('Tente'), cycle('Cabane')], [[30000, 0, 30000, false], [13334, 10000, 3334, false], [0, 0, 0, true]]);
});

test('famille · épargne : l’aperçu annonce ce que l’écriture fera, et ce qui serait refusé', async (t) => {
  const f = await ouvrirEpargne(t, { depart: 1000 });
  const objectifId = await f.viser('Vacances', 3000, '2027-05-01', { '2026-09-05': 100, '2026-10-05': 100 });
  const apercevoir = (entree) => f.lire(f.compte.Alice, 'PATRIMOINE.APERCEVOIR', entree);
  const geste = { origine: 'apport', montant: 250, jour: '2026-11-03', objectifId, depuisLeStock: true };
  const apercu = await apercevoir(geste);
  assert.deepEqual([apercu.possible, apercu.avant.patrimoine.libreCents, apercu.apres.patrimoine.libreCents], [true, 100000, 75000]);
  assert.equal(apercu.avant.patrimoine.stockCents, apercu.apres.patrimoine.stockCents, 'placer ne change pas le total');
  await f.bouger(geste);
  const apres = await f.lireEpargne();
  const vacances = apres.objectifs[0];
  assert.deepEqual(apercu.apres.patrimoine, apres.courant);
  assert.deepEqual(apercu.apres.objectif, { ...vacances.chiffres, suivi: vacances.suivi, cyclePresent: vacances.cyclePresent });

  const tenter = async (entree) => { const a = await apercevoir(entree); return [a.possible, a.refus]; };
  assert.deepEqual(await tenter({ origine: 'apport', montant: 5000, objectifId, depuisLeStock: true }), [false, 'libre']);
  assert.deepEqual(await tenter({ origine: 'retrait', montant: 9000 }), [false, 'epargne']);
  assert.deepEqual(await tenter({ origine: 'retrait', montant: 500, objectifId }), [false, 'objectif']);
  assert.deepEqual(await tenter({ origine: 'apport', montant: 20 }), [true, null]);
  assert.equal((await f.lireEpargne()).courant.stockCents, apres.courant.stockCents, 'un aperçu n’écrit rien');
  await f.refus(f.compte.Alice, 'PATRIMOINE.APERCEVOIR', { montant: 0 });
  await f.refus(f.compte.Chloé, 'PATRIMOINE.APERCEVOIR', { montant: 20 });

  // Un placement se lit en une ligne ; une dépense de projet payée par l'épargne en est une sortie.
  const { projetId } = await f.creer(f.compte.Alice, 'PROJETS.CREER', { titre: 'Travaux', gabarit: 'travaux', enveloppePatrimoine: 500, participants: [f.membre.Alice] });
  await f.creer(f.compte.Alice, 'MOUVEMENTS.CREER', { libelle: 'Peinture', montant: 80, datePrevue: '2026-11-03', payeurId: f.membre.Alice, projetId, source: 'patrimoine', statut: 'regle', datePaiement: '2026-11-03' });
  const { mouvements } = await f.lireEpargne();
  assert.deepEqual(mouvements.map((m) => [m.sorte, m.sens, m.montantCents, m.objectif ?? m.projet]).sort(), [
    ['apport', 'entree', 10000, 'Vacances'], ['apport', 'entree', 10000, 'Vacances'], ['depart', 'entree', 100000, null], ['place', 'interne', 25000, 'Vacances'], ['projet', 'sortie', -8000, 'Travaux'],
  ]);
  assert.equal(mouvements.find((m) => m.sorte === 'place').membreId, f.membre.Alice);
});

test('famille · objectifs : le rythme proposé avant de créer est celui que la base demandera', async (t) => {
  const f = await ouvrirEpargne(t);
  await f.viser('Vacances', 3000, '2027-05-01');
  const proposer = (entree) => f.lire(f.compte.Alice, 'OBJECTIFS.APERCEVOIR', entree);
  const propose = await proposer({ cible: 1000, echeance: '2027-02-10' });
  assert.deepEqual([propose.resteCents, propose.cyclesAvantLaDate, propose.parCycleCents, propose.effortPresentCents, propose.effortTotalCents], [100000, 3, 33334, 50000, 83334]);
  const objectifId = await f.viser('Piano', 1000, '2027-02-10');
  const { objectifs, visees } = await f.lireEpargne();
  assert.equal(parNom(objectifs, 'Piano').chiffres.effortMensuelCents, propose.parCycleCents);
  assert.equal(visees.effortMensuelCents, propose.effortTotalCents);
  // En changer la date ne le compte pas deux fois ; sans date, il n'y a pas de rythme à tenir.
  assert.equal((await proposer({ objectifId, cible: 1000, echeance: '2027-01-10' })).effortTotalCents, 100000);
  assert.deepEqual(await proposer({ cible: 1000 }).then((p) => [p.parCycleCents, p.cyclesAvantLaDate, p.passee]), [null, null, false]);
  assert.equal((await proposer({ cible: 1000, echeance: '2026-10-01' })).passee, true);
});

test('famille · clôture : les étapes, leur avancement, puis l’épargne visée figée ce jour-là', async (t) => {
  const f = await ouvrirEpargne(t, { demarrage: '2026-10-01', depart: 5000 });
  const { compte, membre, poste } = f;
  const vacances = await f.viser('Vacances', 1200, '2027-04-01', { '2026-10-05': 50 });
  const depense = (libelle, montant, champs = {}) => f.creer(compte.Alice, 'MOUVEMENTS.CREER', { nature: 'depense', libelle, montant, datePrevue: '2026-10-12', payeurId: membre.Alice, statut: 'regle', datePaiement: '2026-10-12', ...champs });
  await f.creer(compte.Alice, 'MOUVEMENTS.CREER', { nature: 'recette', libelle: 'Salaire', montant: 3000, datePrevue: '2026-10-02', beneficiaireId: membre.Alice, statut: 'regle', datePaiement: '2026-10-02', posteId: poste.Salaires.id });
  await depense('Courses', 100, { posteId: poste.Courses.id });
  await depense('Marché', 40);
  await depense('Marché', 40);
  await depense('Cantine', 84, { statut: 'prevu', datePaiement: undefined, posteId: poste.Courses.id });

  const lire = (entree) => f.lire(compte.Alice, 'CLOTURE.LIRE', entree);
  const avant = await lire();
  assert.deepEqual([avant.cycle.cle, avant.suivi.points, avant.suivi.traites, avant.suivi.restants, avant.suivi.avancementCloture], ['2026-10', 5, 4, 1, 80]);
  assert.deepEqual(avant.verifications.map((v) => [v.cle, v.lignes.length]), [['sans_poste', 2], ['doublon', 1]]);
  assert.deepEqual(avant.etapes.map((e) => [e.cle, e.etat, e.nombre]), [
    ['verifier', 'a_surveiller', 3], ['regler', 'a_faire', 1], ['partager', 'a_surveiller', avant.equilibre.length], ['epargner', 'a_surveiller', 1], ['clore', 'en_attente', 0],
  ]);
  // En octobre, il restait 1 200 € à mettre en six cycles : 200 € visés, 50 € placés.
  assert.deepEqual([avant.visee.viseeCents, avant.visee.placeCents, avant.visee.manqueCents, avant.visee.tenu], [20000, 5000, 15000, false]);
  assert.equal(avant.suivant.cle, '2026-11');
  const { aClore } = await f.lireEpargne();
  assert.deepEqual([aClore.cle, aClore.restants], ['2026-10', 1]);

  const [cantine] = avant.points;
  await f.dire(compte.Alice, 'MOUVEMENTS.REGLER', { entree: { id: cantine.id, datePaiement: '2026-10-30' }, contexte: { requestKey: 'regler-cantine', expectedRevision: cantine.revision } });
  const pret = await lire();
  assert.deepEqual([pret.pret, pret.resultatCents, pret.suivi.apresClotureCents, pret.etapes.at(-1).etat], [true, 273600, 778600, 'a_faire']);
  await f.creer(compte.Alice, 'CLOTURE.VALIDER', { cycle: '2026-10', expectedResultCents: pret.resultatCents, note: 'Un bon mois' });
  assert.equal((await f.lireEpargne()).courant.stockCents, pret.suivi.apresClotureCents, 'l’épargne annoncée est celle qu’on obtient');

  // Viser plus haut ensuite ne change pas ce qu'on juge du cycle clos.
  await f.changer(vacances, { cible: 9000 });
  const clos = await lire({ cycle: '2026-10' });
  assert.deepEqual(clos.etapes.map((e) => [e.etat, e.nombre]), Array(5).fill(['a_jour', 0]));
  assert.deepEqual([clos.photo.note, clos.photo.auteurId, clos.verifications.length], ['Un bon mois', membre.Alice, 0]);
  assert.deepEqual([clos.visee.viseeCents, clos.visee.placeCents, clos.visee.manqueCents, clos.visee.miseDeCoteCents], [20000, 5000, 15000, avant.visee.miseDeCoteCents - 8400]);
  assert.deepEqual(clos.objectifs.map((o) => [o.nom, o.viseeCents, o.tenu]), [['Vacances', 20000, false]]);

  const { cycles, annees, detail } = await f.lire(compte.Alice, 'BILANS.LIRE');
  const octobre = cycles.find((c) => c.cle === '2026-10');
  assert.equal(detail.cle, '2026-10', 'sans choix, le dernier cycle terminé');
  assert.deepEqual([octobre.visee.viseeCents, octobre.auteurId, octobre.note, octobre.suivi.partConservee], [20000, membre.Alice, 'Un bon mois', 91]);
  assert.deepEqual(detail.natures.map((n) => [n.cle, n.montantCents, n.partDesDepenses]).sort(), [['autre', 8000, 30], [poste.Courses.groupe, 18400, 70]].sort());
  assert.deepEqual(detail.postes.map((p) => [p.nom, p.sens, p.regleCents]), [['Salaires', 'recette', 300000], ['Courses', 'depense', 18400], [null, 'depense', 8000]]);
  assert.deepEqual(annees.map((a) => [a.id, a.soldeCents, a.epargneCents, a.stockCents]), [['2026', 273600, 278600, 778600]], 'l’épargne de départ n’est pas mise de côté dans l’année');
  assert.equal((await f.lire(compte.Alice, 'BILANS.LIRE', { cycle: '2026-11' })).detail.cle, '2026-11');
  assert.equal((await f.refus(compte.Alice, 'BILANS.LIRE', { cycle: '2031-01' })).status, 404);
  for (const page of ['PATRIMOINE.LIRE', 'CLOTURE.LIRE', 'BILANS.LIRE']) assert.equal((await f.refus(compte.Chloé, page)).status, 403);
});

test('famille · photos : l’aperçu dit ce qui sera gardé, et la comparaison dit si c’est mieux', async (t) => {
  const f = await ouvrirEpargne(t, { demarrage: '2026-10-01', depart: 1000 });
  const { compte, membre, poste } = f;
  const regle = (nature, libelle, montant, jour, champs) => f.creer(compte.Alice, 'MOUVEMENTS.CREER', { nature, libelle, montant, datePrevue: jour, statut: 'regle', datePaiement: jour, ...champs });
  await regle('depense', 'Courses', 100, '2026-10-12', { posteId: poste.Courses.id, payeurId: membre.Alice });
  await regle('recette', 'Salaire', 2000, '2026-10-02', { posteId: poste.Salaires.id, beneficiaireId: membre.Alice });
  await regle('depense', 'Courses', 60, '2026-11-02', { posteId: poste.Courses.id, payeurId: membre.Alice });
  await regle('recette', 'Salaire', 2500, '2026-11-02', { posteId: poste.Salaires.id, beneficiaireId: membre.Alice });
  await f.viser('Vacances', 1200, '2027-04-01', { '2026-10-05': 50, '2026-11-02': 100 });

  const apercu = await f.lire(compte.Alice, 'PHOTOS.APERCEVOIR', { jour: '2026-10-31' });
  assert.deepEqual([apercu.cycle.cle, apercu.revenusCents, apercu.depensesCents, apercu.soldeCents, apercu.stockCents, apercu.objectifs], ['2026-10', 200000, 10000, 190000, 105000, 1]);
  const a = await f.creer(compte.Alice, 'PHOTOS.PRENDRE', { titre: 'Fin octobre', jour: '2026-10-31' });
  const b = await f.creer(compte.Alice, 'PHOTOS.PRENDRE', { titre: 'Aujourd’hui' });
  assert.equal((await f.refus(compte.Alice, 'PHOTOS.APERCEVOIR', { jour: '2026-12-01' })).status, 400);

  const { lignes } = await f.lire(compte.Alice, 'PHOTOS.COMPARER', { a: a.photoId, b: b.photoId });
  const ligne = (bloc, cle) => { const l = lignes.find((x) => x.bloc === bloc && x.cle === cle); return [l.ecartCents, l.sens]; };
  assert.deepEqual(ligne('revenus', 'tout'), [50000, 'mieux']);
  assert.deepEqual(ligne('depenses', 'tout'), [-4000, 'mieux']);
  assert.deepEqual(ligne('poste', poste.Courses.id), [-4000, 'mieux']);
  assert.deepEqual(ligne('patrimoine', 'foyer'), [10000, 'mieux']);
  assert.deepEqual(ligne('membre', membre.Alice), [-4000, 'neutre']);
  assert.deepEqual(lignes.filter((l) => l.bloc === 'objectif').map((l) => [l.libelle, l.ecartCents, l.sens]), [['Vacances', 10000, 'mieux']]);
  assert.equal(lignes.some((l) => l.bloc === 'objectif_cycle'), false);
});
