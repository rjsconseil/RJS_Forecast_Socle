// Règles de Budget Famille, vérifiées par le CHUB : clés de répartition, cycles clos, enveloppes, modes de vote, vie
// privée et patrimoine. Le parcours complet est dans famille-japon.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { key } from './helpers.mjs';
import { creerFoyer, servirSite } from './famille-support.mjs';

const codeDe = (reponse) => reponse.body?.error?.code;
const refuse = async (promesse, code, message) => assert.equal(codeDe(await promesse), code, message);
const cles = (nom, plus = {}) => ({ requestKey: key(nom), ...plus });

test('famille · clés : prorata, montant fixe, règle d’un poste, et parts figées à la clôture', async (t) => {
  const site = await servirSite(t);
  const { lire, creer, dire, refus } = site;
  const { compte: { Alice, Chloé }, membre, poste } = await creerFoyer(site, { cle: 'parts_egales' });
  const attendus = async (cycle) => Object.fromEntries((await lire(Alice, 'MEMBRES.LIRE', cycle ? { cycle } : {})).comptes.map((c) => [c.nom, c.attenduCents]));
  const regler = async (entree) => dire(Alice, 'CLES.CONFIGURER', { entree, contexte: { expectedRevision: entree.posteId ? (await lire(Alice, 'BUDGET.LIRE')).postes.find((p) => p.id === entree.posteId).revision : (await lire(Alice, 'FOYER.LIRE')).foyer.revision } });

  await creer(Alice, 'MOUVEMENTS.CREER', { libelle: 'Loyer', montant: 1000.01, datePrevue: '2026-10-05', posteId: poste.Logement.id, statut: 'regle', datePaiement: '2026-10-05' });
  const parts = await attendus('2026-10');
  assert.equal(parts.Alice + parts.Bruno, 100001, 'la somme des parts est exactement le montant');
  assert.equal(parts.Chloé, 0, 'un enfant ne contribue pas par défaut');
  await regler({ cle: 'prorata' });
  assert.deepEqual([(await attendus('2026-10')).Alice, (await attendus('2026-10')).Bruno], [60001, 40000]);
  await regler({ posteId: poste.Logement.id, cle: 'pourcentages', parts: [{ membreId: membre.Alice, part: 25 }, { membreId: membre.Bruno, part: 75 }] });
  assert.equal((await attendus('2026-10')).Alice, 25000);
  await refuse(refus(Alice, 'CLES.CONFIGURER', { cle: 'pourcentages', parts: [{ membreId: membre.Alice, part: 50 }] }, { expectedRevision: (await lire(Alice, 'FOYER.LIRE')).foyer.revision }), 'VALIDATION');

  // Clôture : le cycle d'octobre se ferme sur ce résultat, qui rejoint l'épargne du foyer.
  const { cycle, pret } = await lire(Alice, 'CLOTURE.LIRE');
  assert.deepEqual([cycle.cle, pret, cycle.soldeRealiseCents], ['2026-10', true, -100001]);
  await refuse(refus(Alice, 'CLOTURE.VALIDER', { cycle: '2026-10' }, cles('clot', { expectedResultCents: 5 })), 'CLOSING_PREVIEW_STALE');
  await refuse(refus(Chloé, 'CLOTURE.VALIDER', { cycle: '2026-10' }, cles('clot', { expectedResultCents: -100001 })), 'FORBIDDEN');
  await creer(Alice, 'CLOTURE.VALIDER', { cycle: '2026-10', note: 'Relu ensemble' }, { expectedResultCents: -100001 });
  assert.equal((await lire(Alice, 'PATRIMOINE.LIRE')).courant.stockCents, -100001);
  await refuse(refus(Alice, 'MOUVEMENTS.CREER', { libelle: 'Oubli', montant: 5, datePrevue: '2026-10-08' }, cles('tard')), 'PERIOD_CLOSED');
  await regler({ posteId: poste.Logement.id, cle: null });
  assert.equal((await attendus('2026-10')).Alice, 25000, 'changer la clé ne réécrit pas un cycle clos');
  const bilan = (await lire(Alice, 'BILANS.LIRE')).cycles.find((c) => c.cle === '2026-10');
  assert.deepEqual([bilan.clos, bilan.depensesCents, bilan.soldeCents], [true, 100001, -100001]);

  // Au montant fixe, chacun doit sa contribution du mois, quelles que soient les dépenses.
  const alice = (await lire(Alice, 'MEMBRES.LIRE')).membres.find((m) => m.nom === 'Alice');
  await dire(Alice, 'MEMBRES.MODIFIER', { entree: { id: alice.id, contributionFixe: 700 }, contexte: { expectedRevision: alice.revision } });
  await regler({ cle: 'montant_fixe' });
  await creer(Alice, 'MOUVEMENTS.CREER', { nature: 'versement', libelle: 'Virement au pot', montant: 500, datePrevue: '2026-11-02', payeurId: alice.id, statut: 'regle', datePaiement: '2026-11-02' });
  const compte = (await lire(Alice, 'MEMBRES.LIRE')).comptes.find((c) => c.nom === 'Alice');
  assert.deepEqual([compte.attenduCents, compte.verseCents, compte.ecartCents], [70000, 50000, -20000]);
});

