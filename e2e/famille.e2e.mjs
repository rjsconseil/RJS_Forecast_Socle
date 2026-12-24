// Cas témoin permanent de Budget Famille, dans le navigateur : « Voyage au Japon en famille ». Quatre membres ont chacun
// leur fenêtre. Alice crée le foyer, Bruno le rejoint, les enfants proposent et votent, Alice décide puis règle l'hôtel.
// Trois preuves : les chiffres affichés, la mise à jour des autres fenêtres sans rechargement, et zéro appel hors CHUB.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

const PORTES = ['/api/chub/demande', '/api/chub/flux', '/api/chub/telecharger'];
const jour = (ecart = 0) => { const d = new Date(); d.setDate(d.getDate() + ecart); return d.toLocaleDateString('sv'); };
const lisible = (texte) => texte.replace(/[\u202f\u00a0\s]+/g, ' ').trim();

export async function checkFamille(site, chrome) {
  const chub = createChubClient({ base: site, catalogue: CHUB_CATALOGUE });
  let numero = 0;
  const cle = () => `e2e-famille-${Date.now()}-${(numero += 1)}`;
  const envoyer = async (userId, demande, entree = {}, contexte = {}) => {
    const r = await chub.demande(demande, { userId, entree, contexte });
    assert.ok(r.status < 400, `${demande} : ${JSON.stringify(r.body ?? r).slice(0, 400)}`);
    return r.donnees;
  };
  const creer = (userId, code, entree) => envoyer(userId, `CHUB.FAMILLE.${code}`, entree, { requestKey: cle() });
  const lire = (userId, code, entree) => envoyer(userId, `CHUB.FAMILLE.${code}`, entree);

  const compte = {};
  for (const nom of ['Alice', 'Bruno', 'Chloé', 'Dany', 'Étranger']) {
    compte[nom] = (await envoyer(undefined, 'CHUB.PROFILS.CREER', { label: `${nom} (famille)`, userType: 'individuel', openingStock: 0 }, { requestKey: cle() })).userId;
  }

  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  const horsChub = [];
  const passages = Object.fromEntries(PORTES.map((p) => [p, 0]));
  const erreurs = [];
  const ouvrir = async (nom, vue = { width: 1440, height: 1000 }) => {
    const contexte = await browser.newContext({ viewport: vue, acceptDownloads: true });
    await contexte.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), compte[nom]);
    const page = await contexte.newPage();
    page.setDefaultTimeout(12000);
    page.on('request', (r) => {
      const chemin = new URL(r.url()).pathname;
      if (PORTES.includes(chemin)) passages[chemin] += 1;
      else if (chemin.startsWith('/api/')) horsChub.push(`${r.method()} ${chemin}`);
    });
    page.on('pageerror', (e) => erreurs.push(`${nom} : ${e.message}`));
    return page;
  };
  const aller = (page, chemin = '') => page.goto(`${site}/famille${chemin}`, { waitUntil: 'load' });
  const fenetre = (page) => page.locator('form.fam-geste');
  const suivant = (page) => fenetre(page).getByRole('button', { name: 'Suivant', exact: true });
  const avancer = async (page) => {
    const pas = fenetre(page).locator('.fam-pas [aria-current]'), avant = await pas.innerText();
    await suivant(page).click();
    await page.waitForFunction((lu) => document.querySelector('form.fam-geste .fam-pas [aria-current]')?.innerText !== lu, avant);
  };
  const remplir = async (page, valeurs) => {
    await fenetre(page).locator('[name]').first().waitFor();
    for (const [nom, valeur] of Object.entries(valeurs)) {
      // Une fenêtre en étapes ne montre qu'une étape à la fois : sans le champ cherché, « Suivant » y mène.
      const present = () => fenetre(page).locator(`[name="${nom}"]`).first().waitFor({ state: 'attached', timeout: 600 }).then(() => true, () => false);
      while (!(await present()) && await suivant(page).count()) await avancer(page);
      const champ = fenetre(page).locator(`[name="${nom}"]`);
      const choix = fenetre(page).locator(`[type="radio"][name="${nom}"][value="${valeur}"]`);
      if (await choix.count()) { await choix.check(); continue; }
      if (typeof valeur === 'boolean') await champ.setChecked(valeur);
      else if (await champ.evaluate((el) => el.tagName === 'SELECT')) await champ.selectOption(valeur);
      else await champ.fill(valeur);
    }
  };
  const valider = async (page) => { while (await suivant(page).count()) await avancer(page); await fenetre(page).locator('button[type="submit"]').click(); await fenetre(page).waitFor({ state: 'detached' }); };
  const bouton = (page, nom, racine = page) => racine.getByRole('button', { name: nom }).first();

  try {
    // ---------- 1. Le foyer : créé par Alice, rejoint par Bruno avec son code ----------
    const alice = await ouvrir('Alice');
    await aller(alice);
    await bouton(alice, 'Créer mon foyer').click();
    await remplir(alice, { nom: 'Les Martin', monNom: 'Alice', revenuMensuel: '3000', ancrage: '1', demarrage: jour().slice(0, 8) + '01', argentDePoche: true });
    await valider(alice);
    await bouton(alice, 'Nouveau').waitFor();

    await aller(alice, '/membres');
    await bouton(alice, 'Inviter un membre').click();
    await remplir(alice, { nom: 'Bruno', role: 'parent_pilote', contribue: true, revenuMensuel: '2000' });
    await valider(alice);
    const codeDe = async (nom) => (await lire(compte.Alice, 'MEMBRES.LIRE')).membres.find((m) => m.nom === nom).codeInvitation;
    const bruno = await ouvrir('Bruno', { width: 390, height: 844 });
    await aller(bruno);
    await bouton(bruno, 'Rejoindre un foyer').click();
    await remplir(bruno, { code: await codeDe('Bruno') });
    await valider(bruno);
    await bouton(bruno, 'Nouveau').waitFor();
    for (const nom of ['Chloé', 'Dany']) {
      await creer(compte.Alice, 'MEMBRES.INVITER', { nom, role: 'membre_contributeur' });
      await envoyer(compte[nom], 'CHUB.FAMILLE.MEMBRES.REJOINDRE', { code: await codeDe(nom) });
    }
    const { membres } = await lire(compte.Alice, 'FOYER.LIRE');
    const membre = Object.fromEntries(membres.map((m) => [m.nom, m.id]));

    // ---------- 2. Le budget : clé 60/40, plafond, dépense lue avant d'être enregistrée ----------
    await aller(alice, '/reglages');
    await bouton(alice, 'Modifier', alice.locator('famille-section', { hasText: 'Qui paie quoi' }).first()).click();
    await remplir(alice, { cle: 'pourcentages', [`part:${membre.Alice}`]: '60', [`part:${membre.Bruno}`]: '40' });
    for (const enfant of ['Chloé', 'Dany']) if (await fenetre(alice).locator(`[name="part:${membre[enfant]}"]`).count()) await remplir(alice, { [`part:${membre[enfant]}`]: '0' });
    await valider(alice);
    await alice.locator('.fam-parts-choisies').getByText('60 €').waitFor();
    const { postes } = await lire(compte.Alice, 'BUDGET.LIRE');
    const courses = postes.find((p) => p.nom === 'Courses');
    await aller(alice, '/plafonds');
    await bouton(alice, 'Fixer un plafond pour Courses').click();
    await alice.locator('famille-plafond [name="plafond"]').fill('300');
    await alice.locator('famille-plafond .resultat').waitFor();
    await valider(alice);
    await alice.locator('famille-poste-carte', { hasText: 'Courses' }).getByText(/Reste 300\s€ sur 300\s€/).waitFor();

    await aller(bruno, '/budget');
    await bruno.locator('rjs-metric-tiles').first().waitFor();
    await aller(alice, '/mouvements');
    await bouton(alice, 'Nouveau').click();
    await alice.getByRole('menuitem').first().click();
    await remplir(alice, { libelle: 'Courses de la semaine', montant: '350', posteId: courses.id, payeurId: membre.Bruno, dejaRegle: true });
    await alice.locator('.fam-effets [data-ton="danger"]').waitFor();
    assert.match(lisible(await alice.locator('.fam-effets').innerText()), /50,00 €/, 'le dépassement du plafond se lit avant la validation');
    assert.equal((await lire(compte.Alice, 'MOUVEMENTS.LISTER')).mouvements.length, 0, 'un aperçu n’écrit rien');
    await valider(alice);
    // Bruno n'a rien rechargé : le flux CHUB a prévenu sa fenêtre.
    await bruno.getByText(/50\s€ de trop sur 300\s€/).first().waitFor();
    await argentDuCycle({ alice, aller, bouton, remplir, valider, fenetre, activites: postes.find((p) => p.nom === 'Activités des enfants').id });

    // ---------- 3. Le projet, ses trois hôtels et ses quatre activités ----------
    await creer(compte.Alice, 'PATRIMOINE.MOUVEMENTER', { origine: 'depart', montant: 5000, jour: jour().slice(0, 8) + '01', libelle: 'Livret de la famille' });
    await aller(alice, '/projets');
    await bouton(alice, 'Créer un projet').click();
    for (const etape of [{ titre: 'Voyage au Japon en famille' }, { debut: jour(100), fin: jour(114) }]) {
      await remplir(alice, etape);
      await bouton(alice, 'Suivant', alice.locator('form.fam-geste')).click();
    }
    await remplir(alice, { enveloppeCycle: '2000', enveloppePatrimoine: '4000' });
    await valider(alice);
    await alice.waitForURL(/\/famille\/projets\/fpr_/);
    const projetId = new URL(alice.url()).pathname.split('/').pop();
    // Une tâche se note en une ligne, puis sa carte glisse de « À faire » à « En cours ».
    await alice.locator('.fam-rapide [name="tache"]').first().fill('Refaire les passeports');
    await bouton(alice, 'Ajouter', alice.locator('.fam-rapide').first()).click();
    const colonne = (nom) => alice.locator('.fam-statuts .board-column', { has: alice.getByRole('heading', { name: nom, exact: true }) });
    const poignee = await colonne('À faire').locator('.fam-carte', { hasText: 'Refaire les passeports' }).locator('.grip').boundingBox();
    const arrivee = await colonne('En cours').boundingBox();
    await alice.mouse.move(poignee.x + 5, poignee.y + 5);
    await alice.mouse.down();
    await alice.mouse.move(poignee.x + 60, poignee.y + 20, { steps: 5 });
    await alice.mouse.move(arrivee.x + arrivee.width / 2, arrivee.y + 90, { steps: 12 });
    await alice.mouse.up();
    await colonne('En cours').locator('.fam-carte', { hasText: 'Refaire les passeports' }).waitFor();
    const { lotId } = await creer(compte.Alice, 'LOTS.CREER', { id: projetId, nom: 'Hébergement Kyoto', categorie: 'Hébergements', montant: 1200 });
    const hotels = (await creer(compte.Bruno, 'SUJETS.CREER', { id: projetId, titre: 'Quel hôtel à Kyoto ?', mode: 'unique', lotId, dateLimite: jour(6), quorum: 3 })).sujetId;
    const activites = (await creer(compte.Chloé, 'SUJETS.CREER', { id: projetId, titre: 'Quelles activités ?', mode: 'approbation', dateLimite: jour(9) })).sujetId;
    for (const [qui, sujet, titre, cout] of [
      ['Bruno', hotels, 'Hôtel de la gare', 980], ['Dany', hotels, 'Auberge familiale', 760],
      ['Chloé', activites, 'Parc des cerfs de Nara', 60], ['Dany', activites, 'Musée du manga', 45], ['Alice', activites, 'Cérémonie du thé', 120], ['Bruno', activites, 'Randonnée au Fushimi Inari', 0],
    ]) await creer(compte[qui], 'OPTIONS.PROPOSER', { id: sujet, titre, cout });

    const chloé = await ouvrir('Chloé', { width: 390, height: 844 });
    const dany = await ouvrir('Dany');
    const pages = { Alice: alice, Bruno: bruno, Chloé: chloé, Dany: dany };
    const votes = `/projets/${projetId}?onglet=votes`;
    await Promise.all(Object.values(pages).map(async (p) => { await aller(p, votes); await p.locator(`#sujet-${hotels} .fam-options`).waitFor(); }));
    await bouton(alice, 'Faire une proposition', alice.locator(`#sujet-${hotels}`)).click();
    await remplir(alice, { titre: 'Ryokan de Gion', cout: '1450', avantages: 'Bain chaud', precisions: true, jour: jour(105) });
    await valider(alice);

    // ---------- 4. Avis motivé et vote simultané des quatre membres ----------
    const option = (page, titre) => page.locator(`#sujet-${hotels} .fam-options > li`, { hasText: titre });
    await option(chloé, 'Ryokan de Gion').waitFor();
    await bouton(chloé, 'Ajouter un mot', option(chloé, 'Ryokan de Gion')).click();
    await remplir(chloé, { position: 'coup_de_coeur', commentaire: 'On dormirait sur des futons !' });
    await valider(chloé);
    await option(dany, 'On dormirait sur des futons !').waitFor();
    assert.equal(await dany.getByRole('button', { name: 'Prendre la décision' }).count(), 0, 'un enfant ne décide pas');
    const choix = { Alice: 'Ryokan de Gion', Bruno: 'Hôtel de la gare', Chloé: 'Ryokan de Gion', Dany: 'Ryokan de Gion' };
    await Promise.all(Object.entries(choix).map(async ([nom, titre]) => {
      await bouton(pages[nom], 'Je choisis', option(pages[nom], titre)).click();
      await bouton(pages[nom], 'Ton choix', option(pages[nom], titre)).waitFor();
    }));
    for (const page of Object.values(pages)) await page.locator(`#sujet-${hotels}`, { hasText: '4 sur 4 votes' }).waitFor();

    // ---------- 5. L'arbitrage : l'effet se lit, puis l'hôtel devient le budget du lot ----------
    await bouton(alice, 'Prendre la décision', alice.locator(`#sujet-${hotels}`)).click();
    await alice.locator('.fam-effets tbody tr').first().waitFor();
    assert.match(lisible(await alice.locator('.fam-effets').innerText()), /1 200,00 € 1 450,00 €/, 'le lot passe de 1 200 à 1 450 €');
    await remplir(alice, { conclusion: 'Le ryokan, pour les futons' });
    await valider(alice);
    await dany.getByText('Le ryokan, pour les futons').waitFor();
    const projet = async () => (await lire(compte.Alice, 'PROJETS.LIRE', { id: projetId })).projet.chiffres;
    assert.deepEqual((({ enveloppeCents, disponibleCents, regleCents }) => [enveloppeCents, disponibleCents, regleCents])(await projet()), [600000, 455000, 0]);

    // ---------- 6. Le règlement : payé une fois, compté une fois ----------
    await alice.getByRole('tab', { name: /^Finances/ }).click();
    await bouton(alice, 'Dépenser', alice.locator('tr', { hasText: 'Hébergement Kyoto' })).click();
    await remplir(alice, { libelle: 'Ryokan de Gion', montant: '1450', source: 'patrimoine', dejaRegle: true });
    await alice.locator('.fam-effets tbody tr').first().waitFor();
    await valider(alice);
    await alice.locator('tr', { hasText: 'Hébergement Kyoto' }).filter({ hasText: /1\s450,00\s€/ }).waitFor();
    const apres = await projet();
    assert.deepEqual([apres.disponibleCents, apres.regleCents, apres.nonRegleCents], [455000, 145000, 455000], 'l’hôtel payé ne se compte pas deux fois');

    // ---------- 7. Les droits : un enfant ne gère pas, un compte extérieur ne voit rien ----------
    await aller(dany, '/reglages');
    await dany.locator('famille-reglages-page h2').first().waitFor();
    assert.equal(await dany.getByRole('button', { name: /Ajouter un poste|Répartir/ }).count(), 0);
    await aller(dany, '/cloture');
    await dany.locator('famille-cloture-page').waitFor();
    assert.equal(await dany.getByRole('button', { name: /^(Clore|Régler$)/ }).count(), 0);
    await aller(dany, `/projets/${projetId}?onglet=finances`);
    await dany.getByText('Les montants restent entre parents').waitFor();
    assert.doesNotMatch(await dany.locator('famille-projet-entete, famille-projet-finances').allInnerTexts().then((t) => t.join(' ')), /€/, 'un enfant ne lit aucun montant du projet');
    const etranger = await ouvrir('Étranger');
    await aller(etranger, `/projets/${projetId}`);
    await bouton(etranger, 'Créer mon foyer').waitFor();
    assert.doesNotMatch(await etranger.locator('body').innerText(), /Japon|Les Martin/, 'un compte extérieur ne voit rien du foyer');

    // ---------- 8. Le récapitulatif à date et ses fichiers ----------
    await aller(alice, '/recapitulatif');
    await alice.getByRole('heading', { name: 'Où est parti l’argent' }).waitFor();
    for (const [nom, attendu] of [['Page à imprimer', /<!doctype html/i], ['Texte (Markdown)', /^# /m], ['Tableur (CSV)', /;/]]) {
      const [fichier] = await Promise.all([alice.waitForEvent('download'), bouton(alice, nom).click()]);
      const contenu = await readFile(await fichier.path(), 'utf8');
      assert.match(contenu, attendu, nom);
      assert.match(contenu, /Voyage au Japon en famille/, nom);
    }
    for (const page of ['', '/taches', '/votes', '/calendrier', '/bilans', '/patrimoine', '/objectifs']) {
      await aller(alice, page);
      await alice.locator('.astra-screen > :not(famille-lecture)').first().waitFor();
    }

    await parcoursEpargne({ page: alice, aller, bouton });

    assert.deepEqual(horsChub, [], `Appels hors CHUB : ${horsChub.join(', ')}`);
    assert.deepEqual(erreurs, []);
    assert.ok(PORTES.every((p) => passages[p] > 0), `les trois transports servent : ${JSON.stringify(passages)}`);
    console.log(`✓ Budget Famille, « Voyage au Japon » à quatre fenêtres : vote simultané, arbitrage à 1 450 €, règlement compté une fois, 0 appel hors CHUB (${Object.values(passages).join(' / ')}).`);
  } finally {
    await browser.close();
  }
}

/** L'argent du cycle : une charge régulière ajoutée puis arrêtée, et une dépense retrouvée du récapitulatif jusqu'à Mouvements. */
async function argentDuCycle({ alice, aller, bouton, remplir, valider, fenetre, activites }) {
  await aller(alice, '/budget');
  await bouton(alice, 'Ajouter une charge régulière').click();
  await remplir(alice, { libelle: 'Cours de piano', montant: '45', posteId: activites });
  await valider(alice);
  const sorties = alice.locator('famille-regulier[data-sens="depense"]');
  const ligne = sorties.locator('tbody tr', { hasText: 'Cours de piano' });
  await ligne.getByText(/45,00\s€/).first().waitFor();
  assert.match(lisible(await sorties.locator('tfoot').innerText()), /45,00 €/, 'le total des charges vient avec la nouvelle ligne');
  await ligne.locator('.fam-menu-bouton').click();
  await bouton(alice, 'Arrêter', ligne).click();
  await fenetre(alice).getByText('ne bouge pas').waitFor();
  await valider(alice);
  await bouton(alice, 'Annuler').click();
  await alice.getByText('L’échéance reprend comme avant.').waitFor();

  await aller(alice, '/recapitulatif');
  const courses = alice.locator('famille-depense-part', { hasText: 'Courses' }).first();
  await courses.locator('button').first().click();
  await courses.getByText('Courses de la semaine').waitFor();
  await courses.getByRole('link', { name: 'Voir dans Mouvements' }).click();
  await alice.waitForURL(/\/famille\/mouvements\?.*posteId=/);
  await alice.locator('famille-ligne', { hasText: 'Courses de la semaine' }).waitFor();
}

/** L'épargne de bout en bout : un objectif, une clôture à suivre, une photo gardée, puis deux photos comparées. */
async function parcoursEpargne({ page, aller, bouton }) {
  await aller(page, '/objectifs');
  await bouton(page, 'Créer un objectif').first().click();
  await page.locator('.fam-geste [name="nom"]').fill('Vélo neuf');
  await page.locator('.fam-geste [name="cible"]').fill('600');
  await page.locator('.fam-geste button[type="submit"]').click();
  await page.locator('famille-objectif-carte', { hasText: 'Vélo neuf' }).waitFor();

  await aller(page, '/cloture');
  for (const etape of ['verifier', 'regler', 'partager', 'epargner', 'clore']) await page.locator(`#etape-${etape}`).waitFor();
  await page.locator('famille-cloture-tete .fam-pas-a-pas').getByRole('button', { name: /Partager les comptes/ }).click();
  await page.locator('#etape-partager .fam-etape-contenu').waitFor();

  await aller(page, '/bilans');
  for (const titre of ['Avant les vacances', 'Après les vacances']) {
    await bouton(page, 'Garder une photo').first().click();
    await page.locator('.fam-geste [name="titre"]').fill(titre);
    await page.locator('.fam-geste button[type="submit"]').click();
    await page.locator('.fam-album button', { hasText: titre }).waitFor();
  }
  await page.locator('.fam-album button', { hasText: 'Après les vacances' }).click();
  await page.locator('.fam-album button', { hasText: 'Avant les vacances' }).click();
  await page.locator('.fam-comparaison-tete b').first().waitFor();
  assert.deepEqual(await page.locator('.fam-comparaison-tete b').allInnerTexts(), ['Avant les vacances', 'Après les vacances'], 'la plus ancienne photo d’abord');
}
