// Jeu de réponses de Budget Famille pour les tests de ses écrans : un foyer de quatre comptes tient son budget, mène le
// « Voyage au Japon » et passe un vote, par les vraies demandes `CHUB.FAMILLE.*`. Les réponses sont ensuite relues par le
// même bus. Identifiants et horodatages sont normalisés : le fichier ne change que si un contrat change.
//
//   node api/scripts/web-fixtures-famille.mjs     → web/src/app/famille/testing/reponses.json
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { creerFoyer, servirSite } from '../test/famille-support.mjs';

const cible = process.env.WEB_FIXTURES_OUT || new URL('../../web/src/app/famille/testing/reponses.json', import.meta.url).pathname;
const JOUR = '2026-11-20';
process.env.SOCLE_TODAY = JOUR;
const fermetures = [];
const site = await servirSite({ after: (f) => fermetures.push(f) });
const { compte, membre, poste } = await creerFoyer(site);
const { Alice, Bruno, Chloé, Dany } = compte;

// Octobre est clos ; novembre a ses salaires, un loyer qui revient, des courses au-dessus du plafond et un retard.
await site.creer(Alice, 'PATRIMOINE.MOUVEMENTER', { origine: 'depart', montant: 5000, jour: '2026-10-01', libelle: 'Livret de la famille' });
for (const mois of ['2026-10', '2026-11']) {
  for (const [nom, montant] of [['Alice', 3000], ['Bruno', 2000]]) {
    await site.creer(Alice, 'MOUVEMENTS.CREER', { nature: 'recette', libelle: `Salaire de ${nom}`, montant, datePrevue: `${mois}-01`, posteId: poste.Salaires.id, beneficiaireId: membre[nom], statut: 'regle', datePaiement: `${mois}-01` });
  }
}
await site.dire(Alice, 'POSTES.MODIFIER', { entree: { id: poste.Courses.id, plafond: 300 }, contexte: { expectedRevision: poste.Courses.revision } });
const octobre = await site.lire(Alice, 'CLOTURE.LIRE', { cycle: '2026-10' });
await site.creer(Alice, 'CLOTURE.VALIDER', { cycle: '2026-10', note: 'Relu ensemble' }, { expectedResultCents: octobre.resultatCents });
await site.creer(Alice, 'SERIES.CREER', { libelle: 'Loyer', montant: 900, cadence: 'monthly', debut: '2026-11-05', posteId: poste.Logement.id, payeurId: membre.Alice });
await site.creer(Bruno, 'MOUVEMENTS.CREER', { libelle: 'Courses de la semaine', montant: 350, datePrevue: '2026-11-14', posteId: poste.Courses.id, payeurId: membre.Bruno, statut: 'regle', datePaiement: '2026-11-14' });
await site.creer(Bruno, 'MOUVEMENTS.CREER', { nature: 'versement', libelle: 'Virement au pot', montant: 100, datePrevue: '2026-11-15', payeurId: membre.Bruno, statut: 'regle', datePaiement: '2026-11-15' });
const { mouvementId: ecarteId } = await site.creer(Alice, 'MOUVEMENTS.CREER', { libelle: 'Abonnement au théâtre', montant: 60, datePrevue: '2026-11-25', posteId: poste.Courses.id });
const revisionDe = async (id) => (await site.lire(Alice, 'MOUVEMENTS.FICHE.LIRE', { id })).mouvement.revision;
await site.dire(Alice, 'MOUVEMENTS.ECARTER', { entree: { id: ecarteId, motif: 'À revoir' }, contexte: { expectedRevision: await revisionDe(ecarteId) } });

