// Les projets de Budget Famille, vus par le CHUB : sous-totaux des tâches, projets par statut, prochaine chose à faire de
// chacun, et ce qu'une décision a produit. Le jour des essais est le 3 novembre 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { key } from './helpers.mjs';
import { creerFoyer, servirSite } from './famille-support.mjs';

const groupe = ({ groupes }, axe, cle) => groupes.find((g) => g.axe === axe && g.cle === cle);
const compter = ({ nombre, ouvertes, faites, enRetard, avancement }) => [nombre, ouvertes, faites, enRetard, avancement];
const MONTANTS = ['coutCents', 'engageCents', 'regleCents'];

/** Un foyer et un voyage auquel tous participent, avec un lot. */
async function ouvrirVoyage(t) {
  const site = await servirSite(t);
  const foyer = await creerFoyer(site);
  const { compte, membre } = foyer;
  const participants = ['Alice', 'Bruno', 'Chloé', 'Dany'].map((nom) => membre[nom]);
  const { projetId: voyage } = await site.creer(compte.Alice, 'PROJETS.CREER', { titre: 'Voyage', gabarit: 'voyage', debut: '2026-11-01', fin: '2026-11-10', enveloppeCycle: 1000, participants });
  const { lotId: hotel } = await site.creer(compte.Alice, 'LOTS.CREER', { id: voyage, nom: 'Hôtel', montant: 600 });
  const tache = (qui, entree, projet = voyage) => site.creer(compte[qui], 'JALONS.CREER', { id: projet, ...entree });
  const lire = (qui, projet = voyage) => site.lire(compte[qui], 'PROJETS.LIRE', { id: projet });
  const statuer = async (projet, statut) => site.dire(compte.Alice, 'PROJETS.STATUER', { entree: { id: projet, statut }, contexte: { expectedRevision: (await lire('Alice', projet)).projet.revision } });
  /** Un vote avec ses propositions : [titre, coût, jour]. */
  const voter = async (titre, options, plus = {}) => {
    const { sujetId } = await site.creer(compte.Alice, 'SUJETS.CREER', { id: voyage, titre, mode: 'unique', dateLimite: '2026-11-20', ...plus });
    const optionIds = [];
    for (const [nom, cout, jour] of options) optionIds.push((await site.creer(compte.Alice, 'OPTIONS.PROPOSER', { id: sujetId, titre: nom, cout, jour })).optionId);
    return { sujetId, optionIds };
  };
  const choisir = (qui, sujetId, optionId) => site.creer(compte[qui], 'VOTES.EXPRIMER', { id: sujetId, choix: [{ optionId }] });
  const sujet = async (qui, sujetId) => (await lire(qui)).sujets.find((s) => s.id === sujetId);
  const actions = async (qui, projet = voyage) => (await lire(qui, projet)).projet.actions;
  return { ...site, ...foyer, voyage, hotel, participants, tache, lireProjet: lire, statuer, ouvrirVote: voter, choisir, sujet, actions };
}

