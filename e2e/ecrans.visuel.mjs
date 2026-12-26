// Contrôle visuel des écrans principaux : chaque page de Mon projet de vie, l'accueil sans profil et les pages denses de
// Réglages sont ouvertes sur ordinateur et sur téléphone, puis mesurées dans le navigateur. Lecture seule.
//   npm run build && npm run e2e:ecrans      E2E_SHOTS=<dossier> : garde aussi une capture de chaque écran.
// Le contrôle échoue si un écran :
//   - n'a pas exactement un titre principal, ou le colle au bord (page servie sans sa feuille de style) ;
//   - déborde en largeur, ou dépasse la hauteur admise ;
//   - montre une clé de texte, un trou non rempli ou une valeur technique ;
//   - coupe le texte d'un bouton ou d'un onglet, un mot dans un titre de colonne, ou fait déborder une cellule ;
//   - produit une erreur dans la page.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

const FORMATS = [
  { nom: 'ordinateur', viewport: { width: 1440, height: 1000 }, hauteur: 6000 },
  { nom: 'téléphone', viewport: { width: 390, height: 844 }, hauteur: 9000 },
];
const MPV = ['', 'previsions', 'budget', 'mouvements', 'calendrier', 'taches', 'projets', 'reglements', 'plafonds',
  'plafonds/postes', 'cloture', 'cloture/reglages', 'bilans', 'patrimoine', 'objectif', 'objectif/echeances'];