test('famille · échéance régulière : reporter, écarter, rétablir, régler sans doubler, clôture incomplète', async (t) => {
  const site = await servirSite(t);
  const { lire, creer, dire, refus } = site;
  const { compte: { Alice }, poste } = await creerFoyer(site);
  const { serieId } = await creer(Alice, 'SERIES.CREER', { libelle: 'Assurance', montant: 90, cadence: 'quarterly', debut: '2026-10-15', posteId: poste.Assurances.id });
  const id = `${serieId}@2026-10-15`;
  await refuse(refus(Alice, 'CLOTURE.VALIDER', { cycle: '2026-10' }, cles('clot', { expectedResultCents: 0 })), 'CLOSING_INCOMPLETE');
  await refuse(refus(Alice, 'MOUVEMENTS.REGLER', { id: `${serieId}@2026-11-15` }, cles('reg')), 'NOT_FOUND');
  const ecart = await dire(Alice, 'MOUVEMENTS.ECARTER', { entree: { id, motif: 'Offert ce trimestre' } });
  assert.deepEqual((await lire(Alice, 'MOUVEMENTS.LISTER', { cycle: '2026-10' })).ecartes.map((m) => m.motif), ['Offert ce trimestre']);
  const retabli = await dire(Alice, 'MOUVEMENTS.RETABLIR', { entree: { id: ecart.mouvementId }, contexte: { expectedRevision: ecart.revision } });
  // Reporté en novembre, il quitte le cycle d'octobre.
  const reporte = await dire(Alice, 'MOUVEMENTS.MODIFIER', { entree: { id: ecart.mouvementId, datePrevue: '2026-11-02' }, contexte: { expectedRevision: retabli.revision } });
  assert.equal((await lire(Alice, 'MOUVEMENTS.LISTER', { cycle: '2026-10' })).mouvements.length, 0);
  await refuse(refus(Alice, 'MOUVEMENTS.REGLER', { id: ecart.mouvementId, datePaiement: '2026-12-01' }, cles('reg', { expectedRevision: reporte.revision })), 'FUTURE_REALIZATION');
  await refuse(refus(Alice, 'MOUVEMENTS.REGLER', { id: ecart.mouvementId }, cles('reg', { expectedRevision: 1 })), 'STALE_VERSION');
  const regle = await creer(Alice, 'MOUVEMENTS.REGLER', { id, montantRegle: 85, datePaiement: '2026-11-02', dateImputation: '2026-10-31' }, { expectedRevision: reporte.revision });
  assert.equal(regle.mouvementId, ecart.mouvementId, 'l’occurrence et son mouvement ne font qu’un');
  await refuse(refus(Alice, 'MOUVEMENTS.REGLER', { id }, cles('reg', { expectedRevision: regle.revision })), 'ALREADY_SETTLED');
  assert.equal((await lire(Alice, 'BUDGET.LIRE', { cycle: '2026-10' })).cycle.depensesRegleesCents, 8500, 'imputé à octobre, payé en novembre');
  const annule = await dire(Alice, 'MOUVEMENTS.ANNULER_REGLEMENT', { entree: { id: regle.mouvementId }, contexte: { expectedRevision: regle.revision } });
  assert.ok(annule.revision > regle.revision);
});