test('famille · projets : sous-totaux des tâches par échéance, statut et personne, et projets par statut', async (t) => {
  const f = await ouvrirVoyage(t);
  const { compte, membre, voyage, hotel, tache } = f;
  await tache('Alice', { titre: 'Passeports', jour: '2026-11-01', responsableId: membre.Alice });
  await tache('Alice', { titre: 'Valises', jour: '2026-11-03', responsableId: membre.Chloé });
  await tache('Alice', { titre: 'Guide', jour: '2026-11-10', responsableId: membre.Bruno, lotId: hotel });
  await tache('Alice', { titre: 'Retour', jour: '2026-11-11', type: 'jalon' });
  await tache('Dany', { titre: 'Dire merci', responsableId: membre.Dany, statut: 'en_cours' });
  await tache('Alice', { titre: 'Vols', jour: '2026-10-20', statut: 'fait' });
  const { projetId: travaux } = await f.creer(compte.Bruno, 'PROJETS.CREER', { titre: 'Travaux', gabarit: 'travaux', participants: [membre.Alice, membre.Bruno] });
  await tache('Bruno', { titre: 'Peinture' }, travaux);
  const { projetId: velo } = await f.creer(compte.Alice, 'PROJETS.CREER', { titre: 'Vélo', gabarit: 'achat', participants: [membre.Chloé] });
  await tache('Alice', { titre: 'Essayer', statut: 'fait' }, velo);
  await f.statuer(velo, 'en_cours');
  await f.statuer(velo, 'termine');

  const fiche = await f.lireProjet('Alice');
  assert.deepEqual(fiche.jalons.map((j) => [j.titre, j.statut, j.echeance, j.joursRestants]), [
    ['Vols', 'fait', 'faite', -14], ['Passeports', 'a_faire', 'retard', -2], ['Valises', 'a_faire', 'aujourdhui', 0],
    ['Guide', 'a_faire', 'semaine', 7], ['Retour', 'a_faire', 'plus_tard', 8], ['Dire merci', 'en_cours', 'sans_date', null],
  ]);
  assert.deepEqual(compter(groupe(fiche, 'ensemble', 'tout')), [6, 5, 1, 1, 17]);
  assert.deepEqual(['faite', 'retard', 'aujourdhui', 'semaine', 'plus_tard', 'sans_date'].map((cle) => groupe(fiche, 'echeance', cle).nombre), [1, 1, 1, 1, 1, 1]);
  assert.deepEqual(['a_faire', 'en_cours', 'fait'].map((cle) => groupe(fiche, 'statut', cle).nombre), [4, 1, 1]);
  assert.deepEqual([membre.Alice, membre.Chloé, 'personne'].map((cle) => groupe(fiche, 'personne', cle).nombre), [1, 1, 2]);
  assert.deepEqual([hotel, 'aucun'].map((cle) => groupe(fiche, 'lot', cle).nombre), [1, 5]);
  assert.equal(groupe(fiche, 'projet', voyage), undefined, 'un projet ne se regroupe pas par projet');
  assert.deepEqual([fiche.projet.chiffres.joursTotal, fiche.projet.chiffres.joursEcoules], [10, 3]);
  assert.deepEqual([fiche.projet.suivi.nombre, fiche.projet.participantIds.length], [6, 4]);

  // Chacun compte ce qu'il peut ouvrir : Chloé ne participe pas aux travaux, et un projet terminé n'a plus de tâche à suivre.
  const [chezAlice, chezChloé] = [await f.lire(compte.Alice, 'JALONS.LISTER'), await f.lire(compte.Chloé, 'JALONS.LISTER')];
  assert.deepEqual([compter(groupe(chezAlice, 'ensemble', 'tout')), compter(groupe(chezChloé, 'ensemble', 'tout'))], [[7, 6, 1, 1, 14], [6, 5, 1, 1, 17]]);
  assert.deepEqual([groupe(chezAlice, 'projet', travaux).nombre, groupe(chezChloé, 'projet', travaux)], [1, undefined]);
  assert.equal(chezAlice.taches.length, groupe(chezAlice, 'ensemble', 'tout').nombre);
  assert.deepEqual(chezChloé.projets.map((p) => [p.titre, p.gabarit, p.statut]), [['Voyage', 'voyage', 'ideation']]);
  const [projetsAlice, projetsChloé] = [await f.lire(compte.Alice, 'PROJETS.LISTER'), await f.lire(compte.Chloé, 'PROJETS.LISTER')];
  assert.deepEqual([groupe(projetsAlice, 'projets', 'ideation').nombre, groupe(projetsAlice, 'projets', 'termine').nombre], [2, 1]);
  assert.deepEqual([groupe(projetsChloé, 'projets', 'ideation').nombre, groupe(projetsChloé, 'projets', 'termine').nombre], [1, 1]);

  await f.refus(compte.Alice, 'JALONS.CREER', { id: voyage, titre: 'Statut inconnu', statut: 'plus_tard' }, { requestKey: key('jalon') });
  await f.refus(compte.Chloé, 'JALONS.CREER', { id: travaux, titre: 'Pas invitée' }, { requestKey: key('jalon') });
});

