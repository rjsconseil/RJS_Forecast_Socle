// Photo des champs CHUB, partie Budget Famille : les demandes de l'application appelées une fois au moins, avec un foyer
// de deux comptes, un cycle clos et un projet décidé, pour que chaque champ reçu soit rempli.

/** @param {{ parler: (cookie: string | undefined) => (methode: string, route: string, corps?: any) => Promise<any>, cookie: string, cookieInvite: string, requestKey: () => string }} outils */
export async function scenarioFamille({ parler, cookie, cookieInvite, requestKey }) {
  const dire = (qui) => (methode, route, corps) => parler(qui)(methode, `/api/famille${route}`, corps);
  const [hote, invite] = [dire(cookie), dire(cookieInvite)];
  const creer = (route, corps) => hote('POST', route, { requestKey: requestKey(), ...corps });
  const date = (jour) => `2026-12-${jour}`;

  // --- Le foyer, sa clé et ses membres ---
  await hote('GET', '');
  await creer('/foyer', { nom: 'Les Martin', devise: 'EUR', ancrage: 1, demarrage: '2026-11-01', cle: 'parts_egales', argentDePoche: true, pilote: { nom: 'Alice', revenuMensuel: 3000 } });
  const { membreId } = await creer('/membres', { nom: 'Bruno', role: 'co_pilote', contribue: true, revenuMensuel: 2000, contributionFixe: 600, vueBudget: 'complete', argentDePoche: 50, poidsVote: 1 });
  const bruno = async () => (await hote('GET', '/membres')).membres.find((m) => m.id === membreId);
  await invite('POST', '/membres/rejoindre', { code: (await bruno()).codeInvitation });
  await hote('PUT', `/membres/${membreId}`, { expectedRevision: (await bruno()).revision, nom: 'Bruno M.' });
  let { foyer, moi } = await hote('GET', '');
  await hote('PUT', '/foyer', { expectedRevision: foyer.revision, nom: 'La famille Martin', argentDePoche: true });
  ({ foyer, moi } = await hote('GET', ''));
  await hote('PUT', '/cles', { expectedRevision: foyer.revision, cle: 'pourcentages', parts: [{ membreId: moi.id, part: 60 }, { membreId, part: 40 }] });

  // --- Le budget et ses mouvements ---
  const poste = async (nom) => (await hote('GET', '/budget')).postes.find((p) => p.nom === nom);
  await creer('/postes', { nom: 'Jardin', sens: 'depense', groupe: 'logement', plafond: 80 });
  const courses = await poste('Courses');
  await hote('PUT', `/postes/${courses.id}`, { expectedRevision: courses.revision, plafond: 300 });
  await hote('PUT', '/cles', { expectedRevision: (await poste('Courses')).revision, posteId: courses.id, cle: 'parts_egales' });
  const { serieId } = await creer('/series', { libelle: 'Loyer', montant: 900, cadence: 'monthly', debut: date('05'), fin: '2027-12-05', posteId: (await poste('Logement')).id, payeurId: moi.id, membreId: null });
  const serie = async () => (await hote('GET', '/budget')).series.find((s) => s.id === serieId);
  await hote('PUT', `/series/${serieId}`, { expectedRevision: (await serie()).revision, montant: 920 });
  await creer(`/mouvements/${serieId}@${date('05')}/reglement`, { datePaiement: date('06'), dateImputation: date('05'), montantRegle: 920, note: 'Virement' });
  await hote('POST', `/series/${serieId}/arret`, { expectedRevision: (await serie()).revision, fin: '2027-06-05' });
  await creer('/mouvements', { nature: 'recette', libelle: 'Salaire', montant: 3000, datePrevue: '2026-11-28', posteId: (await poste('Salaires')).id, beneficiaireId: moi.id, statut: 'regle', datePaiement: '2026-11-28' });
  await creer('/mouvements', { nature: 'versement', libelle: 'Virement au pot', montant: 100, datePrevue: date('02'), payeurId: membreId, statut: 'regle', datePaiement: date('02') });
  await creer('/mouvements', { nature: 'remboursement', libelle: 'Je te rends', montant: 20, datePrevue: date('03'), payeurId: membreId, beneficiaireId: moi.id, statut: 'regle', datePaiement: date('03') });
  const achat = { nature: 'depense', libelle: 'Marché', montant: 340, datePrevue: date('08'), posteId: courses.id, payeurId: membreId, membreId, regle: 'prorata', source: 'cycle', prive: false, note: 'Fêtes', statut: 'prevu', projetId: null, lotId: null };
  await hote('POST', '/mouvements/apercu', achat);
  const { mouvementId: id } = await creer('/mouvements', achat);
  const revision = async () => (await hote('GET', `/mouvements/${id}`)).mouvement.revision;
  await creer(`/mouvements/${id}/pieces`, { type: 'lien', libelle: 'Ticket', contenu: 'https://exemple.test/ticket' });
  await hote('PUT', `/mouvements/${id}`, { expectedRevision: await revision(), montant: 345 });
  await hote('POST', `/mouvements/${id}/ecart`, { expectedRevision: await revision(), motif: 'À revoir', definitif: false });
  for (const groupe of ['date', 'poste', 'personne', 'projet']) await hote('GET', `/mouvements?groupe=${groupe}`);
  const [ecarte] = (await hote('GET', '/mouvements')).ecartes;
  await hote('POST', `/mouvements/${id}/retablissement`, { expectedRevision: ecarte.revision });
  await creer(`/mouvements/${id}/reglement`, { expectedRevision: await revision(), datePaiement: date('08') });
  await hote('POST', `/mouvements/${id}/annulation-reglement`, { expectedRevision: await revision() });
  await creer(`/mouvements/${id}/reglement`, { expectedRevision: await revision(), datePaiement: date('08') });

  // --- La clôture de novembre, l'épargne et les photos ---
  const { cycle, resultatCents } = await hote('GET', '/cloture?cycle=2026-11');
  await creer('/cloture', { cycle: cycle.cle, expectedResultCents: resultatCents, note: 'Relu ensemble' });
  await creer('/patrimoine/mouvements', { origine: 'apport', montant: 2000, jour: date('01'), libelle: 'Livret', objectifId: null, depuisLeStock: false });
  const { objectifId } = await creer('/objectifs', { nom: 'Voyage', cible: 4000, echeance: '2027-04-01', projetId: null });
  await creer('/patrimoine/mouvements', { origine: 'apport', montant: 500, objectifId, depuisLeStock: true });
  const objectif = (await hote('GET', '/patrimoine')).objectifs[0];
  await hote('PUT', `/objectifs/${objectifId}`, { expectedRevision: objectif.revision, cible: 4200 });

  const { projetId } = await projetDuScenario({ hote, creer, moi, membreId, date });
  await hote('PUT', `/objectifs/${objectifId}`, { expectedRevision: (await hote('GET', '/patrimoine')).objectifs[0].revision, projetId });
  await hote('POST', '/patrimoine/simulation', { projetId, montant: 300 });
  await hote('POST', '/patrimoine/simulation', { objectifId, montant: 300 });

  const a = await creer('/photos', { titre: 'Début décembre', jour: date('01'), note: 'Avant les fêtes' });
  const b = await creer('/photos', { titre: 'Aujourd’hui' });
  await creer('/photos', { type: 'conseil', titre: 'Conseil de décembre', note: 'On garde le cap' });
  // Les aperçus n'écrivent rien : ils disent ce que le geste changerait.
  await hote('POST', '/photos/apercu', { jour: date('01') });
  await hote('POST', '/patrimoine/apercu', { origine: 'apport', montant: 100, objectifId, depuisLeStock: false });
  await hote('POST', '/objectifs/apercu', { cible: 1200, echeance: '2027-06-01' });
  await hote('GET', `/photos/comparaison?a=${a.photoId}&b=${b.photoId}`);
  for (const lecture of ['', '/cockpit', '/membres?cycle=2026-12', '/budget?cycle=2026-12', `/postes/${courses.id}/explication?cycle=2026-12`, '/mouvements?cycle=2026-12', '/photos', '/projets', `/projets/${projetId}`, `/projets/${projetId}/export.md`, '/bilans', '/patrimoine', '/cloture',
    '/calendrier?debut=2026-11-01&fin=2027-05-31', '/recapitulatif', `/recapitulatif?jour=${date('07')}&perimetre=hors_projets&cycle=2026-12`, '/recapitulatif/export.html', '/recapitulatif/export.md', '/recapitulatif/export.csv']) await hote('GET', lecture);

  // --- Actifs patrimoniaux familiaux (Évolution A, optionnel : activé le temps de photographier les 4 demandes) ---
  const { applications: appsPat } = await parler(cookie)('GET', '/api/admin/modules/patrimoine');
  const paramActifs = appsPat.find((x) => x.appId === 'famille').parametres.find((p) => p.key === 'patrimoine.actifsActifs');
  const versActifs = '/api/admin/modules/patrimoine/apps/famille/parameters/patrimoine.actifsActifs';
  const actifsOn = await parler(cookie)('PUT', versActifs, { expectedRevision: paramActifs.revision, value: true, note: 'Photo actifs famille' });
  const { asset } = await creer('/patrimoine/actifs', {
    label: 'Vélo familial', assetType: 'vehicule', acquisitionDate: date('02'), acquisitionValue: 800,
    patrimoineContribution: 800, budgetContribution: 0, annualRatePct: -15, valuationMethod: 'compound', residualValue: 100, note: 'Contrat',
  });
  const mod = await hote('PUT', `/patrimoine/actifs/${asset.id}`, { expectedRevision: asset.revision, label: 'Vélo cargo familial', note: 'Mis à jour' });
  const reev = await hote('POST', `/patrimoine/actifs/${asset.id}/reevaluation`, { expectedRevision: mod.asset.revision, valuationDate: date('05'), value: 760, note: 'Estimation' });
  await hote('GET', '/patrimoine');
  await hote('POST', `/patrimoine/actifs/${asset.id}/cession`, { expectedRevision: reev.asset.revision, disposalDate: date('06'), disposalValue: 740, note: 'Revente' });
  await parler(cookie)('POST', `${versActifs}/reset`, { expectedRevision: actifsOn.parameter.revision, note: 'Retour défaut' });
}

