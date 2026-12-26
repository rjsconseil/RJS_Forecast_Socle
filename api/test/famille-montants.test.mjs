// Ce que le serveur dit de l'argent à qui ne voit pas le budget complet. On lit toutes les demandes de Budget Famille avec un enfant
// et un observateur, puis on relève chaque montant reçu, où qu'il soit dans la réponse : seuls passent ceux de la liste ci-dessous.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { key } from './helpers.mjs';
import { creerFoyer, servirSite } from './famille-support.mjs';

/** Les montants d'une réponse, avec leur chemin : `projets[].chiffres.enveloppeCents`. Un champ rendu vide n'en est pas un. */
function montantsDe(valeur, chemin = '') {
  if (Array.isArray(valeur)) return valeur.flatMap((v) => montantsDe(v, `${chemin}[]`));
  if (!valeur || typeof valeur !== 'object') return [];
  return Object.entries(valeur).flatMap(([champ, v]) => (champ.endsWith('Cents') && v !== null ? [{ chemin: `${chemin}.${champ}`.replace(/^\./, ''), valeur: v, objet: valeur }] : montantsDe(v, `${chemin}.${champ}`)));
}

/** Ce que tous lisent sans le budget complet : le solde du mois, et le prix d'une proposition, sans quoi on ne peut pas voter. */
const PERMIS = [/^cycle\.soldeProjeteCents$/, /options\[\]\.(coutCents|parPersonneCents)$/];
/** Ce qui ne se lit que sur soi : son profil, ses comptes, son argent de poche, ses mouvements et ses demandes. */
const PERSONNEL = [
  /^(membres|comptes)\[\]\./, /^participants\[\]\.cagnotteViseeCents$/, /^depassements\[\]\.montantCents$/, /^groupes\[\]\.chiffres\./,
  /^mouvements?(\[\])?\./, /^prochaines\[\]\./, /^reglements\.lignes\[\]\./, /^priorite\.(retard|prochain)\./, /^(evenements|alertes)\[\]\.montantCents$/,
];
const A_SOI = [/^moi\./, /^poche\./];

/** Un foyer, un voyage dont chaque montant est reconnaissable, et de l'argent qui bouge ; Chloé a la synthèse, Dany observe. */
async function ouvrir(t) {
  const site = await servirSite(t);
  const foyer = await creerFoyer(site);
  const { compte, membre, poste } = foyer;
  const { creer, dire, lire } = site;
  const { Alice, Bruno, Chloé } = compte;
  const dany = (await lire(Alice, 'MEMBRES.LIRE')).membres.find((m) => m.id === membre.Dany);
  await dire(Alice, 'MEMBRES.MODIFIER', { entree: { id: membre.Dany, role: 'observateur' }, contexte: { expectedRevision: dany.revision } });
  await creer(Alice, 'MOUVEMENTS.CREER', { nature: 'recette', libelle: 'Salaire', montant: 3111.11, posteId: poste.Salaires.id, beneficiaireId: membre.Alice, statut: 'regle', datePrevue: '2026-11-01', datePaiement: '2026-11-01' });
  await creer(Alice, 'MOUVEMENTS.CREER', { nature: 'depense', libelle: 'Loyer', montant: 922.22, datePrevue: '2026-11-02', posteId: poste.Logement.id, payeurId: membre.Alice });
  await creer(Alice, 'PATRIMOINE.MOUVEMENTER', { origine: 'depart', montant: 7333.33, jour: '2026-10-01', libelle: 'Livret' });
  await creer(Alice, 'OBJECTIFS.CREER', { nom: 'Secours', cible: 8444.44, echeance: '2026-11-20' });
  const { projetId } = await creer(Alice, 'PROJETS.CREER', {
    titre: 'Voyage', gabarit: 'voyage', debut: '2026-11-01', fin: '2026-11-25', enveloppeCycle: 555.55, enveloppePatrimoine: 2666.66, enveloppeCagnotte: 77.77,
    participants: [membre.Alice, { membreId: membre.Bruno, cagnotteVisee: 61.61 }, { membreId: membre.Chloé, cagnotteVisee: 16.16 }, membre.Dany],
  });
  const { lotId } = await creer(Alice, 'LOTS.CREER', { id: projetId, nom: 'Hôtel', montant: 1212.12 });
  const { sujetId } = await creer(Bruno, 'SUJETS.CREER', { id: projetId, titre: 'Quel hôtel ?', mode: 'unique', lotId, dateLimite: '2026-11-08' });
  await creer(Bruno, 'OPTIONS.PROPOSER', { id: sujetId, titre: 'Ryokan', cout: 1313.13 });
  await creer(Alice, 'JALONS.CREER', { id: projetId, titre: 'Réserver', jour: '2026-11-05', responsableId: membre.Chloé, lotId });
  const depense = async (libelle, montant, payeur, datePrevue) => creer(Alice, 'MOUVEMENTS.CREER', { nature: 'depense', libelle, montant, datePrevue, posteId: poste.Logement.id, projetId, lotId, payeurId: membre[payeur] });
  await depense('Acompte', 1414.14, 'Alice', '2026-11-02');
  await depense('Billets', 1515.15, 'Bruno', '2026-11-10');
  await depense('Guide de Chloé', 17.17, 'Chloé', '2026-11-06');
  await creer(Bruno, 'DEPASSEMENTS.DEMANDER', { id: projetId, montant: 818.18, motif: 'Les vols ont augmenté' });
  await creer(Chloé, 'DEPASSEMENTS.DEMANDER', { id: projetId, montant: 19.19, motif: 'Un souvenir' });
  await creer(Chloé, 'MOUVEMENTS.CREER', { nature: 'depense', libelle: 'Bonbons', montant: 4.04, prive: true, statut: 'regle', datePrevue: '2026-11-03', datePaiement: '2026-11-03' });
  return { ...site, ...foyer, projetId, lotId, sujetId };
}