test('famille · projets : ce qu’une décision a produit, le prix à réserver, et aucun montant sans budget complet', async (t) => {
  const f = await ouvrirVoyage(t);
  const { compte, membre, voyage, hotel } = f;
  const { sujetId, optionIds: [ryokan] } = await f.ouvrirVote('Quel hôtel ?', [['Ryokan', 450, '2026-11-08'], ['Gare', 300]], { lotId: hotel });
  for (const nom of ['Alice', 'Bruno', 'Chloé', 'Dany']) await f.choisir(nom, sujetId, ryokan);
  assert.equal((await f.sujet('Alice', sujetId)).resultat, null, 'un vote ouvert n’a encore rien produit');
  await f.creer(compte.Alice, 'SUJETS.CLORE', { id: sujetId }, { expectedRevision: (await f.sujet('Alice', sujetId)).revision });

  const fiche = await f.lireProjet('Alice');
  const [jalon] = fiche.jalons;
  assert.deepEqual(fiche.sujets[0].resultat, { optionIds: [ryokan], taches: [{ id: jalon.id, titre: 'Ryokan', statut: 'a_faire', jour: '2026-11-08' }], coutCents: 45000 });
  assert.deepEqual([jalon.coutCents, jalon.aReserver, jalon.lotChiffres.montantCents], [45000, true, 45000]);
  assert.deepEqual([groupe(fiche, 'jour', '2026-11-08').coutCents, groupe(fiche, 'ensemble', 'tout').aReserver], [45000, 1]);

  // Une réservation dans le lot : le jour porte la dépense engagée, et le prix n'est plus à réserver.
  await f.creer(compte.Alice, 'MOUVEMENTS.CREER', { libelle: 'Acompte', montant: 150, datePrevue: '2026-11-06', projetId: voyage, lotId: hotel, payeurId: membre.Alice });
  const apres = await f.lireProjet('Alice');
  assert.deepEqual([apres.jalons[0].aReserver, groupe(apres, 'jour', '2026-11-06').engageCents, groupe(apres, 'jour', '2026-11-06').nombre], [false, 15000, 0]);
  assert.deepEqual([apres.projet.chiffres.resteReserveCents, apres.projet.chiffres.disponibleCents], [30000, 55000], 'le lot réserve 450 €, dont 150 € engagés');

  // Chloé suit le projet sans budget complet : les mêmes nombres, aucun montant.
  const chezChloé = await f.lireProjet('Chloé');
  assert.equal(groupe(chezChloé, 'ensemble', 'tout').nombre, 1);
  assert.ok(chezChloé.groupes.every((g) => MONTANTS.every((champ) => g[champ] === undefined)));
  assert.deepEqual([chezChloé.jalons[0].coutCents, chezChloé.jalons[0].lotChiffres, chezChloé.sujets[0].resultat.coutCents], [null, null, null]);
});