// Le voyage : enveloppe, lots, un acompte engagé, une décision ouverte et une décision prise.
const { projetId } = await site.creer(Alice, 'PROJETS.CREER', { titre: 'Voyage au Japon en famille', description: 'Tokyo, Kyoto et Osaka.', gabarit: 'voyage', debut: '2027-04-05', fin: '2027-04-19', enveloppeCycle: 2000, enveloppePatrimoine: 4000 });
const { lotId } = await site.creer(Alice, 'LOTS.CREER', { id: projetId, nom: 'Hébergement Kyoto', categorie: 'Hébergements', montant: 1200 });
await site.creer(Bruno, 'LOTS.CREER', { id: projetId, nom: 'Vols', categorie: 'Vols', montant: 3200 });
const { mouvementId } = await site.creer(Bruno, 'MOUVEMENTS.CREER', { libelle: 'Acompte des vols', montant: 800, datePrevue: '2026-11-25', projetId, payeurId: membre.Bruno, source: 'patrimoine' });
await site.creer(Alice, 'MOUVEMENTS.JOINDRE', { id: mouvementId, type: 'lien', libelle: 'Devis', contenu: 'https://exemple.test/devis' });
await site.creer(Dany, 'JALONS.CREER', { id: projetId, titre: 'Refaire les passeports', type: 'tache', jour: '2026-12-01', responsableId: membre.Dany });
await site.creer(Alice, 'JALONS.CREER', { id: projetId, titre: 'Temple d’or', type: 'activite', jour: '2027-04-09', heure: '10:00', dureeMinutes: 120 });
const { sujetId } = await site.creer(Bruno, 'SUJETS.CREER', { id: projetId, titre: 'Quel hôtel à Kyoto ?', mode: 'unique', lotId, dateLimite: '2026-11-24', quorum: 3 });
const proposer = async (qui, sujet, titre, cout, plus = {}) => (await site.creer(qui, 'OPTIONS.PROPOSER', { id: sujet, titre, cout, ...plus })).optionId;
const ryokan = await proposer(Alice, sujetId, 'Ryokan de Gion', 1450, { lien: 'https://exemple.test/ryokan', jour: '2027-04-08', heure: '15:00', dureeMinutes: 60, etiquettes: 'calme', avantages: 'Bain chaud', inconvenients: 'Un peu cher' });
const gare = await proposer(Bruno, sujetId, 'Hôtel de la gare', 980);
await site.creer(Chloé, 'AVIS.DONNER', { id: ryokan, position: 'coup_de_coeur', commentaire: 'On dormirait sur des futons !', reaction: '❤️' });
await site.creer(Bruno, 'AVIS.DONNER', { id: ryokan, position: 'veto_motive', commentaire: 'Trop cher' });
await site.creer(Bruno, 'VOTES.EXPRIMER', { id: sujetId, choix: [{ optionId: gare, valeur: 1 }] });
const { sujetId: activites } = await site.creer(Chloé, 'SUJETS.CREER', { id: projetId, titre: 'Quelles activités ?', mode: 'notes', dateLimite: '2026-11-29' });
for (const [titre, cout] of [['Parc des cerfs de Nara', 60], ['Musée du manga', 45]]) await proposer(Dany, activites, titre, cout);
const { sujetId: depart } = await site.creer(Alice, 'SUJETS.CREER', { id: projetId, titre: 'Partir en avril ?', mode: 'approbation' });
const oui = await proposer(Alice, depart, 'Oui, en avril', 0);
await proposer(Bruno, depart, 'Plutôt en juillet', 300);
await site.creer(Alice, 'VOTES.EXPRIMER', { id: depart, choix: [{ optionId: oui, valeur: 1 }] });
const lireProjet = () => site.lire(Alice, 'PROJETS.LIRE', { id: projetId });
await site.creer(Alice, 'SUJETS.CLORE', { id: depart, optionIds: [oui], conclusion: 'Avril, pour les cerisiers' }, { expectedRevision: (await lireProjet()).sujets.find((s) => s.id === depart).revision });
await site.creer(Bruno, 'DEPASSEMENTS.DEMANDER', { id: projetId, montant: 150, motif: 'Le ryokan plutôt que la gare' });
await site.creer(Alice, 'OBJECTIFS.CREER', { nom: 'Fonds de sécurité', cible: 8000, echeance: '2027-12-31' });
const [a, b] = [await site.creer(Alice, 'PHOTOS.PRENDRE', { titre: 'Début novembre', jour: '2026-11-02' }), await site.creer(Alice, 'PHOTOS.PRENDRE', { titre: 'Aujourd’hui', note: 'Avant le vote' })];

