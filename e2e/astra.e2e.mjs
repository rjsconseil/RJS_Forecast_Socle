// Tests d'interface de BPM-Astra sur le site en marche (lecture seule : rien n'est enregistré).
// Pour chaque page du menu et ses écrans, à 1440 px et à 375 px : un seul onglet courant, les onglets de la section
// d'abord et toujours les mêmes, un onglet qui porte le nom de sa page, aucun débordement de côté, aucune erreur,
// aucune navigation répétée dans la boîte à outils. Puis les gestes : création en fenêtre sans quitter la page,
// menu « Nouveau » au clavier, onglets précédent / suivant.
//
//   npm run e2e:astra                      (site sur http://localhost:4300, premier profil qui a des données)
//   BPM_BASE_URL=… BPM_USER_ID=… BPM_SESSION_TOKEN=… CHROME_PATH=… npm run e2e:astra
//   E2E_APP=projets …                       (une seule application autonome : sa partie, sans les gestes du socle)
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';
import { inscriptions } from '../scripts/inscriptions.mjs';

const base = process.env.BPM_BASE_URL ?? 'http://localhost:4300';
const chrome = process.env.CHROME_PATH ?? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(existsSync);
assert(chrome, 'Navigateur introuvable : indiquez CHROME_PATH.');

// Les pages du socle dans Astra et leur section (même déclaration que le menu : web/src/app/astra/astra-parts.ts),
// puis celles des applications autonomes inscrites (web/src/app/sections/inscriptions.ts), après les pages du socle.
const PAGES = {
  quotidien: ['', 'mouvements', 'calendrier'],
  projets: ['projets', 'financement/enveloppes', 'taches'],
  budget: ['budget', 'plafonds', 'plafonds/postes'],
  patrimoine: ['patrimoine', 'objectif', 'objectif/echeances'],
  cycles: ['cloture', 'cloture/reglages', 'bilans'],
};
let MOBILE = ['', 'mouvements', 'projets', 'budget', 'objectif', 'cloture', 'bilans'];
const apps = await inscriptions();
for (const app of apps) {
  PAGES[app.section].push(...app.pages.map(p => p.slug));
  MOBILE.push(...app.pages.filter(p => p.mobile).map(p => p.slug));
}
// Une seule application (npm run e2e:app -- <clé>) : la partie qui l'accueille, à 1440 px, et ses pages à 375 px.
const only = process.env.E2E_APP ? apps.find(a => a.cle === process.env.E2E_APP) : null;
assert(!process.env.E2E_APP || only, `Application inconnue : ${process.env.E2E_APP} (inscrites : ${apps.map(a => a.cle).join(', ')})`);
if (only) {
  for (const part of Object.keys(PAGES)) if (part !== only.section) delete PAGES[part];
  MOBILE = only.pages.map(p => p.slug);
}

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const failures = [];
const check = (ok, message) => { if (!ok) failures.push(message); };
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  // Connexion exigée (SOCLE_AUTH=required) : un jeton de session fourni par BPM_SESSION_TOKEN.
  if (process.env.BPM_SESSION_TOKEN) await context.addCookies([{ name: 'rjs_session', value: process.env.BPM_SESSION_TOKEN, url: base }]);
  const chub = createChubClient({
    base,
    catalogue: CHUB_CATALOGUE,
    headers: process.env.BPM_SESSION_TOKEN ? { cookie: `rjs_session=${process.env.BPM_SESSION_TOKEN}` } : {},
  });
  const users = (await chub.demande('CHUB.PROFILS.LISTER')).donnees;
  const userId = process.env.BPM_USER_ID ?? (users.find(u => u.entryCount > 0) ?? users[0])?.id;
  assert(userId, 'Aucun profil sur ce site.');
  await context.addInitScript(id => localStorage.setItem('rjs.activeUserId', id), userId);
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(`${page.url()} : ${e.message}`));
  page.on('request', (r) => {
    const p = new URL(r.url()).pathname;
    if (p.startsWith('/api/') && !p.startsWith('/api/chub/')) errors.push(`Hors CHUB : ${r.method()} ${p}`);
  });

  const open = async (slug) => {
    await page.goto(base + '/bpm-astra' + (slug ? '/' + slug : ''), { waitUntil: 'networkidle' });
    await page.locator('astra-part .astra-tabs a.is-current').waitFor();
  };
  /** Ce que la page montre de son cadre : onglets, titre, débordement, navigations répétées. */
  const read = () => page.evaluate(() => {
    const visible = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
    const tabs = [...document.querySelectorAll('.astra-tabs a:not(.astra-tab-step)')].map(a => ({
      label: a.textContent.replace(/^\d+/, '').trim(), current: a.classList.contains('is-current'), other: a.classList.contains('is-other'),
    }));
    return {
      tabs,
      title: document.querySelector('.astra-titlebar h1')?.textContent.trim() ?? null,
      overflow: document.documentElement.scrollWidth - innerWidth,
      repeated: [...document.querySelectorAll('.astra-rail [data-astra-tab]')].filter(visible).length,
      // Un module « Autres actions » ou « Affiner » affiché sans aucune commande visible.
      emptyModules: [...document.querySelectorAll('.astra-rail-slot :is(.page-toolbar-actions, .page-toolbar-filters)')].filter(m => visible(m) && ![...m.querySelectorAll('a, button, input, select, textarea')].some(visible)).length,
      primary: [...document.querySelectorAll('.astra-bar-primary :is(a, button)')].filter(visible).map(e => e.textContent.trim()),
    };
  });

  // 1. Structure de chaque page, à 1440 px.
  const report = [];
  for (const [part, slugs] of Object.entries(PAGES)) {
    let ownTabs = null;
    for (const slug of slugs) {
      await open(slug);
      const v = await read();
      const where = `/${slug || '(accueil)'}`;
      const current = v.tabs.filter(t => t.current);
      check(current.length === 1, `${where} : ${current.length} onglet(s) courant(s)`);
      if (v.title) check(v.title.startsWith(current[0]?.label ?? '¤'), `${where} : l'onglet « ${current[0]?.label} » ne porte pas le nom de la page « ${v.title} »`);
      const own = v.tabs.filter(t => !t.other).map(t => t.label);
      const firstOther = v.tabs.findIndex(t => t.other);
      check(firstOther === -1 || v.tabs.slice(firstOther).every(t => t.other), `${where} : les onglets de la section ne sont pas en tête`);
      ownTabs ??= own;
      check(JSON.stringify(own) === JSON.stringify(ownTabs), `${where} : onglets de « ${part} » différents (${own.join(', ')})`);
      check(v.overflow <= 1, `${where} : débordement de côté de ${v.overflow}px`);
      check(v.emptyModules === 0, `${where} : ${v.emptyModules} module(s) vide(s) dans la boîte à outils`);
      check(v.repeated === 0, `${where} : ${v.repeated} lien(s) de la boîte à outils répètent un onglet`);
      report.push(`${where.padEnd(24)} ${String(v.tabs.length).padStart(2)} onglets · action principale : ${v.primary.join(' / ') || '—'}`);
    }
  }

  // 2. Écran étroit : aucun débordement, l'onglet courant reste visible.
  await page.setViewportSize({ width: 375, height: 812 });
  for (const slug of MOBILE) {
    await open(slug);
    const r = await page.evaluate(() => {
      const nav = document.querySelector('.astra-tabs').getBoundingClientRect();
      const cur = document.querySelector('.astra-tabs a.is-current').getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth - innerWidth, visible: cur.left >= nav.left - 1 && cur.right <= nav.right + 1 };
    });
    check(r.overflow <= 1, `/${slug} à 375px : débordement de ${r.overflow}px`);
    check(r.visible, `/${slug} à 375px : l'onglet courant est hors de la barre`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  // 3. Gestes du socle : créer en fenêtre sans quitter la page, puis fermer sans rien enregistrer.
  if (!only) {
    await open('');
    const home = page.url();
    const primary = page.locator('.astra-bar-primary :is(a, button)').first();
    if (/Saisir une dépense/.test(await primary.textContent())) {
      await primary.click();
      await page.locator('dialog[open], .modal, [role="dialog"]').first().waitFor();
      check(page.url() === home, 'Accueil : « Saisir une dépense » a quitté la page au lieu d’ouvrir la fenêtre');
      await page.keyboard.press('Escape');
    }
    // « + » ouvre le menu Nouveau ; Échap le referme.
    await page.locator('dialog[open], [role="dialog"]').first().waitFor({ state: 'detached' }).catch(() => {});
    await page.evaluate(() => (document.activeElement)?.blur?.());
    await page.keyboard.press('+');
    // Le menu se dessine au rendu suivant : on l'attend un court instant.
    const menuOpened = await page.locator('.astra-new-menu').waitFor({ timeout: 3000 }).then(() => true, () => false);
    check(menuOpened, 'Touche + : le menu « Nouveau » ne s’ouvre pas');
    await page.keyboard.press('Escape');
    // Menu latéral : sous la page ouverte, ses seules pages secondaires (pas celles des autres sections).
    await open('cloture/reglages');
    const subs = await page.evaluate(() => [...document.querySelectorAll('.astra-nav-sub a')].map(a => a.textContent.trim() + (a.getAttribute('aria-current') === 'page' ? '*' : '')));
    check(JSON.stringify(subs) === JSON.stringify(['Ancrage du cycle*']), `Menu latéral sous « Clôture du cycle » : ${subs.join(', ')}`);
    // Menu latéral : chaque lien de page porte son pictogramme (y compris les pages des applications inscrites).
    const bare = await page.evaluate(() => [...document.querySelectorAll('.astra-nav a[data-navigation-level="page"]')]
      .filter(a => { const icon = a.querySelector('[data-astra-icon]'); return !icon || ['none', 'normal', '""'].includes(getComputedStyle(icon, '::before').content); })
      .map(a => a.textContent.trim()));
    check(!bare.length, `Menu latéral : lien(s) sans pictogramme : ${bare.join(', ')}`);
    // Section Réglages : sous « Tous les modules », un groupe du menu avec ses cinq pages ; chaque page a le cadre du site
    // (bandeau, barre de titre, onglets, bande de chiffres, colonne d'outils), en gris.
    const reglages = page.locator('.astra-nav-reglages a');
    const reglagesLabels = (await reglages.allTextContents()).map(t => t.trim());
    check(JSON.stringify(reglagesLabels) === JSON.stringify(['Vue d’ensemble', 'Calculs', 'Écriture', 'Règles et paramètres', 'Contrôle', 'RJSF TM']), `Menu latéral : section Réglages « ${reglagesLabels.join(', ')} »`);
    // On entre par la Vue d'ensemble : la carte des pages du site et de leurs réglages.
    await reglages.first().click();
    await page.waitForURL('**/reglages/ensemble');
    await page.locator('astra-reglages-ensemble .astra-ensemble-table tbody tr').first().waitFor();
    check(await page.locator('astra-reglages-ensemble .astra-ensemble-section').count() >= 5, 'Vue d’ensemble : pages du site par section absentes');
    await reglages.nth(1).click();
    await page.waitForURL('**/reglages/calculs');
    await page.locator('astra-reglages h1').waitFor();
    check(await page.locator('astra-reglages h1').textContent() === 'Formules', 'Réglages : titre de la page absent');
    check(await page.locator('astra-reglages .astra-part-band').count() === 1, 'Réglages : bandeau de section absent');
    check(await page.locator('astra-reglages .astra-tabs a:not(.astra-tab-step)').count() === 24, 'Réglages : six onglets et les pages des onglets Calculs, Écriture, Règles et paramètres, Contrôle et RJSF TM attendus');
    check(await page.locator('astra-reglages .astra-tabs .astra-tabs-categorie').textContent().then((t) => t.trim()) === 'Fonctionnalités transverses', 'Réglages : catégorie des fonctionnalités transverses absente');
    check(await page.locator('.astra-nav').count() >= 1, 'Réglages : le menu latéral de BPM-Astra a disparu');
    const grey = await page.evaluate(() => getComputedStyle(document.querySelector('astra-reglages')).getPropertyValue('--astra-iris').trim());
    check(grey === '#5d6574', `Réglages : teinte ${grey} au lieu du gris`);
    await page.locator('astra-reglages .astra-calculs-table tbody tr[data-reglage]').first().waitFor();
    check(await page.locator('astra-reglages .astra-kpis .astra-kpi').count() >= 4, 'Réglages : bande de chiffres absente');
    check(await page.locator('astra-reglages .astra-rail [data-mod="refine"] #calculs-recherche').count() === 1, 'Réglages : la recherche n’est pas dans la colonne d’outils');
    check(await page.locator('astra-reglages .astra-tabs a[aria-current="page"]').textContent().then(t => t.trim()) === 'Formules', 'Calculs › Formules : page courante absente');
    check(await page.locator('astra-reglages .astra-calculs-decoupage li').count() === 4, 'Calculs : la bande des parties est absente');
    // L'ancienne page Réglage du site est retirée : son adresse mène à la page de Réglages qui l'a reprise.
    await page.goto(base + '/bpm-astra/reglage-du-site/calculs', { waitUntil: 'networkidle' });
    await page.waitForURL('**/reglages/calculs');
    check(await page.locator('astra-reglage').count() === 0, 'Ancienne page Réglage du site : encore servie');
    // Formats et listes : une page, deux colonnes côte à côte ; l'ancienne adresse des listes y mène.
    await page.goto(base + '/bpm-astra/reglages/listes', { waitUntil: 'networkidle' });
    await page.waitForURL('**/reglages/formats');
    await page.locator('astra-reglages-formats astra-listes-standard .astra-poste').first().waitFor();
    const cols = await page.locator('astra-reglages-formats .astra-reglages-colonne').evaluateAll(els => els.map(e => e.getBoundingClientRect()));
    check(cols.length === 2 && Math.abs(cols[0].top - cols[1].top) < 2 && cols[1].left > cols[0].right, 'Formats et listes : les deux colonnes ne sont pas côte à côte');
    // Listes système : les 19 listes du code, sous les formats, chacune avec ses libellés.
    await page.locator('astra-listes-systeme [data-liste]').first().waitFor();
    check(await page.locator('astra-listes-systeme [data-liste]:not([data-liste^="aa."])').count() === 22, 'Formats et listes : 22 listes système du socle attendues (les listes des applications s’y ajoutent)');
    check(await page.locator('[data-liste="taches.statut"]', { hasText: 'À faire · À prioriser · En cours · Terminée' }).count() === 1, 'Listes système : statuts des tâches illisibles');
    await page.goto(base + '/bpm-astra/reglages/parametres', { waitUntil: 'networkidle' });
    await page.locator('astra-parametres-du-site .astra-reglages-colonne').first().waitFor();
    check(await page.locator('astra-parametres-du-site .astra-reglages-colonne').count() === 2, 'Paramètres du site : deux colonnes attendues');
    check(await page.locator('astra-parametres-du-site', { hasText: 'Présentation de la navigation' }).count() === 1, 'Paramètres du site : navigation absente');
    check(await page.locator('astra-parametres-du-site [aria-label="Niveaux des jauges"] .astra-param-niveau').count() === 5, 'Paramètres du site : niveaux des jauges absents (Seuils et règles)');
    check(await page.locator('astra-parametres-du-site .astra-param-couleur input[type="color"]').count() === 16, 'Paramètres du site : couleurs (signaux, jauges, sections, calendrier) absentes');
    check(await page.locator('astra-parametres-du-site .astra-palette-couleur input[type="color"]').count() > 100, 'Paramètres du site : palette du site absente');
    // Vocabulaire : les mots du site à gauche, les verbes des boutons à droite, côte à côte.
    await page.goto(base + '/bpm-astra/reglages/vocabulaire', { waitUntil: 'networkidle' });
    await page.locator('astra-reglages-vocabulaire [data-mot="Poste"]').waitFor();
    const vocCols = await page.locator('astra-reglages-vocabulaire .astra-reglages-colonne').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    check(vocCols.length === 2 && vocCols[0] === vocCols[1], `Vocabulaire : deux colonnes côte à côte attendues (${vocCols.join(', ')})`);
    check(await page.locator('astra-reglages-vocabulaire [data-verbe="Ouvrir"]').count() === 1, 'Vocabulaire : verbe « Ouvrir » absent');
    // Historique : un point de restauration se crée et apparaît dans la liste ; le journal des réglages est affiché.
    await page.goto(base + '/bpm-astra/reglages/historique', { waitUntil: 'networkidle' });
    await page.locator('astra-reglages-historique .astra-historique-journal').waitFor();
    await page.fill('#point-nom', 'Point e2e');
    await page.getByRole('button', { name: 'Créer le point' }).click();
    await page.locator('.astra-historique-point', { hasText: 'Point e2e' }).waitFor();
    check(await page.locator('.astra-historique-point', { hasText: 'Point e2e' }).getByRole('button', { name: 'Restaurer ce point' }).isDisabled(), 'Historique : un point identique aux réglages actuels propose une restauration');
    check(await page.locator('astra-reglages-historique .astra-historique-table tbody tr').count() >= 1, 'Historique : journal des réglages vide');
    await page.goto(base + '/bpm-astra/reglages/calculs', { waitUntil: 'networkidle' });
    // Une ligne par calcul ; la fiche du calcul s'ouvre sous sa ligne. L'adresse ?cle= ouvre directement la fiche visée.
    await page.locator('.astra-calculs-table tbody tr[data-reglage]').first().waitFor();
    const calculs = await page.locator('.astra-calculs-table tbody tr[data-reglage]').count();
    check(calculs >= 2, `Calculs de base : ${calculs} calcul(s) affiché(s)`);
    check(await page.locator('astra-calcul-de-base').count() === 0, 'Calculs de base : des fiches sont ouvertes d’emblée');
    const cle = await page.locator('.astra-calculs-table tbody tr[data-reglage]').first().getAttribute('data-reglage');
    await page.goto(base + '/bpm-astra/reglages/calculs?cle=' + encodeURIComponent(cle), { waitUntil: 'networkidle' });
    await page.locator('.astra-calculs-fiche astra-calcul-de-base').waitFor();
    check(await page.locator(`.astra-calculs-table tr.is-cible[data-reglage="${cle}"]`).count() === 1, 'Calculs de base : le calcul visé par l’adresse n’est pas mis en évidence');
    const first = page.locator('astra-calcul-de-base').first();
    check(/Nom technique \S+/.test(await first.locator('.astra-calcul-tech').textContent()), 'Calculs de base : nom technique absent');
    check(await first.locator('.astra-calcul-uses li').count() >= 2, 'Calculs de base : pages et reprises du calcul absentes');
    await first.locator('details.astra-calcul-trace summary').click();
    check(await first.locator('app-calc-trace .ct-formula').count() === 1, 'Calculs de base : formule absente');
    // Tous les calculs y sont, chacun avec son nombre d'occurrences ; ses pages sont en replié, la recherche filtre la liste.
    check(/\d+ occurrences?|Aucune occurrence/.test(await first.locator('details.astra-calcul-where summary').textContent()), 'Calculs de base : nombre d’occurrences absent');
    check(!(await first.locator('details.astra-calcul-where').evaluate(d => d.open)), 'Calculs de base : pages des occurrences dépliées d’emblée');
    check(await page.locator('.astra-calculs-table tbody tr[data-reglage]').count() >= 20, 'Calculs de base : des calculs manquent dans la liste');
    await page.locator('#calculs-recherche').fill('zzz-introuvable');
    check(await page.locator('astra-calcul-de-base').count() === 0, 'Calculs de base : la recherche ne filtre pas');
    await page.locator('#calculs-recherche').fill('');
    // Calculs › Champs calculés et Calculs › Contrôle des écrans : relevés dans les sources du site, chacun sa page.
    await page.goto(base + '/bpm-astra/reglages/calculs-champs', { waitUntil: 'networkidle' });
    await page.locator('table[aria-label="Dictionnaire des champs"] tbody tr').first().waitFor();
    check(await page.locator('table[aria-label="Dictionnaire des champs"] tbody tr').count() >= 100, 'Champs calculés : dictionnaire des champs absent');
    check(await page.locator('table[aria-label="Dictionnaire des champs"] tr[data-state="warning"]').count() === 0, 'Champs calculés : un champ affiché sans nom ou sans source');
    // Calculs › Champs saisis : chaque entrée demandée à l'utilisateur, ses valeurs possibles et ses pages.
    await page.goto(base + '/bpm-astra/reglages/calculs-saisis', { waitUntil: 'networkidle' });
    await page.locator('table[aria-label="Champs saisis"] tbody tr').first().waitFor();
    check(await page.locator('table[aria-label="Champs saisis"] tbody tr').count() >= 40, 'Champs saisis : entrées absentes');
    check(await page.locator('table[aria-label="Champs saisis"] .astra-saisie-pages a').count() >= 10, 'Champs saisis : pages de saisie absentes');
    check(await page.locator('table[aria-label="Champs saisis"] tr[data-champ="amount"] .astra-saisie-lien').count() === 1, 'Champs saisis : le montant n’est pas relié au champ calculé');
    await page.goto(base + '/bpm-astra/reglages/calculs-ecrans', { waitUntil: 'networkidle' });
    await page.locator('table[aria-label="Contrôle des écrans"] tbody tr').first().waitFor();
    check(await page.locator('table[aria-label="Contrôle des écrans"] tbody tr').count() >= 20, 'Contrôle des écrans : incomplet');
    check(/\d+(,\d)?\s?%/.test(await page.locator('.astra-kpi', { hasText: 'Conformité des écrans' }).locator('strong').textContent()), 'Contrôle des écrans : conformité absente');
    await page.locator('#ecrans-recherche').fill('zzz-introuvable');
    check(await page.locator('table[aria-label="Contrôle des écrans"]').count() === 0, 'Contrôle des écrans : la recherche ne filtre pas');
    await page.goto(base + '/bpm-astra/reglages/calculs', { waitUntil: 'networkidle' });
    // Budget récurrent : les colonnes du tableau des entrées tombent pile sous celles des charges
    // (sur le premier profil qui a des entrées ET des charges récurrentes, dans un onglet à part).
    let aligned = null;
    for (const u of users) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      if (process.env.BPM_SESSION_TOKEN) await ctx.addCookies([{ name: 'rjs_session', value: process.env.BPM_SESSION_TOKEN, url: base }]);
      await ctx.addInitScript(id => localStorage.setItem('rjs.activeUserId', id), u.id);
      const p = await ctx.newPage();
      await p.goto(base + '/bpm-astra/budget', { waitUntil: 'networkidle' });
      await p.locator('.bt-read').waitFor().catch(() => {});
      const cols = await p.evaluate(() => [...document.querySelectorAll('.bt-group .bt-table thead tr')]
        .map(tr => [...tr.children].map(th => { const r = th.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; })));
      await ctx.close();
      if (cols.length === 2) { aligned = cols; break; }
    }
    check(aligned, 'Budget récurrent : aucun profil avec entrées et charges récurrentes pour comparer les colonnes');
    if (aligned) check(JSON.stringify(aligned[0]) === JSON.stringify(aligned[1]), `Budget récurrent : colonnes des entrées ${JSON.stringify(aligned[0])} ≠ charges ${JSON.stringify(aligned[1])}`);
    // Mouvements : un seul bouton « Tout déplier / Tout replier », même taille et même place dans les deux états.
    let disclosure = null;
    for (const u of users) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      if (process.env.BPM_SESSION_TOKEN) await ctx.addCookies([{ name: 'rjs_session', value: process.env.BPM_SESSION_TOKEN, url: base }]);
      await ctx.addInitScript(id => localStorage.setItem('rjs.activeUserId', id), u.id);
      const p = await ctx.newPage();
      await p.goto(base + '/bpm-astra/mouvements', { waitUntil: 'networkidle' });
      const button = p.locator('button.register-disclosures');
      if (await button.count() === 1) {
        const state = () => p.evaluate(() => {
          const b = document.querySelector('button.register-disclosures'), r = b.getBoundingClientRect();
          const groups = document.querySelectorAll('details.expense-group');
          return { box: [r.left, r.top, r.width, r.height].map(Math.round), label: b.querySelector('span:not([aria-hidden="true"])')?.textContent.trim(), open: document.querySelectorAll('details.expense-group[open]').length, total: groups.length };
        });
        const before = await state();
        await button.click();
        await p.waitForFunction(() => document.querySelector('button.register-disclosures')?.dataset.state === 'open');
        disclosure = [before, await state()];
      }
      await ctx.close();
      if (disclosure) break;
    }
    check(disclosure, 'Mouvements : aucun profil avec le bouton « Tout déplier »');
    if (disclosure) {
      const [closed, opened] = disclosure;
      check(closed.label === 'Tout déplier' && closed.open === 0, `Mouvements : à l'arrivée ${JSON.stringify(closed)}`);
      check(opened.label === 'Tout replier' && opened.open === opened.total, `Mouvements : après clic ${JSON.stringify(opened)}`);
      check(JSON.stringify(closed.box) === JSON.stringify(opened.box), `Mouvements : le bouton bouge ${JSON.stringify(closed.box)} → ${JSON.stringify(opened.box)}`);
    }
    // Flèche « suivant » des onglets : mène à l'onglet suivant.
    await open('cloture');
    await page.locator('.astra-tabs .astra-tab-step').last().click();
    await page.waitForURL(/\/bpm-astra\/bilans(\?|$)/);
    // L'étape « Vérifier le compte » est retirée : son ancienne adresse ramène à la clôture du cycle.
    await open('cloture/compte');
    await page.waitForURL(/\/bpm-astra\/cloture(\?|$)/);
  }

  check(!errors.length, `Erreurs dans la page :\n  ${errors.join('\n  ')}`);
  console.log(report.join('\n'));
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(`\n✗ ${failures.length} écart(s) :\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(only ? `\n✓ Application ${only.cle} dans BPM-Astra : structure et écran étroit conformes.` : '\n✓ BPM-Astra : structure, écran étroit et gestes conformes.');