test('famille · projets : la prochaine chose à faire de chacun, de la plus pressante à la moins pressante', async (t) => {
  const f = await ouvrirVoyage(t);
  const { compte, membre, voyage } = f;
  const noms = async (qui, projet) => (await f.actions(qui, projet)).map((a) => a.action);
  assert.deepEqual([await noms('Alice'), await noms('Chloé')], [['premiere_tache'], ['premiere_tache']]);
  const { projetId: fete } = await f.creer(compte.Alice, 'PROJETS.CREER', { titre: 'Fête', gabarit: 'evenement', participants: [membre.Dany] });
  assert.deepEqual([await noms('Bruno', fete), await noms('Dany', fete)], [['enveloppe', 'premiere_tache'], ['premiere_tache']], 'seul un parent donne une enveloppe');

  // Un observateur suit le projet et vote, mais n'y ajoute pas de tâche.
  const dany = (await f.lire(compte.Alice, 'MEMBRES.LIRE')).membres.find((m) => m.nom === 'Dany');
  await f.dire(compte.Alice, 'MEMBRES.MODIFIER', { entree: { id: dany.id, role: 'observateur' }, contexte: { expectedRevision: dany.revision } });
  assert.deepEqual(await noms('Dany', fete), []);

  await f.tache('Alice', { titre: 'Passeports', jour: '2026-11-01', responsableId: membre.Bruno });
  await f.tache('Alice', { titre: 'Valises', jour: '2026-11-09', responsableId: membre.Chloé });
  await f.tache('Alice', { titre: 'Billets', jour: '2026-11-12', responsableId: membre.Alice });
  await f.creer(compte.Alice, 'MOUVEMENTS.CREER', { libelle: 'Navette', montant: 40, datePrevue: '2026-11-09', projetId: voyage, payeurId: membre.Alice });
  await f.creer(compte.Bruno, 'DEPASSEMENTS.DEMANDER', { id: voyage, montant: 200, motif: 'Un jour de plus' });
  const { sujetId, optionIds: [oui] } = await f.ouvrirVote('Un guide ?', [['Oui', 60], ['Non', 0]]);
  assert.deepEqual(await noms('Alice'), ['voter', 'retard', 'arbitrer', 'payer', 'tache', 'avis']);
  assert.deepEqual(await noms('Chloé'), ['voter', 'tache', 'avis'], 'hors parents, chacun n’a que les siennes');
  const [vote, retard, arbitrer, payer, suivante] = await f.actions('Alice');
  assert.deepEqual([vote.cibleId, vote.libelle, vote.date], [sujetId, 'Un guide ?', '2026-11-20']);
  assert.deepEqual([retard.libelle, retard.nombre, arbitrer.montantCents, payer.montantCents], ['Passeports', 1, 20000, 4000]);
  assert.deepEqual([suivante.libelle, suivante.nombre], ['Billets', 2], 'la sienne d’abord, même plus tardive');

  // Tous ont voté : un parent peut décider. Un projet terminé n'attend plus rien.
  for (const nom of ['Alice', 'Bruno', 'Chloé', 'Dany']) await f.choisir(nom, sujetId, oui);
  assert.deepEqual((await noms('Alice')).slice(0, 3), ['retard', 'arbitrer', 'decider']);
  assert.ok(!(await noms('Chloé')).includes('decider'));
  await f.statuer(voyage, 'en_cours');
  await f.statuer(voyage, 'termine');
  assert.deepEqual(await noms('Alice'), []);
});

test('famille · projets : l’enveloppe si les demandes de dépassement sont accordées', async (t) => {
  const f = await ouvrirVoyage(t);
  const { compte, voyage } = f;
  await f.creer(compte.Bruno, 'DEPASSEMENTS.DEMANDER', { id: voyage, montant: 200, motif: 'Un jour de plus' });
  const { projet, depassements: [demande] } = await f.lireProjet('Alice');
  const de = (chiffres) => [chiffres.enveloppeCents, chiffres.enveloppeSiAccordCents, chiffres.disponibleCents, chiffres.disponibleSiAccordCents];
  assert.deepEqual(de(projet.chiffres), [100000, 120000, 40000, 60000]);
  assert.equal(demande.demandeurId, f.membre.Bruno);
  await f.creer(compte.Alice, 'DEPASSEMENTS.DECIDER', { id: demande.id, accorde: true }, { expectedRevision: demande.revision });
  assert.deepEqual(de((await f.lireProjet('Alice')).projet.chiffres), [120000, 120000, 60000, 60000]);
});