const { objectifs } = await site.lire(Alice, 'PATRIMOINE.LIRE');
const apercevoir = (code, entree) => site.dire(Alice, code, { entree });
const LECTURES = [
  ['FOYER.LIRE'], ['MEMBRES.LIRE'], ['COCKPIT.LIRE'], ['BUDGET.LIRE'], ['POSTES.EXPLIQUER', { id: poste.Courses.id }], ['MOUVEMENTS.LISTER', { groupe: 'poste' }], ['MOUVEMENTS.FICHE.LIRE', { id: mouvementId }],
  ['RECAPITULATIF.LIRE'], ['PHOTOS.LISTER'], ['PHOTOS.COMPARER', { a: a.photoId, b: b.photoId }], ['PROJETS.LISTER'], ['PROJETS.LIRE', { id: projetId }], ['JALONS.LISTER'], ['SUJETS.LISTER'], ['CLOTURE.LIRE'], ['BILANS.LIRE'], ['PATRIMOINE.LIRE'],
  ['CALENDRIER.LIRE', { debut: '2026-10-26', fin: '2026-12-06' }],
];
const reponses = {};
for (const [code, entree] of LECTURES) reponses[`CHUB.FAMILLE.${code}`] = await site.lire(Alice, code, entree);
reponses['CHUB.FAMILLE.MOUVEMENTS.APERCEVOIR'] = await apercevoir('MOUVEMENTS.APERCEVOIR', { libelle: 'Traiteur', montant: 90, datePrevue: '2026-11-28', posteId: poste.Courses.id, payeurId: membre.Bruno, projetId, lotId });
reponses['CHUB.FAMILLE.SUJETS.APERCEVOIR'] = await apercevoir('SUJETS.APERCEVOIR', { id: sujetId, optionIds: [ryokan] });
reponses['CHUB.FAMILLE.PATRIMOINE.SIMULER'] = await apercevoir('PATRIMOINE.SIMULER', { objectifId: objectifs[0].id, montant: 300 });
// Les mêmes lectures par un enfant qui n'a que la synthèse : le serveur lui rend des montants vides, et lui en refuse certaines.
reponses.enfant = {};
for (const [code, entree] of LECTURES) {
  const reponse = await site.client.demande(`CHUB.FAMILLE.${code}`, { userId: Dany, entree: entree ?? {} });
  if (reponse.status < 400) reponses.enfant[`CHUB.FAMILLE.${code}`] = reponse.donnees;
}
for (const fermer of fermetures) await fermer();

const ids = new Map();
const texte = JSON.stringify(reponses, null, 1)
  .replace(/\b([a-z]{2,4})_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, (id, prefixe) => {
    if (!ids.has(id)) ids.set(id, `${prefixe}_${String(ids.size + 1).padStart(3, '0')}`);
    return ids.get(id);
  })
  .replace(/("codeInvitation": )"[^"]+"/g, '$1"CODE-ESSAI"')
  .replace(/"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z"/g, `"${JOUR}T09:00:00.000Z"`);
await mkdir(dirname(cible), { recursive: true });
await writeFile(cible, `${texte}\n`);
console.log(`✓ Réponses de Budget Famille écrites : ${LECTURES.length} lectures, 3 aperçus, ${Object.keys(reponses.enfant).length} lectures d’enfant (${Math.round(texte.length / 1024)} ko).`);
process.exit(0);