const LECTURES = Object.values(CHUB_CATALOGUE).filter((d) => d.domaine === 'famille' && d.methode === 'GET' && d.transport === 'json').map((d) => d.demande.replace('CHUB.FAMILLE.', ''));

/** Toutes les lectures ouvertes à une personne, par demande ; une demande refusée n'y est pas. */
async function toutLire(f, nom) {
  const entrees = { 'PROJETS.LIRE': { id: f.projetId }, 'CALENDRIER.LIRE': { debut: '2026-10-01', fin: '2026-12-31' }, 'POSTES.EXPLIQUER': { id: f.poste.Logement.id }, 'MOUVEMENTS.LISTER': { groupe: 'projet' } };
  const lues = {};
  for (const demande of LECTURES) {
    const reponse = await f.client.demande(`CHUB.FAMILLE.${demande}`, { userId: f.compte[nom], entree: entrees[demande] ?? {} });
    if (reponse.status < 400) lues[demande] = reponse.donnees ?? reponse;
  }
  return lues;
}
/** Les montants reçus qui ne devraient pas l'être ; `siens` : les libellés des mouvements de la personne. */
function fuitesDe(lues, moi, siens) {
  const estAMoi = (o) => [o.id, o.payeurId, o.membreId, o.demandeurId, o.cle].includes(moi) || siens.includes(o.libelle);
  const permis = ({ chemin, objet }) => [...PERMIS, ...A_SOI].some((p) => p.test(chemin)) || (PERSONNEL.some((p) => p.test(chemin)) && estAMoi(objet));
  return Object.entries(lues).flatMap(([demande, donnees]) => montantsDe(donnees).filter((m) => !permis(m)).map((m) => `${demande} · ${m.chemin} = ${m.valeur}`));
}