/** Un projet mené jusqu'à une décision : lots, étapes, dépassement, option proposée, avis, votes et arbitrage. */
async function projetDuScenario({ hote, creer, moi, membreId, date }) {
  const { projetId } = await creer('/projets', { titre: 'Voyage au Japon', description: 'En famille', gabarit: 'voyage', debut: '2027-04-05', fin: '2027-04-19', responsableId: moi.id, enveloppeCycle: 1000, enveloppePatrimoine: 800, enveloppeCagnotte: 200, participants: [{ membreId: moi.id, cagnotteVisee: 100 }, { membreId, cagnotteVisee: 100 }] });
  const lire = () => hote('GET', `/projets/${projetId}`);
  await hote('PUT', `/projets/${projetId}`, { expectedRevision: (await lire()).projet.revision, description: 'Au printemps' });
  await hote('POST', `/projets/${projetId}/statut`, { expectedRevision: (await lire()).projet.revision, statut: 'preparation' });
  const { lotId } = await creer(`/projets/${projetId}/lots`, { nom: 'Hôtels', categorie: 'Hébergements', montant: 700 });
  await hote('PUT', `/lots/${lotId}`, { expectedRevision: (await lire()).lots[0].revision, montant: 750 });
  await creer('/mouvements', { nature: 'versement', libelle: 'Cagnotte', montant: 50, datePrevue: date('04'), payeurId: membreId, projetId, statut: 'regle', datePaiement: date('04') });
  await creer('/mouvements', { libelle: 'Acompte', montant: 120, datePrevue: date('09'), payeurId: moi.id, projetId, lotId, source: 'patrimoine', statut: 'regle', datePaiement: date('09') });
  await creer('/mouvements', { libelle: 'Solde', montant: 200, datePrevue: date('20'), payeurId: moi.id, projetId, lotId });
  const { jalonId } = await creer(`/projets/${projetId}/jalons`, { titre: 'Passeports', type: 'tache', jour: date('15'), heure: '09:30', dureeMinutes: 60, responsableId: moi.id, lotId, note: 'Mairie' });
  await hote('PUT', `/jalons/${jalonId}`, { expectedRevision: (await lire()).jalons[0].revision, statut: 'en_cours' });
  await creer(`/projets/${projetId}/depassements`, { montant: 100, motif: 'Un bel hôtel', sujetId: null });
  await creer(`/depassements/${(await lire()).depassements[0].id}/decision`, { expectedRevision: (await lire()).depassements[0].revision, accorde: true, reponse: 'D’accord' });
  await creer(`/projets/${projetId}/depassements`, { montant: 30, motif: 'Une nuit de plus' });

  const { sujetId } = await creer(`/projets/${projetId}/sujets`, { titre: 'Quel hôtel ?', description: 'À Kyoto', mode: 'unique', lotId, dateLimite: date('14'), quorum: 1, secret: false, consultatif: false });
  const sujet = async () => (await lire()).sujets.find((s) => s.id === sujetId);
  const { optionId } = await creer(`/sujets/${sujetId}/options`, { titre: 'Ryokan', description: 'Traditionnel', cout: 800, lien: 'https://exemple.test/ryokan', jour: '2027-04-08', heure: '15:00', dureeMinutes: 1440, etiquettes: 'calme', avantages: 'Bain', inconvenients: 'Loin' });
  await creer(`/sujets/${sujetId}/options`, { titre: 'Hôtel', cout: 600, contrePropositionDeId: optionId });
  await hote('PUT', `/options/${optionId}`, { expectedRevision: (await sujet()).options.find((o) => o.id === optionId).revision, avantages: 'Bain chaud' });
  await creer(`/options/${optionId}/avis`, { position: 'pour', commentaire: 'Très beau', reaction: '👍' });
  await hote('PUT', `/sujets/${sujetId}`, { expectedRevision: (await sujet()).revision, dateLimite: date('16') });
  await hote('POST', `/sujets/${sujetId}/relance`, { expectedRevision: (await sujet()).revision });
  await hote('GET', '/cockpit');
  await creer(`/sujets/${sujetId}/votes`, { choix: [{ optionId, valeur: 1 }] });
  await hote('POST', `/sujets/${sujetId}/apercu`, { optionIds: [optionId] });
  await creer(`/sujets/${sujetId}/cloture`, { expectedRevision: (await sujet()).revision, optionIds: [optionId], conclusion: 'Le ryokan', forcer: false, depassement: 10 });
  await creer(`/projets/${projetId}/sujets`, { titre: 'Quel jour partir ?', mode: 'approbation', dateLimite: date('18') });
  // Les tâches et les votes de tous les projets, réunis.
  await hote('GET', '/jalons');
  await hote('GET', '/sujets');
  return { projetId };
}