test('famille · projet : jamais au-delà de l’enveloppe sans accord, et l’abandon libère le reste', async (t) => {
  const site = await servirSite(t);
  const { lire, creer, dire, refus } = site;
  const { compte: { Alice, Bruno, Chloé }, membre } = await creerFoyer(site);
  const { projetId } = await creer(Alice, 'PROJETS.CREER', { titre: 'Refaire la chambre', gabarit: 'travaux', enveloppeCycle: 1000, participants: [membre.Alice, membre.Bruno, membre.Chloé] });
  const chiffres = async () => (await lire(Alice, 'PROJETS.LIRE', { id: projetId })).projet.chiffres;
  const { lotId } = await creer(Alice, 'LOTS.CREER', { id: projetId, nom: 'Peinture', montant: 600 });
  await refuse(refus(Alice, 'LOTS.CREER', { id: projetId, nom: 'Sol', montant: 500 }, cles('lot')), 'OVERRUN_AUTHORIZATION_REQUIRED');
  await refuse(refus(Alice, 'MOUVEMENTS.CREER', { libelle: 'Parquet', montant: 450, datePrevue: '2026-11-10', projetId }, cles('mvt')), 'OVERRUN_AUTHORIZATION_REQUIRED');
  await refuse(refus(Alice, 'MOUVEMENTS.CREER', { libelle: 'Pots', montant: 50, datePrevue: '2026-11-03', projetId, lotId, source: 'cagnotte', statut: 'regle' }, cles('mvt')), 'FORBIDDEN_BY_RULE');
  const { depassementId } = await creer(Chloé, 'DEPASSEMENTS.DEMANDER', { id: projetId, montant: 200, motif: 'Un vrai parquet' });
  const [demande] = (await lire(Alice, 'PROJETS.LIRE', { id: projetId })).depassements;
  await refuse(refus(Chloé, 'DEPASSEMENTS.DECIDER', { id: depassementId, accorde: true }, cles('dec', { expectedRevision: demande.revision })), 'FORBIDDEN');
  await creer(Bruno, 'DEPASSEMENTS.DECIDER', { id: depassementId, accorde: true }, { expectedRevision: demande.revision });
  await creer(Alice, 'MOUVEMENTS.CREER', { libelle: 'Parquet', montant: 450, datePrevue: '2026-11-10', projetId });
  await creer(Alice, 'MOUVEMENTS.CREER', { libelle: 'Peinture', montant: 650, datePrevue: '2026-11-03', projetId, lotId, statut: 'regle' });
  // Le lot dépasse de 50 € : l'excédent se prend sur le disponible, une seule fois.
  assert.deepEqual([(await chiffres()).repartiCents, (await chiffres()).disponibleCents, (await chiffres()).depassementCents], [65000, 10000, 0]);
  const { projet } = await lire(Alice, 'PROJETS.LIRE', { id: projetId });
  const lance = await dire(Alice, 'PROJETS.STATUER', { entree: { id: projetId, statut: 'preparation' }, contexte: { expectedRevision: projet.revision } });
  await dire(Alice, 'PROJETS.STATUER', { entree: { id: projetId, statut: 'abandonne' }, contexte: { expectedRevision: lance.revision } });
  assert.deepEqual([(await chiffres()).enveloppeCents, (await chiffres()).regleCents, (await chiffres()).engageCents, (await chiffres()).disponibleCents], [65000, 65000, 0, 0]);
  await refuse(refus(Alice, 'MOUVEMENTS.CREER', { libelle: 'Rideaux', montant: 10, datePrevue: '2026-11-10', projetId }, cles('mvt')), 'FORBIDDEN_BY_RULE');
});

