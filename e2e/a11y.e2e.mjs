// Audit automatisé d'accessibilité (a11y), de stabilité géométrique (desktop + mobile), de navigation clavier,
// de contraste WCAG AA clair/sombre et de conformité PWA (Lot 3C).
//   npm run build && npm run e2e:a11y
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createChubClient } from '../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

const FORMATS = [
  { nom: 'ordinateur', viewport: { width: 1440, height: 900 } },
  { nom: 'téléphone', viewport: { width: 390, height: 844 } },
];

/** Analyse a11y + stabilité géométrique exécutée dans le navigateur sur une page chargée. */
function auditerPage({ estMobile, groupe }) {
  const defauts = [];
  const visible = (e) => {
    if (!e || e.closest('[hidden], [aria-hidden="true"]')) return false;
    const st = getComputedStyle(e);
    if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0 || st.clipPath !== 'none') return false;
    const r = e.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const nomAccessible = (el) => {
    const aria = el.getAttribute('aria-label')?.trim();
    if (aria) return aria;
    const labelledBy = el.getAttribute('aria-labelledby')?.trim();
    if (labelledBy) {
      const txt = labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent?.trim() ?? '').join(' ').trim();
      if (txt) return txt;
    }
    const title = el.getAttribute('title')?.trim();
    if (title) return title;
    if (el.id) {
      const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (lbl?.textContent?.trim()) return lbl.textContent.trim();
    }
    const parentLabel = el.closest('label');
    if (parentLabel?.textContent?.trim()) return parentLabel.textContent.trim();
    if (el.matches('input, textarea, select')) {
      const ph = el.getAttribute('placeholder')?.trim();
      if (ph) return ''; // placeholder seul ne suffit pas comme label accessible
      return '';
    }
    const imgAlt = el.querySelector('img[alt]')?.getAttribute('alt')?.trim();
    if (imgAlt) return imgAlt;
    const svgAria = el.querySelector('svg[aria-label]')?.getAttribute('aria-label')?.trim();
    if (svgAria) return svgAria;
    return el.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  };

  // 1. Hiérarchie des titres : un unique h1 visible non vide, aucun titre visible vide.
  const h1s = [...document.querySelectorAll('h1')].filter(visible);
  if (h1s.length !== 1) defauts.push(`${h1s.length} titre(s) h1 visible(s) (attendu : 1)`);
  for (const h of [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter(visible)) {
    if (!h.textContent?.replace(/\s+/g, ' ').trim()) defauts.push(`titre <${h.tagName.toLowerCase()}> vide`);
  }

  // 2. Landmarks ARIA : <main> visible, <nav> nommés.
  const main = document.querySelector('main');
  if (!main || !visible(main)) {
    defauts.push('landmark <main> absent ou masqué');
  } else {
    const mr = main.getBoundingClientRect();
    if (mr.width < 200 || mr.height < 100) defauts.push(`landmark <main> écrasé (${Math.round(mr.width)}×${Math.round(mr.height)} px)`);
  }
  for (const nav of [...document.querySelectorAll('nav')].filter(visible)) {
    if (!nav.getAttribute('aria-label')?.trim() && !nav.getAttribute('aria-labelledby')?.trim() && !nav.getAttribute('title')?.trim()) {
      defauts.push(`landmark <nav class="${nav.className || '(sans classe)'}"> sans aria-label`);
    }
  }

  // 3. Labels associés à 100 % des champs visibles et noms accessibles sur 100 % des boutons / liens visibles.
  for (const champ of [...document.querySelectorAll('input:not([type="hidden"]), select, textarea')].filter(visible)) {
    if (!nomAccessible(champ)) {
      defauts.push(`champ sans label accessible : <${champ.tagName.toLowerCase()} name="${champ.getAttribute('name') ?? ''}" id="${champ.id ?? ''}">`);
    }
  }
  for (const act of [...document.querySelectorAll('button, a[href]')].filter(visible)) {
    if (!nomAccessible(act)) {
      defauts.push(`contrôle sans nom accessible : <${act.tagName.toLowerCase()} class="${act.className || ''}">`);
    }
  }

  // 4. Stabilité géométrique : 0 débordement horizontal, h1 dans la largeur visible.
  const debord = document.documentElement.scrollWidth - window.innerWidth;
  if (debord > 0) defauts.push(`débordement horizontal de ${debord} px`);
  if (h1s[0]) {
    const hr = h1s[0].getBoundingClientRect();
    if (hr.right > window.innerWidth + 2 || hr.left < -2) {
      defauts.push(`h1 hors fenêtre (${Math.round(hr.left)}..${Math.round(hr.right)} / ${window.innerWidth} px)`);
    }
  }

  // 5. Ergonomie mobile (390 px) : barre rapide présente avec zones tactiles >= 44×44 px.
  if (estMobile && (groupe === 'mpv' || groupe === 'famille')) {
    const selecteur = groupe === 'mpv' ? '.mpv-mobile-quickbar' : '.fam-mobile-quickbar';
    const barre = document.querySelector(selecteur);
    if (!barre || !visible(barre)) {
      defauts.push(`barre mobile ${selecteur} absente sur téléphone`);
    } else {
      const items = [...barre.querySelectorAll(`${selecteur}-item`)];
      if (items.length < 3) defauts.push(`${selecteur} contient seulement ${items.length} action(s)`);
      for (const item of items) {
        const r = item.getBoundingClientRect();
        if (r.width < 44 || r.height < 44) {
          defauts.push(`zone tactile trop petite (${Math.round(r.width)}×${Math.round(r.height)} px < 44 px) : « ${item.textContent?.trim()} »`);
        }
      }
    }
  }

  return [...new Set(defauts)];
}

