// Cas témoin permanent de Budget Famille : « Voyage au Japon en famille ». Quatre membres connectés, un budget partagé à
// 60/40, un projet de 6 000 €, trois hôtels et quatre activités en concurrence, un vote simultané, un arbitrage, un
// règlement et un récapitulatif téléchargé. Tout passe par le CHUB ; aucune autre route n'est appelée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as attendre } from 'node:timers/promises';
import { key, sqlEssai } from './helpers.mjs';
import { creerFoyer, servirSite } from './famille-support.mjs';

const codeDe = (reponse) => reponse.body?.error?.code;

test('cas témoin · Voyage au Japon en famille, de bout en bout par le CHUB', async (t) => {
  const site = await servirSite(t);
  const { lire, creer, dire, refus } = site;
  const { compte, membre, poste } = await creerFoyer(site);
  const { Alice, Bruno, Chloé, Dany, Étranger } = compte;

  // ---------- le budget du mois ----------
  await creer(Alice, 'SERIES.CREER', { libelle: 'Loyer', montant: 1000, cadence: 'monthly', debut: '2026-10-02', posteId: poste.Logement.id, payeurId: membre.Alice });
  await creer(Alice, 'MOUVEMENTS.CREER', { nature: 'recette', libelle: 'Salaire d’Alice', montant: 3000, datePrevue: '2026-11-01', posteId: poste.Salaires.id, beneficiaireId: membre.Alice, statut: 'regle', datePaiement: '2026-11-01' });
  await creer(Bruno, 'MOUVEMENTS.CREER', { nature: 'recette', libelle: 'Salaire de Bruno', montant: 2000, datePrevue: '2026-11-01', posteId: poste.Salaires.id, beneficiaireId: membre.Bruno, statut: 'regle', datePaiement: '2026-11-01' });
  await dire(Alice, 'POSTES.MODIFIER', { entree: { id: poste.Courses.id, plafond: 300 }, contexte: { expectedRevision: poste.Courses.revision } });
  await creer(Bruno, 'MOUVEMENTS.CREER', { libelle: 'Courses de la semaine', montant: 350, datePrevue: '2026-11-02', posteId: poste.Courses.id, payeurId: membre.Bruno, statut: 'regle', datePaiement: '2026-11-02' });
  const mouvements = (await lire(Alice, 'MOUVEMENTS.LISTER')).mouvements;
  const loyer = mouvements.find((m) => m.libelle === 'Loyer');
  await creer(Alice, 'MOUVEMENTS.REGLER', { id: loyer.id, datePaiement: '2026-11-02' });

  const budget = await lire(Alice, 'BUDGET.LIRE');
  const courses = budget.postes.find((p) => p.nom === 'Courses').chiffres;
  assert.deepEqual([courses.regleCents, courses.plafondCents, courses.depassementCents, courses.niveau], [35000, 30000, 5000, 'over']);
  assert.equal(budget.cycle.soldeRealiseCents, 365000);
  const comptes = (await lire(Alice, 'MEMBRES.LIRE')).comptes;
  const [a, b] = ['Alice', 'Bruno'].map((nom) => comptes.find((c) => c.nom === nom));
  // 1 350 € communs à 60/40 : Alice doit 810 € et a payé 1 000 € ; Bruno doit 540 € et a payé 350 €.
  assert.deepEqual([a.attenduCents, a.payeCents, a.ecartCents], [81000, 100000, 19000]);
  assert.deepEqual([b.attenduCents, b.payeCents, b.ecartCents], [54000, 35000, -19000]);
  assert.deepEqual((await lire(Alice, 'MEMBRES.LIRE')).equilibre.map(({ de, vers, montantCents }) => ({ de, vers, montantCents })), [{ de: 'Bruno', vers: 'Alice', montantCents: 19000 }]);

  // ---------- le projet : 6 000 €, budget du cycle et patrimoine ----------
  await creer(Alice, 'PATRIMOINE.MOUVEMENTER', { origine: 'depart', montant: 5000, jour: '2026-10-01', libelle: 'Livret de la famille' });
  const { projetId } = await creer(Alice, 'PROJETS.CREER', { titre: 'Voyage au Japon en famille', gabarit: 'voyage', debut: '2027-04-05', fin: '2027-04-19', enveloppeCycle: 2000, enveloppePatrimoine: 4000 });
  const { lotId } = await creer(Alice, 'LOTS.CREER', { id: projetId, nom: 'Hébergement Kyoto', categorie: 'Hébergements', montant: 1200 });
  await creer(Bruno, 'LOTS.CREER', { id: projetId, nom: 'Vols', categorie: 'Vols', montant: 3200 });
  const disponible = async (qui) => (await lire(qui, 'PROJETS.LIRE', { id: projetId })).projet.chiffres.disponibleCents;
  assert.deepEqual([await disponible(Alice), await disponible(Bruno), await disponible(Chloé)], [160000, 160000, null], 'un enfant sans budget complet ne reçoit pas le montant');

  // ---------- idées, avis et votes ----------
  const hotels = (await creer(Bruno, 'SUJETS.CREER', { id: projetId, titre: 'Quel hôtel à Kyoto ?', mode: 'unique', lotId, dateLimite: '2026-11-20', quorum: 3 })).sujetId;
  const activites = (await creer(Chloé, 'SUJETS.CREER', { id: projetId, titre: 'Quelles activités ?', mode: 'approbation', dateLimite: '2026-11-25' })).sujetId;
  const proposer = async (qui, sujet, titre, cout, plus = {}) => (await creer(qui, 'OPTIONS.PROPOSER', { id: sujet, titre, cout, ...plus })).optionId;
  const ryokan = await proposer(Alice, hotels, 'Ryokan de Gion', 1450, { lien: 'https://exemple.test/ryokan', jour: '2027-04-10', avantages: 'Bain chaud' });
  const gare = await proposer(Bruno, hotels, 'Hôtel de la gare', 980);
  const auberge = await proposer(Dany, hotels, 'Auberge familiale', 760);
  const idees = [await proposer(Chloé, activites, 'Parc des cerfs de Nara', 60), await proposer(Dany, activites, 'Musée du manga', 45), await proposer(Alice, activites, 'Cérémonie du thé', 120), await proposer(Bruno, activites, 'Randonnée au Fushimi Inari', 0)];
  await creer(Chloé, 'AVIS.DONNER', { id: ryokan, position: 'coup_de_coeur', commentaire: 'On dormirait sur des futons !' });
  await creer(Dany, 'AVIS.DONNER', { id: gare, position: 'reserve', commentaire: 'Trop bruyant' });
  assert.equal(codeDe(await refus(Dany, 'AVIS.DONNER', { id: auberge, position: 'veto_motive' }, { requestKey: key('avis') })), 'VALIDATION', 'un veto se motive');
  await creer(Bruno, 'AVIS.DONNER', { id: auberge, position: 'veto_motive', commentaire: 'Pas de chambre pour quatre' });

  const accueil = await lire(Dany, 'COCKPIT.LIRE');
  assert.deepEqual(accueil.attentes.filter((x) => x.type === 'vote').map((x) => x.sujet).sort(), ['Quel hôtel à Kyoto ?', 'Quelles activités ?']);

  // Les quatre membres votent au même instant ; chacun reçoit les votes des autres par le flux.
  const flux = await site.ecouter(Chloé);
  await Promise.all([[Alice, ryokan], [Bruno, gare], [Chloé, ryokan], [Dany, ryokan]].map(([qui, optionId]) => creer(qui, 'VOTES.EXPRIMER', { id: hotels, choix: [{ optionId }] })));
  await creer(Dany, 'VOTES.EXPRIMER', { id: activites, choix: [{ optionId: idees[0] }, { optionId: idees[1] }] });
  for (let i = 0; i < 200 && flux.filter((e) => e.nom === 'change').length < 5; i += 1) await attendre(10);
  assert.ok(flux.filter((e) => e.nom === 'change').length >= 5, 'chaque vote est annoncé aux autres membres');

  const lireSujet = async (qui, id) => (await lire(qui, 'PROJETS.LIRE', { id: projetId })).sujets.find((s) => s.id === id);
  const vote = await lireSujet(Dany, hotels);
  assert.deepEqual([vote.votants, vote.ontVote, vote.quorumAtteint, vote.gagnantId], [4, 4, true, ryokan]);
  assert.deepEqual(vote.options.map((o) => [o.titre, o.voix, o.rang]), [['Ryokan de Gion', 3, 1], ['Hôtel de la gare', 1, 2], ['Auberge familiale', 0, 3]]);
  assert.equal(vote.options[0].parPersonneCents, 36250);
  assert.equal(vote.options[0].depassementLotCents, null, 'un observateur ne lit pas ce que l’option coûte au lot');
  assert.equal((await lireSujet(Alice, hotels)).options[0].depassementLotCents, 25000);

  // ---------- l'arbitrage : l'hôtel gagnant devient un lot de 1 450 € et une étape datée ----------
  const refusEnfant = await refus(Chloé, 'SUJETS.CLORE', { id: hotels }, { requestKey: key('clore'), expectedRevision: vote.revision });
  assert.equal(codeDe(refusEnfant), 'FORBIDDEN');
  const apercu = await dire(Alice, 'SUJETS.APERCEVOIR', { entree: { id: hotels }, contexte: { expectedRevision: vote.revision } });
  assert.deepEqual([apercu.avant.lot.montantCents, apercu.apres.lot.montantCents, apercu.apres.projet.disponibleCents], [120000, 145000, 135000]);
  const decision = await creer(Alice, 'SUJETS.CLORE', { id: hotels, conclusion: 'Trois voix sur quatre' }, { expectedRevision: vote.revision });
  assert.deepEqual([decision.lotId, decision.optionIds], [lotId, [ryokan]]);
  assert.equal(codeDe(await refus(Dany, 'VOTES.EXPRIMER', { id: hotels, choix: [{ optionId: gare }] }, { requestKey: key('vote') })), 'FORBIDDEN_BY_RULE');

  let projet = await lire(Bruno, 'PROJETS.LIRE', { id: projetId });
  assert.deepEqual(projet.jalons.map((j) => [j.titre, j.jour, j.type]), [['Ryokan de Gion', '2027-04-10', 'activite']]);
  assert.deepEqual([projet.projet.chiffres.repartiCents, projet.projet.chiffres.disponibleCents], [465000, 135000]);

  // ---------- le règlement par un parent : compté une seule fois ----------
  const { mouvementId } = await creer(Bruno, 'MOUVEMENTS.CREER', { libelle: 'Ryokan de Gion', montant: 1450, datePrevue: '2026-11-03', projetId, lotId, payeurId: membre.Bruno, source: 'patrimoine' });
  const fiche = await dire(Bruno, 'MOUVEMENTS.APERCEVOIR', { entree: { mouvementId, datePaiement: '2026-11-03' } });
  assert.deepEqual([fiche.avant.lot.regleCents, fiche.apres.lot.regleCents, fiche.apres.patrimoine.stockCents], [0, 145000, 355000]);
  const revision = (await lire(Bruno, 'MOUVEMENTS.FICHE.LIRE', { id: mouvementId })).mouvement.revision;
  const cle = key('reglement');
  await creer(Bruno, 'MOUVEMENTS.REGLER', { id: mouvementId, datePaiement: '2026-11-03' }, { requestKey: cle, expectedRevision: revision });
  // La même demande, renvoyée après une coupure, ne paie pas deux fois.
  assert.equal((await creer(Bruno, 'MOUVEMENTS.REGLER', { id: mouvementId, datePaiement: '2026-11-03' }, { requestKey: cle, expectedRevision: revision })).replayed, true);
  projet = await lire(Bruno, 'PROJETS.LIRE', { id: projetId });
  const c = projet.projet.chiffres;
  assert.deepEqual([c.enveloppeCents, c.repartiCents, c.horsLotCents, c.regleCents, c.nonRegleCents, c.disponibleCents], [600000, 465000, 0, 145000, 455000, 135000]);
  assert.equal((await lire(Alice, 'BUDGET.LIRE')).cycle.soldeRealiseCents, 365000, 'payé par le patrimoine, l’hôtel ne pèse pas sur le cycle');

  // ---------- droits et isolement ----------
  const { foyer } = await lire(Dany, 'FOYER.LIRE');
  assert.equal(codeDe(await refus(Dany, 'CLES.CONFIGURER', { cle: 'parts_egales' }, { expectedRevision: foyer.revision })), 'FORBIDDEN');
  assert.equal(codeDe(await refus(Dany, 'CLOTURE.VALIDER', { cycle: '2026-10' }, { requestKey: key('cloture'), expectedResultCents: 0 })), 'FORBIDDEN');
  assert.equal((await lire(Étranger, 'FOYER.LIRE')).foyer, null);
  assert.equal(codeDe(await refus(Étranger, 'PROJETS.LIRE', { id: projetId })), 'FORBIDDEN');
  assert.equal(codeDe(await refus(Étranger, 'RECAPITULATIF.LIRE')), 'FORBIDDEN');

  // ---------- le récapitulatif à date, à l'écran puis téléchargé ----------
  const recap = await lire(Alice, 'RECAPITULATIF.LIRE');
  assert.deepEqual([recap.synthese.revenusRecusCents, recap.synthese.depensesRegleesCents, recap.synthese.soldeRealiseCents, recap.synthese.joursEcoules, recap.synthese.joursRestants], [500000, 135000, 365000, 3, 27]);
  assert.deepEqual(recap.projets.map((p) => [p.titre, p.regleCents, p.sujetsOuverts]), [['Voyage au Japon en famille', 145000, 1]]);
  const hier = await lire(Alice, 'RECAPITULATIF.LIRE', { jour: '2026-11-01' });
  assert.deepEqual([hier.fige, hier.synthese.depensesRegleesCents, hier.synthese.depensesEngageesCents], [true, 0, 135000], 'au 1er novembre, rien n’était encore payé');
  for (const [format, type, extrait] of [['HTML', 'text/html', 'Voyage au Japon en famille'], ['MARKDOWN', 'text/markdown', '## Par membre'], ['CSV', 'text/csv', '"Ryokan de Gion"']]) {
    const fichier = await site.telecharger(Alice, `RECAPITULATIF.EXPORTER_${format}`);
    assert.equal(fichier.status, 200, format);
    assert.ok(fichier.headers.get('content-type').startsWith(type));
    assert.match(fichier.headers.get('content-disposition'), /recapitulatif-famille-2026-11-03/);
    assert.ok((await fichier.text()).includes(extrait), `${format} contient « ${extrait} »`);
  }
  assert.equal((await site.telecharger(Dany, 'RECAPITULATIF.EXPORTER_CSV')).status, 403);

  // Chacun des lots de Budget Famille et du budget partagé a des lignes ici, et la lecture rend celles que la base a calculées.
  await creer(Alice, 'OBJECTIFS.CREER', { nom: 'Fonds de secours', cible: 8000, echeance: '2027-11-01' });
  const { screenData } = await import('../../m_moteur/api/m_readings/m_screen_data.mjs');
  await site.socle.store.within(Alice, () => {
    const etat = site.socle.stateOf({ userId: Alice });
    const noms = [...site.socle.lectures.keys()].filter((n) => /^(famille|partage)/.test(n));
    assert.equal(noms.length, 33);
    for (const nom of noms) {
      const enBase = screenData(etat)?.[nom];
      assert.ok(enBase?.size > 0, `aucune ligne pour ${nom}`);
      assert.equal(site.socle.lecture(etat, nom).toutes(), enBase, nom);
    }
  }, { screens: true });

  // Tout le foyer est rangé dans une seule partition, celle d'Alice.
  const partitions = await sqlEssai(site.pgUrl, 'SELECT DISTINCT user_id FROM "FB_votes" UNION SELECT DISTINCT user_id FROM "MQ_operations" WHERE shared');
  assert.deepEqual(partitions.rows ?? partitions, [{ user_id: Alice }]);
});