test('famille · votes : notes, classement, secret, consultatif, quorum et option la mieux notée', async (t) => {
  const site = await servirSite(t);
  const { lire, creer, dire, refus } = site;
  const { compte: { Alice, Bruno, Chloé, Dany } } = await creerFoyer(site);
  const { projetId } = await creer(Alice, 'PROJETS.CREER', { titre: 'Fête des grands-parents', gabarit: 'evenement', enveloppeCycle: 800 });
  const sujet = async (qui, id) => (await lire(qui, 'PROJETS.LIRE', { id: projetId })).sujets.find((s) => s.id === id);
  const ouvrir = async (entree, options) => {
    const { sujetId } = await creer(Alice, 'SUJETS.CREER', { id: projetId, ...entree });
    const ids = [];
    for (const [titre, cout] of options) ids.push((await creer(Alice, 'OPTIONS.PROPOSER', { id: sujetId, titre, cout })).optionId);
    return [sujetId, ...ids];
  };
  const voter = (qui, id, choix) => creer(qui, 'VOTES.EXPRIMER', { id, choix: choix.map(([optionId, valeur]) => ({ optionId, valeur })) });

  const [notes, salle, jardin] = await ouvrir({ titre: 'Où ?', mode: 'notes', secret: true }, [['Salle', 500], ['Jardin', 0]]);
  await voter(Alice, notes, [[salle, 3], [jardin, 5]]);
  await voter(Chloé, notes, [[salle, 5], [jardin, 4]]);
  await refuse(refus(Dany, 'VOTES.EXPRIMER', { id: notes, choix: [{ optionId: salle, valeur: 6 }] }, cles('vote')), 'VALIDATION');
  const cache = await sujet(Alice, notes);
  assert.deepEqual([cache.cache, cache.gagnantId, cache.options[0].voix, cache.options[0].votes.length, cache.ontVote, cache.monBulletin.length], [true, null, null, 0, 2, 2], 'secret tant que le vote est ouvert');
  await refuse(refus(Alice, 'SUJETS.MODIFIER', { id: notes, secret: false }, { expectedRevision: cache.revision }), 'FORBIDDEN_BY_RULE');
  await creer(Bruno, 'SUJETS.CLORE', { id: notes }, { expectedRevision: cache.revision });
  const clos = await sujet(Alice, notes);
  assert.deepEqual(clos.options.map((o) => [o.titre, o.scoreCentiemes, o.statut]), [['Jardin', 450, 'retenue'], ['Salle', 400, 'ecartee']]);

  const [rangs, a, b, c] = await ouvrir({ titre: 'Quel gâteau ?', mode: 'classement', quorum: 4 }, [['Fraisier', 40], ['Opéra', 50], ['Tarte', 30]]);
  await voter(Alice, rangs, [[a, 1], [b, 2], [c, 3]]);
  await voter(Bruno, rangs, [[b, 1], [a, 2], [c, 3]]);
  await voter(Dany, rangs, [[a, 1], [c, 2]]);
  await refuse(refus(Dany, 'VOTES.EXPRIMER', { id: rangs, choix: [{ optionId: a, valeur: 1 }, { optionId: b, valeur: 1 }] }, cles('vote')), 'VALIDATION');
  const classement = await sujet(Dany, rangs);
  assert.deepEqual(classement.options.map((o) => [o.titre, o.scoreCentiemes]), [['Fraisier', 800], ['Opéra', 500], ['Tarte', 400]]);
  assert.deepEqual(classement.sansVote.map((m) => m.nom), ['Chloé']);
  await refuse(refus(Alice, 'SUJETS.CLORE', { id: rangs }, cles('clore', { expectedRevision: classement.revision })), 'FORBIDDEN_BY_RULE', 'le quorum n’est pas atteint');
  const { revision } = await dire(Alice, 'SUJETS.RELANCER', { entree: { id: rangs }, contexte: { expectedRevision: classement.revision } });
  assert.equal((await lire(Chloé, 'COCKPIT.LIRE')).attentes[0].relance, true);

  // Vote consultatif : les enfants donnent leur avis, les parents décident ; au-delà de l'enveloppe, il faut un accord.
  const [cadeau, cher, sobre] = await ouvrir({ titre: 'Quel cadeau ?', mode: 'unique', consultatif: true }, [['Un week-end', 900], ['Un album photo', 60]]);
  await voter(Chloé, cadeau, [[sobre, 1]]);
  await voter(Dany, cadeau, [[sobre, 1]]);
  await voter(Alice, cadeau, [[cher, 1]]);
  const consulte = await sujet(Alice, cadeau);
  assert.equal(consulte.gagnantId, cher);
  assert.equal(consulte.options.find((o) => o.id === sobre).scoreConsulteCentiemes, 200);
  assert.equal(consulte.options.find((o) => o.id === cher).resteApresCents, -10000);
  await refuse(refus(Alice, 'SUJETS.CLORE', { id: cadeau }, cles('clore', { expectedRevision: consulte.revision })), 'OVERRUN_AUTHORIZATION_REQUIRED');
  const decision = await creer(Alice, 'SUJETS.CLORE', { id: cadeau, depassement: 100 }, { expectedRevision: consulte.revision });
  const { projet, lots } = await lire(Alice, 'PROJETS.LIRE', { id: projetId });
  assert.deepEqual([projet.chiffres.accordeCents, projet.chiffres.disponibleCents, lots.find((l) => l.id === decision.lotId).chiffres.montantCents], [10000, 0, 90000]);
  assert.ok(revision > classement.revision);
});