/** Mesures faites dans la page ; rend la liste des défauts, en clair. */
function mesurer({ hauteur, clesAdmises }) {
  const defauts = [];
  const visible = (e) => getComputedStyle(e).clipPath === 'none' && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getClientRects().length > 0;
  const extrait = (e) => e.textContent.replace(/\s+/g, ' ').trim().slice(0, 50);
  const titres = [...document.querySelectorAll('h1')].filter(visible);
  if (titres.length !== 1) defauts.push(`${titres.length} titre(s) principal(aux)`);
  const main = document.querySelector('main').getBoundingClientRect();
  if (titres[0] && titres[0].getBoundingClientRect().left - main.left < 8) defauts.push('titre collé au bord : feuille de style absente');
  const debord = document.documentElement.scrollWidth - innerWidth;
  if (debord > 0) defauts.push(`déborde de ${debord} px en largeur`);
  if (document.documentElement.scrollHeight > hauteur) defauts.push(`${document.documentElement.scrollHeight} px de haut (${hauteur} admis)`);
  const technique = document.querySelector('main').innerText
    .match(clesAdmises ? /\bundefined\b|\bNaN\b|\[object / : /\b(?:libelle|message)\.[a-z]+\.[\w.-]+|\{(?:terme|accord|nombre|valeur)[^}]*\}|\bundefined\b|\bNaN\b|\[object /i);
  if (technique) defauts.push(`texte technique affiché : ${technique[0]}`);
  for (const e of document.querySelectorAll('main :is(button, .btn, .astra-tabs a)')) {
    if (visible(e) && e.clientWidth > 2 && getComputedStyle(e).overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 2 && !e.title && extrait(e)) defauts.push(`texte coupé : « ${extrait(e)} »`);
  }
  // Une cellule dont le texte sort recouvre sa voisine.
  for (const e of document.querySelectorAll('main :is(td, tbody th)')) {
    if (visible(e) && extrait(e) && getComputedStyle(e).overflowX === 'visible' && e.scrollWidth > e.clientWidth + 4) defauts.push(`cellule qui déborde sur sa voisine : « ${extrait(e)} »`);
  }
  // Un titre de colonne peut passer à la ligne entre deux mots, jamais au milieu d'un mot.
  for (const th of document.querySelectorAll('main thead th')) {
    if (!visible(th) || !extrait(th) || th.querySelector('.visually-hidden, .astra-visually-hidden')) continue;
    const zone = document.createRange();
    zone.selectNodeContents(th);
    const lignes = new Set([...zone.getClientRects()].map((r) => Math.round(r.top))).size;
    if (lignes > extrait(th).split(/[\s-]+/).length) defauts.push(`mot coupé dans un titre de colonne : « ${extrait(th)} »`);
  }
  return [...new Set(defauts)];
}

export async function checkEcrans(site, chrome) {
  const profils = (await createChubClient({ base: site, catalogue: CHUB_CATALOGUE }).demande('CHUB.PROFILS.LISTER')).donnees;
  const foyer = profils.find((u) => u.label.startsWith('TEST PROJETS'));
  assert.ok(foyer, 'Foyer d’essai des projets absent');
  const dossier = process.env.E2E_SHOTS;
  if (dossier) mkdirSync(dossier, { recursive: true });
const ecrans = [
    { chemin: '/mon-projet-de-vie', nom: 'choix du profil', sansProfil: true },
    ...MPV.map((slug) => ({ chemin: `/mon-projet-de-vie${slug ? '/' + slug : ''}`, nom: slug || 'Mon quotidien' })),
    { chemin: '/financement', nom: 'Financement' },
    { chemin: '/famille', nom: 'Budget Famille' },
    { chemin: '/compte', nom: 'Mon compte' },
    { chemin: '/admin/chub-api', nom: 'Explorateur OpenAPI CHUB', clesAdmises: true },
    ...['ensemble', 'droits', 'rjsf-interfaces'].map((slug) => ({ chemin: `/reglages/${slug}`, nom: `Réglages ${slug}`, clesAdmises: true })),
  ];
  const themes = [
    { style: 'editorial', classe: 'editorial-style', chemin: '/mon-projet-de-vie', nom: 'Thème sombre · Mon quotidien' },
    { style: 'contraste', classe: 'contrast-style', chemin: '/financement', nom: 'Thème contraste · Financement' },
  ];
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  const echecs = [];
  try {
    await Promise.all(FORMATS.map(async ({ nom: format, viewport, hauteur }) => {
      for (const ecran of ecrans) {
        const context = await browser.newContext({ viewport, reducedMotion: 'reduce', locale: 'fr-FR', timezoneId: 'Europe/Paris' });
        if (!ecran.sansProfil) await context.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), foyer.id);
        const page = await context.newPage();
        const erreurs = [];
        page.on('pageerror', (e) => erreurs.push(`erreur dans la page : ${e.message.slice(0, 160)}`));
        await page.goto(site + ecran.chemin, { waitUntil: 'networkidle' });
        await page.locator('main h1').first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(300);
        const defauts = [...await page.evaluate(mesurer, { hauteur, clesAdmises: ecran.clesAdmises ?? false }), ...erreurs];
        echecs.push(...defauts.map((d) => `${ecran.nom} (${format}) : ${d}`));
        if (dossier) await page.screenshot({ path: join(dossier, `${viewport.width}-${ecran.nom.replace(/[^\p{L}\d]+/gu, '-')}.png`), fullPage: true });
        await context.close();
      }
    }));
    // Vérification multi-thèmes (sombre éditorial + haut contraste) : sélection réelle dans la coquille, classe active, texte distinct du fond, zéro débordement.
    for (const theme of themes) {
      const context = await browser.newContext({ viewport: FORMATS[0].viewport, reducedMotion: 'reduce', locale: 'fr-FR', timezoneId: 'Europe/Paris' });
      await context.addInitScript(({ style }) => {
        localStorage.setItem('rjs-forecast-appearance', style);
      }, { style: theme.style });
      const page = await context.newPage();
      const erreurs = [];
      page.on('pageerror', (e) => erreurs.push(`erreur dans la page : ${e.message.slice(0, 160)}`));
      await page.goto(site + theme.chemin, { waitUntil: 'networkidle' });
      await page.locator('main h1').first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      const defauts = [
        ...await page.evaluate(mesurer, { hauteur: FORMATS[0].hauteur, clesAdmises: false }),
        ...await page.evaluate((classe) => {
          const out = [];
          const shell = document.querySelector('.app-shell');
          if (!shell?.classList.contains(classe)) out.push(`classe thème absente : .${classe}`);
          const h1 = document.querySelector('main h1');
          if (h1 && shell) {
            const fg = getComputedStyle(h1).color;
            const bg = getComputedStyle(shell).backgroundColor;
            if (fg === bg) out.push(`texte titre illisible (color === backgroundColor : ${fg})`);
          }
          return out;
        }, theme.classe),
        ...erreurs,
      ];
      echecs.push(...defauts.map((d) => `${theme.nom} : ${d}`));
      await context.close();
    }
  } finally {
    await browser.close();
  }
  assert.deepEqual(echecs, [], `Contrôle visuel :\n  ${echecs.join('\n  ')}`);
  console.log(`✓ Contrôle visuel : ${ecrans.length} écrans (ordinateur + téléphone) et ${themes.length} thèmes vérifiés`);
}