/** Mesure le contraste WCAG 2.1 des jetons principaux en mode clair et sombre dans Chromium. */
function mesurerContrastes() {
  const parseRgb = (s) => {
    const m = /rgba?\((\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)/.exec(s);
    if (!m) return null;
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  };
  const lum = ([r, g, b]) => {
    const lin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  };
  const ratio = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const resoudre = (varFg, varBg) => {
    const sonde = document.createElement('span');
    sonde.style.cssText = `position:fixed;left:-9999px;color:var(${varFg});background-color:var(${varBg});`;
    document.body.append(sonde);
    const st = getComputedStyle(sonde);
    const fg = parseRgb(st.color);
    const bg = parseRgb(st.backgroundColor);
    sonde.remove();
    return fg && bg ? ratio(fg, bg) : null;
  };
  const paires = [
    { nom: '--ink sur --surface', fg: '--ink', bg: '--surface', min: 4.5 },
    { nom: '--ink sur --app-canvas', fg: '--ink', bg: '--app-canvas', min: 4.5 },
    { nom: '--ink-soft sur --surface', fg: '--ink-soft', bg: '--surface', min: 4.5 },
    { nom: '--muted sur --surface', fg: '--muted', bg: '--surface', min: 4.5 },
  ];
  const resultats = [];
  for (const theme of ['light', 'dark']) {
    document.documentElement.dataset.theme = theme;
    for (const p of paires) {
      const r = resoudre(p.fg, p.bg);
      resultats.push({ theme, nom: p.nom, ratio: r ? +r.toFixed(2) : null, min: p.min });
    }
  }
  return resultats;
}

export async function checkA11y(site, chrome) {
  // 0. Contrôle PWA : manifeste et Service Worker statique servis avec les bons en-têtes.
  const manifestRes = await fetch(`${site}/manifest.webmanifest`);
  assert.equal(manifestRes.status, 200, 'manifest.webmanifest doit répondre 200');
  const manifest = await manifestRes.json();
  assert.equal(manifest.display, 'standalone', 'manifest.display doit être standalone');
  assert.equal(manifest.start_url, '/forecast', 'manifest.start_url doit pointer vers /forecast');
  assert.ok((manifest.shortcuts?.length ?? 0) >= 3, 'manifest doit déclarer au moins 3 raccourcis');
  assert.ok((manifest.icons?.length ?? 0) >= 2, 'manifest doit déclarer au moins 2 icônes');

  const swRes = await fetch(`${site}/sw.js`);
  assert.equal(swRes.status, 200, 'sw.js doit répondre 200');
  assert.match(swRes.headers.get('cache-control') ?? '', /no-cache/i, 'sw.js doit être servi en no-cache');
  const swText = await swRes.text();
  assert.ok(swText.includes("url.pathname.startsWith('/api/')"), 'sw.js ne doit jamais mettre en cache /api/*');
  assert.ok(swText.includes('immutable'), 'sw.js ne doit garder un fichier hashé que si le serveur le dit immutable (sinon page blanche en développement)');

  // Préparation des deux utilisateurs de contrôle (MPV/Financement/Admin sur TEST PROJETS, Famille sur un foyer dédié).
  const chub = createChubClient({ base: site, catalogue: CHUB_CATALOGUE });
  const profils = (await chub.demande('CHUB.PROFILS.LISTER')).donnees;
  const foyerMpv = profils.find((u) => u.label.startsWith('TEST PROJETS')) ?? profils[0];
  assert.ok(foyerMpv, 'Profil de recette MPV absent');

  let seq = 0;
  const cle = () => `e2e-a11y-${Date.now()}-${(seq += 1)}`;
  const envoyer = async (userId, demande, entree = {}, contexte = {}) => {
    const r = await chub.demande(demande, { userId, entree, contexte });
    assert.ok(r.status < 400, `${demande} : ${JSON.stringify(r.body ?? r).slice(0, 300)}`);
    return r.donnees;
  };
  const aliceId = (await envoyer(undefined, 'CHUB.PROFILS.CREER', { label: 'Alice A11y', userType: 'individuel', openingStock: 0 }, { requestKey: cle() })).userId;
  await envoyer(aliceId, 'CHUB.FAMILLE.FOYER.CREER', {
    nom: 'Foyer A11y', demarrage: '2026-11-01', ancrage: 1, cle: 'parts_egales', argentDePoche: false,
    pilote: { nom: 'Alice', revenuMensuel: 3000 },
  }, { requestKey: cle() });
  const { projetId } = await envoyer(aliceId, 'CHUB.FAMILLE.PROJETS.CREER', {
    titre: 'Voyage Kyoto A11y', gabarit: 'voyage', enveloppeCycle: 1000, enveloppePatrimoine: 2000,
  }, { requestKey: cle() });
  const { sujetId } = await envoyer(aliceId, 'CHUB.FAMILLE.SUJETS.CREER', {
    id: projetId, titre: 'Choix hôtel A11y', mode: 'unique',
  }, { requestKey: cle() });
  await envoyer(aliceId, 'CHUB.FAMILLE.OPTIONS.PROPOSER', {
    id: sujetId, titre: 'Ryokan A11y', cout: 800,
  }, { requestKey: cle() });

  const ecrans = [
    // Mon projet de vie
    { chemin: '/mon-projet-de-vie', nom: 'MPV · Quotidien', userId: foyerMpv.id, groupe: 'mpv' },
    { chemin: '/mon-projet-de-vie/mouvements', nom: 'MPV · Mouvements', userId: foyerMpv.id, groupe: 'mpv' },
    { chemin: '/mon-projet-de-vie/patrimoine', nom: 'MPV · Patrimoine', userId: foyerMpv.id, groupe: 'mpv' },
    { chemin: '/mon-projet-de-vie/projets', nom: 'MPV · Projets', userId: foyerMpv.id, groupe: 'mpv' },
    { chemin: '/mon-projet-de-vie/cloture', nom: 'MPV · Clôture', userId: foyerMpv.id, groupe: 'mpv' },
    { chemin: '/mon-projet-de-vie/bilans', nom: 'MPV · Bilans', userId: foyerMpv.id, groupe: 'mpv' },
    // Budget Famille
    { chemin: '/famille', nom: 'Famille · Accueil', userId: aliceId, groupe: 'famille' },
    { chemin: '/famille/projets', nom: 'Famille · Projets', userId: aliceId, groupe: 'famille' },
    { chemin: '/famille/votes', nom: 'Famille · Votes', userId: aliceId, groupe: 'famille' },
    { chemin: '/famille/recapitulatif', nom: 'Famille · Récapitulatif', userId: aliceId, groupe: 'famille' },
    // Financement
    { chemin: '/financement', nom: 'Financement · Cockpit', userId: foyerMpv.id, groupe: 'financement' },
    // Administration
    { chemin: '/admin', nom: 'Admin · Modules', userId: foyerMpv.id, groupe: 'admin' },
    { chemin: '/admin/interfaces', nom: 'Admin · Interfaces', userId: foyerMpv.id, groupe: 'admin' },
  ];

  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  const echecs = [];
  try {
    // 1. Audit complet des 13 écrans × 2 formats (desktop 1440×900 et mobile 390×844)
    await Promise.all(FORMATS.map(async ({ nom: format, viewport }) => {
      const estMobile = viewport.width <= 768;
      for (const ecran of ecrans) {
        const context = await browser.newContext({ viewport, reducedMotion: 'reduce', locale: 'fr-FR', timezoneId: 'Europe/Paris' });
        await context.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), ecran.userId);
        const page = await context.newPage();
        const erreurs = [];
        page.on('pageerror', (e) => erreurs.push(`pageerror : ${e.message.slice(0, 160)}`));
        await page.goto(site + ecran.chemin, { waitUntil: 'networkidle' });
        await page.locator('h1').first().waitFor({ timeout: 10000 });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(200);
        const defauts = [...await page.evaluate(auditerPage, { estMobile, groupe: ecran.groupe }), ...erreurs];
        echecs.push(...defauts.map((d) => `${ecran.nom} (${format}) : ${d}`));
        await context.close();
      }
    }));

    // 2. Navigation clavier (Tab + Escape sur modale/menu) et contraste WCAG AA clair/sombre
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'fr-FR' });
      await context.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), foyerMpv.id);
      const page = await context.newPage();
      await page.goto(`${site}/mon-projet-de-vie`, { waitUntil: 'networkidle' });
      await page.locator('h1').first().waitFor();

      const focusVus = new Set();
      for (let i = 0; i < 6; i += 1) {
        await page.keyboard.press('Tab');
        const sig = await page.evaluate(() => {
          const el = document.activeElement;
          return el ? `${el.tagName}:${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}` : 'none';
        });
        focusVus.add(sig);
      }
      if (focusVus.size < 3) echecs.push(`Navigation clavier Tab bloquée (${focusVus.size} éléments atteints sur 6 Tab)`);

      // Ouverture menu « + Nouveau » au clavier et fermeture par Escape
      await page.keyboard.press('+');
      await page.locator('.astra-new-menu [role="menuitem"]').first().waitFor({ timeout: 4000 });
      await page.keyboard.press('Escape');
      await page.locator('.astra-new-menu').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {
        echecs.push('Menu « Nouveau » non refermé par la touche Escape');
      });

      // Contrastes WCAG AA (clair + sombre)
      const contrastes = await page.evaluate(mesurerContrastes);
      for (const c of contrastes) {
        if (c.ratio === null || c.ratio < c.min) {
          echecs.push(`Contraste WCAG AA insuffisant (${c.theme}) : ${c.nom} = ${c.ratio ?? 'N/A'} (min ${c.min})`);
        }
      }
      await context.close();
    }

    // 3. Parcours mobile 2 gestes : saisie rapide dépense MPV (390×844) + Famille (390×844)
    {
      const ctxMpv = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'fr-FR' });
      await ctxMpv.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), foyerMpv.id);
      const page = await ctxMpv.newPage();
      await page.goto(`${site}/mon-projet-de-vie`, { waitUntil: 'networkidle' });
      await page.locator('.mpv-mobile-quickbar .mpv-mobile-quickbar-item').last().click();
      await page.locator('bpm-operation-editor form').waitFor({ timeout: 5000 });
      await page.keyboard.press('Escape');
      await page.locator('bpm-operation-editor form').waitFor({ state: 'detached', timeout: 4000 }).catch(() => {
        echecs.push('MPV mobile : modale de saisie rapide non refermée par Escape');
      });
      await ctxMpv.close();

      const ctxFam = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'fr-FR' });
      await ctxFam.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), aliceId);
      const pageFam = await ctxFam.newPage();
      await pageFam.goto(`${site}/famille`, { waitUntil: 'networkidle' });
      await pageFam.locator('.fam-mobile-quickbar .fam-mobile-quickbar-item').last().click();
      await pageFam.locator('form.fam-geste').waitFor({ timeout: 5000 });
      await pageFam.keyboard.press('Escape');
      await pageFam.locator('form.fam-geste').waitFor({ state: 'detached', timeout: 4000 }).catch(() => {
        echecs.push('Famille mobile : fenêtre de dépense rapide non refermée par Escape');
      });
      await ctxFam.close();
    }
  } finally {
    await browser.close();
  }

  assert.deepEqual(echecs, [], `Audit accessibilité & mobile (a11y) :\n  ${echecs.join('\n  ')}`);
  console.log(`✓ Audit a11y & mobile : ${ecrans.length} écrans × 2 formats (titres, landmarks, labels, clavier, contraste AA clair/sombre, tactile ≥ 44 px, PWA)`);
}