test('famille · vie privée, membres et patrimoine', async (t) => {
  const site = await servirSite(t);
  const { lire, creer, dire, refus } = site;
  const { compte: { Alice, Bruno, Chloé, Dany, Étranger }, membre } = await creerFoyer(site);
  await creer(Chloé, 'MOUVEMENTS.CREER', { libelle: 'Cadeau surprise', montant: 12, datePrevue: '2026-11-03', prive: true, statut: 'regle' });
  await refuse(refus(Chloé, 'MOUVEMENTS.CREER', { libelle: 'Vélo', montant: 200, datePrevue: '2026-11-03' }, cles('mvt')), 'FORBIDDEN');
  assert.equal((await lire(Alice, 'MOUVEMENTS.LISTER')).mouvements.length, 0, 'un parent ne voit pas la dépense privée');
  assert.equal((await lire(Alice, 'CALENDRIER.LIRE', { debut: '2026-11-01', fin: '2026-11-29' })).evenements.length, 0);
  assert.deepEqual((await lire(Chloé, 'COCKPIT.LIRE')).comptes.map((c) => [c.nom, c.pocheCents, c.pocheResteCents]), [['Chloé', 4000, 2800]]);
  assert.equal((await lire(Chloé, 'MEMBRES.LIRE')).membres.find((m) => m.nom === 'Alice').revenuMensuelCents, null);

  const { membres } = await lire(Alice, 'MEMBRES.LIRE');
  const alice = membres.find((m) => m.nom === 'Alice');
  await refuse(refus(Alice, 'MEMBRES.MODIFIER', { id: alice.id, statut: 'retire' }, { expectedRevision: alice.revision }), 'FORBIDDEN_BY_RULE');
  await refuse(refus(Étranger, 'MEMBRES.REJOINDRE', { code: 'FAUX-CODE' }), 'NOT_FOUND');
  await refuse(refus(Étranger, 'COCKPIT.LIRE'), 'FORBIDDEN');
  const dany = membres.find((m) => m.nom === 'Dany');
  await dire(Bruno, 'MEMBRES.MODIFIER', { entree: { id: dany.id, statut: 'retire' }, contexte: { expectedRevision: dany.revision } });
  assert.equal((await lire(Dany, 'FOYER.LIRE')).foyer, null, 'un membre retiré ne voit plus le foyer');

  await creer(Alice, 'PATRIMOINE.MOUVEMENTER', { origine: 'depart', montant: 2000 });
  const { objectifId } = await creer(Alice, 'OBJECTIFS.CREER', { nom: 'Permis de Chloé', cible: 1800, echeance: '2027-05-03' });
  await creer(Alice, 'PATRIMOINE.MOUVEMENTER', { montant: 600, objectifId, depuisLeStock: true });
  const p = await lire(Alice, 'PATRIMOINE.LIRE');
  assert.deepEqual([p.courant.stockCents, p.courant.affecteCents, p.courant.libreCents], [200000, 60000, 140000]);
  assert.deepEqual([p.objectifs[0].chiffres.placeCents, p.objectifs[0].chiffres.moisRestants, p.objectifs[0].chiffres.effortMensuelCents], [60000, 6, 20000]);
  await refuse(refus(Alice, 'PATRIMOINE.MOUVEMENTER', { origine: 'retrait', montant: 5000 }, cles('pat')), 'FORBIDDEN_BY_RULE');
  const { projetId } = await creer(Alice, 'PROJETS.CREER', { titre: 'Japon', gabarit: 'voyage', enveloppePatrimoine: 500, participants: [membre.Alice, membre.Bruno] });
  const simulation = await dire(Alice, 'PATRIMOINE.SIMULER', { entree: { projetId, montant: 1500 } });
  assert.deepEqual([simulation.possible, simulation.apres.patrimoine.libreCents, simulation.apres.projet.enveloppeCents], [false, -60000, 200000]);
  assert.equal((await lire(Alice, 'PATRIMOINE.LIRE')).courant.libreCents, 90000, 'une simulation n’écrit rien');

  const premiere = await creer(Alice, 'PHOTOS.PRENDRE', { titre: 'Avant les fêtes', jour: '2026-10-31' });
  const seconde = await creer(Alice, 'PHOTOS.PRENDRE', { titre: 'Aujourd’hui' });
  const { lignes } = await lire(Alice, 'PHOTOS.COMPARER', { a: premiere.photoId, b: seconde.photoId });
  const epargne = lignes.find((l) => l.bloc === 'patrimoine');
  assert.deepEqual([epargne.avantCents, epargne.apresCents, epargne.tendance], [0, 200000, 'hausse']);
});