test('famille · montants : sans budget complet, aucune lecture ne rend un montant qui n’est pas à soi', async (t) => {
  const f = await ouvrir(t);
  const { compte, membre, projetId } = f;
  const [chloé, dany] = [await toutLire(f, 'Chloé'), await toutLire(f, 'Dany')];
  const ouvertes = ['BUDGET.LIRE', 'CALENDRIER.LIRE', 'COCKPIT.LIRE', 'FOYER.LIRE', 'JALONS.LISTER', 'MEMBRES.LIRE', 'MOUVEMENTS.LISTER', 'PROJETS.LIRE', 'PROJETS.LISTER', 'SUJETS.LISTER'];
  assert.deepEqual(ouvertes.filter((d) => !chloé[d] || !dany[d]), [], 'ces lectures leur restent ouvertes');
  assert.deepEqual(fuitesDe(chloé, membre.Chloé, ['Guide de Chloé', 'Bonbons']), []);
  assert.deepEqual(fuitesDe(dany, membre.Dany, []), []);

  // Le projet reste lisible : son avancement, ses dates, ses votes et ses demandes, sans leurs montants.
  const [fiche, chezDany] = [chloé['PROJETS.LIRE'], dany['PROJETS.LIRE']];
  const { chiffres, enveloppeCycleCents, enveloppePatrimoineCents, enveloppeCagnotteCents } = fiche.projet;
  assert.deepEqual([enveloppeCycleCents, enveloppePatrimoineCents, enveloppeCagnotteCents, chiffres.enveloppeCents, chiffres.disponibleCents, chiffres.partConsommee, chiffres.niveau], [null, null, null, null, null, null, null]);
  assert.deepEqual([chiffres.etapesTotal, chiffres.etapesFaites, chiffres.participants, chiffres.sujetsOuverts, chiffres.joursTotal], [1, 0, 4, 1, 25]);
  assert.deepEqual([fiche.lots[0].nom, fiche.lots[0].chiffres.montantCents, fiche.lots[0].chiffres.libreCents], ['Hôtel', null, null]);
  assert.deepEqual(fiche.participants.map((p) => [p.nom, p.cagnotteViseeCents]).filter(([, vise]) => vise !== null), [['Chloé', 1616]], 'chacun ne lit que ce qu’il vise');
  assert.deepEqual(fiche.depassements.map((d) => [d.motif, d.montantCents]).sort(), [['Les vols ont augmenté', null], ['Un souvenir', 1919]]);
  assert.deepEqual(chezDany.depassements.map((d) => d.montantCents), [null, null]);
  const [ryokan] = fiche.sujets[0].options;
  assert.deepEqual([ryokan.coutCents, ryokan.parPersonneCents !== null, ryokan.resteApresCents, ryokan.depassementLotCents], [131313, true, null, null], 'le prix se lit pour voter, pas ce qu’il laisse');

  // Ses propres mouvements, et eux seuls : la fiche, la liste, le calendrier et l'accueil disent la même chose.
  assert.deepEqual([fiche.mouvements.map((m) => m.libelle), chezDany.mouvements], [['Guide de Chloé'], []]);
  assert.deepEqual(chloé['MOUVEMENTS.LISTER'].mouvements.map((m) => m.libelle).sort(), ['Bonbons', 'Guide de Chloé']);
  const flux = (lues) => lues['CALENDRIER.LIRE'].evenements.filter((e) => ['recette', 'depense'].includes(e.type)).map((e) => e.libelle);
  assert.deepEqual([flux(chloé).sort(), flux(dany)], [['Bonbons', 'Guide de Chloé'], []]);
  const deBruno = (await f.lire(compte.Bruno, 'MOUVEMENTS.LISTER')).mouvements.find((m) => m.libelle === 'Billets');
  await f.refus(compte.Chloé, 'MOUVEMENTS.FICHE.LIRE', { id: deBruno.id });
  assert.deepEqual(chloé['COCKPIT.LIRE'].alertes.filter((a) => a.cibleType === 'mouvement').map((a) => a.libelle), ['Guide de Chloé']);

  // Un refus ne le dit pas non plus, et le budget complet rouvre tout.
  const refus = await f.refus(compte.Chloé, 'MOUVEMENTS.CREER', { libelle: 'Trop cher', montant: 9999, prive: true, projetId, datePrevue: '2026-11-03' }, { requestKey: key('refus') });
  assert.deepEqual(montantsDe(refus.body), []);
  const ficheDeChloé = (await f.lire(compte.Alice, 'MEMBRES.LIRE')).membres.find((m) => m.id === membre.Chloé);
  await f.dire(compte.Alice, 'MEMBRES.MODIFIER', { entree: { id: membre.Chloé, vueBudget: 'complete' }, contexte: { expectedRevision: ficheDeChloé.revision } });
  const [parChloé, parAlice] = await Promise.all(['Chloé', 'Alice'].map((nom) => f.lire(compte[nom], 'PROJETS.LIRE', { id: projetId })));
  assert.deepEqual(parChloé.projet.chiffres, parAlice.projet.chiffres);
  assert.deepEqual([parAlice.projet.enveloppeCycleCents, parAlice.projet.chiffres.enveloppeCents, parAlice.lots[0].chiffres.montantCents, parAlice.mouvements.length], [55555, 329998, 121212, 3]);
  assert.ok(fuitesDe({ 'PROJETS.LIRE': parAlice }, membre.Chloé, []).length > 20, 'le relevé voit bien les montants quand ils sont rendus');
});