test('famille · plafonds du cycle, synthèse des projets, tâches et votes réunis', async (t) => {
  const site = await servirSite(t);
  const { lire, creer, dire } = site;
  const { compte: { Alice, Chloé }, membre, poste } = await creerFoyer(site);
  const plafonner = async (nom, plafond) => {
    const { id, revision } = (await lire(Alice, 'BUDGET.LIRE')).postes.find((p) => p.nom === nom);
    await dire(Alice, 'POSTES.MODIFIER', { entree: { id, plafond }, contexte: { expectedRevision: revision } });
  };
  await plafonner('Courses', 400);
  await plafonner('Logement', 100);
  for (const [nom, montant] of [['Courses', 100], ['Logement', 130]]) {
    await creer(Alice, 'MOUVEMENTS.CREER', { libelle: nom, montant, datePrevue: '2026-10-05', posteId: poste[nom].id, statut: 'regle', datePaiement: '2026-10-05' });
  }
  const { plafonds, postes } = await lire(Alice, 'BUDGET.LIRE', { cycle: '2026-10' });
  assert.deepEqual([plafonds.plafonnes, plafonds.depasses, plafonds.plafondCents, plafonds.consommeCents, plafonds.resteCents, plafonds.depassementCents, plafonds.partConsommee], [2, 1, 50000, 23000, 27000, 3000, 46]);
  const suivi = Object.fromEntries(postes.map((p) => [p.nom, p.suivi]));
  assert.deepEqual([suivi.Courses.partConsommee, suivi.Courses.niveau, suivi.Logement.partConsommee, suivi.Logement.niveau], [25, 'low', 130, 'over']);
  assert.equal(postes.find((p) => p.plafondCents === null).suivi, null, 'un poste sans plafond n’a pas de suivi');
  const vuParChloe = await lire(Chloé, 'BUDGET.LIRE', { cycle: '2026-10' });
  assert.deepEqual([vuParChloe.plafonds, vuParChloe.postes.every((p) => p.suivi === null)], [null, true], 'un enfant ne voit aucun montant');

  // Deux projets, dont un seul avec Chloé : la synthèse compte les deux, Chloé ne voit que le sien.
  const projet = async (titre, enveloppeCycle, participants) => (await creer(Alice, 'PROJETS.CREER', { titre, debut: '2027-04-05', fin: '2027-04-19', enveloppeCycle, participants })).projetId;
  const japon = await projet('Voyage', 1000, [membre.Alice, membre.Chloé]);
  const travaux = await projet('Travaux', 600, [membre.Alice]);
  await creer(Alice, 'MOUVEMENTS.CREER', { libelle: 'Acompte', montant: 400, datePrevue: '2026-10-09', projetId: japon, statut: 'regle', datePaiement: '2026-10-09' });
  const faite = (await creer(Alice, 'JALONS.CREER', { id: japon, titre: 'Passeports', type: 'tache', jour: '2027-01-15' })).jalonId;
  await creer(Alice, 'JALONS.CREER', { id: travaux, titre: 'Peinture', type: 'tache', jour: '2027-01-10' });
  await dire(Alice, 'JALONS.MODIFIER', { entree: { id: faite, statut: 'fait' }, contexte: { expectedRevision: (await lire(Alice, 'PROJETS.LIRE', { id: japon })).jalons[0].revision } });
  await creer(Alice, 'SUJETS.CREER', { id: travaux, titre: 'Quelle couleur ?', mode: 'unique', dateLimite: '2027-01-05' });
  const { synthese, projets } = await lire(Alice, 'PROJETS.LISTER');
  assert.deepEqual([synthese.projets, synthese.enveloppeCents, synthese.regleCents, synthese.disponibleCents, synthese.etapesTotal, synthese.etapesFaites, synthese.avancement, synthese.partConsommee], [2, 160000, 40000, 120000, 2, 1, 50, 25]);
  assert.deepEqual([projets.find((p) => p.id === japon).chiffres.partConsommee, projets.find((p) => p.id === japon).chiffres.niveau], [40, 'low']);
  assert.deepEqual((await lire(Alice, 'JALONS.LISTER')).taches.map((j) => j.titre), ['Peinture', 'Passeports'], 'les plus proches d’abord');
  assert.equal((await lire(Alice, 'SUJETS.LISTER')).sujets.length, 1);
  assert.deepEqual((await lire(Chloé, 'JALONS.LISTER')).taches.map((j) => j.titre), ['Passeports']);
  assert.deepEqual([(await lire(Chloé, 'SUJETS.LISTER')).sujets, (await lire(Chloé, 'PROJETS.LISTER')).synthese], [[], null], 'un projet sans Chloé ne lui montre rien');
});