test('famille · montants : un aperçu ne dit que le solde prévu, et les autres aperçus comme les récapitulatifs restent aux parents', async (t) => {
  const f = await ouvrir(t);
  const { compte, membre, poste } = f;
  const saisie = { nature: 'depense', libelle: 'Glace', montant: 3.03, prive: true, datePrevue: '2026-11-04', posteId: poste.Logement.id };
  const demander = async (nom, demande, entree) => f.client.demande(`CHUB.FAMILLE.${demande}`, { userId: compte[nom], entree });

  // L'aperçu de sa propre dépense : le solde prévu du cycle change, rien d'autre ne se lit.
  const chezChloé = await demander('Chloé', 'MOUVEMENTS.APERCEVOIR', saisie);
  assert.equal(chezChloé.status, 200);
  const lus = [...new Set(montantsDe(chezChloé.donnees).map((m) => m.chemin))].sort();
  assert.deepEqual(lus, ['apres.cycle.soldeProjeteCents', 'avant.cycle.soldeProjeteCents', 'mouvement.montantCents']);
  const { apres } = chezChloé.donnees;
  assert.deepEqual([apres.poste, apres.membres, apres.projet, apres.lot, apres.cycle.soldeRealiseCents], [null, [], null, null, null]);
  // Un parent garde tout ce qu'il lisait.
  const chezAlice = await demander('Alice', 'MOUVEMENTS.APERCEVOIR', { ...saisie, prive: false, payeurId: membre.Alice });
  assert.equal(chezAlice.status, 200);
  assert.ok(chezAlice.donnees.apres.poste.totalCents > 0 && chezAlice.donnees.apres.patrimoine.stockCents === 733333 && chezAlice.donnees.apres.membres.length > 0);

  // Les autres aperçus et les récapitulatifs à télécharger sont refusés, sans montant dans le refus.
  const reserves = Object.values(CHUB_CATALOGUE).filter((d) => d.domaine === 'famille' && d.demande !== 'CHUB.FAMILLE.MOUVEMENTS.APERCEVOIR' && (/\.(APERCEVOIR|SIMULER)$/.test(d.demande) || d.transport === 'telechargement'));
  assert.equal(reserves.length, 9);
  const entree = { id: f.sujetId, projetId: f.projetId, montant: 1, origine: 'depart', jour: '2026-11-03', nom: 'Vélo', cible: 1 };
  for (const nom of ['Chloé', 'Dany']) for (const { demande, transport } of reserves) {
    const code = demande.replace('CHUB.FAMILLE.', '');
    const [statut, corps] = transport === 'telechargement'
      ? await f.telecharger(compte[nom], code, code === 'PROJETS.EXPORTER_MARKDOWN' ? { id: f.projetId } : undefined).then(async (r) => [r.status, await r.text()])
      : await demander(nom, code, entree).then((r) => [r.status, JSON.stringify(r.body)]);
    assert.equal(statut, 403, `${demande} pour ${nom}`);
    assert.doesNotMatch(corps, /Cents|€/, `${demande} pour ${nom}`);
  }
});
