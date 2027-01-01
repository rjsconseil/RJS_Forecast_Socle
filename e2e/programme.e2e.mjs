// Test E2E Chromium de « Pilotage Programme & Poste de Commandement Exploitation » (Cadre 0 + Cadre 1 + Cadre 2).
// Prouve dans un vrai navigateur :
//   1. Accès direct en 1 clic depuis `/modules` vers `/programme` (sans modifier l'interface par défaut `/forecast`) ;
//   2. Zéro appel réseau `/api/*` hors du goulet unique CHUB (`/api/chub/demande`, `/api/chub/flux`, `/api/chub/telecharger`) ;
//   3. Initialisation 1-clic du Moteur #2 ("Program" + "Operations") et affichage des 6 vues 2.0–2.5 ;
//   4. Parcours réel : Gouvernance & Porte 8/8, Ticket → Résolution → Capitalisation KB, MCO échec → Ticket P1 auto, Portail outils ;
//   5. Responsivité mobile 390 px sans erreur console ni débordement horizontal bloquant.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createChubClient } from '../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

/** Ouvre un outil : la barre ne montre que les outils de la famille ouverte, on passe donc d'abord par sa famille. */
async function ouvrirOutil(page, famille, adresse) {
  await page.locator('.suite-families a').getByText(famille, { exact: true }).click();
  await page.locator(`.suite-nav-link[href="${adresse}"]`).click();
  await page.waitForURL(`**${adresse}`);
}

const PORTES = ['/api/chub/demande', '/api/chub/flux', '/api/chub/telecharger'];

export async function checkProgramme(site, chrome) {
  const chub = createChubClient({ base: site, catalogue: CHUB_CATALOGUE });
  const rUser = await chub.demande('CHUB.PROFILS.CREER', {
    entree: { label: 'Opérateur E2E', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: `e2e-prg-usr-${Date.now()}` },
  });
  assert.ok(rUser.status < 400, `Création profil E2E échouée : ${JSON.stringify(rUser.body)}`);
  const userId = rUser.donnees.userId;

  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  const horsChub = [];
  const passages = Object.fromEntries(PORTES.map((p) => [p, 0]));
  const erreurs = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    await context.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), userId);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('request', (r) => {
      const pathname = new URL(r.url()).pathname;
      if (PORTES.includes(pathname)) passages[pathname] += 1;
      else if (pathname.startsWith('/api/')) horsChub.push(`${r.method()} ${pathname}`);
    });
    page.on('response', async (res) => {
      if (res.status() >= 400 && new URL(res.url()).pathname.startsWith('/api/')) {
        erreurs.push(`HTTP ${res.status()} ${res.url()} : ${await res.text().catch(() => '')}`);
      }
    });
    page.on('pageerror', (e) => erreurs.push(e.message));

    // 1. Cadre 0 : ouverture /modules et clic en 1 clic sur l'accès direct /programme.
    await page.goto(`${site}/modules`, { waitUntil: 'load' });
    const lienProgramme = page.locator('section[data-band="flagship"] a.plan-entry[href="/programme"]');
    await lienProgramme.waitFor({ state: 'visible' });
    await lienProgramme.click();
    await page.waitForURL('**/programme');
    await page.locator('rjs-suite-shell').waitFor({ state: 'visible' });

    // 2. Initialisation 1-clic du Programme Exploitation sur Moteur #2.
    const btnInit = page.getByRole('button', { name: 'Initialiser le Programme Exploitation' });
    await btnInit.waitFor({ state: 'visible' });
    await btnInit.click();
    await btnInit.waitFor({ state: 'hidden' });
    await page.locator('.suite-kpi-card').first().waitFor({ state: 'visible' });
    const kpiCount = await page.locator('.suite-kpi-card').count();
    assert.equal(kpiCount, 6, 'Le cockpit 2.0 doit afficher ses 6 cartes KPI SQL');

    // 3. Vue Projets V2 (Liste / Kanban / Frise + Fiche Projet dédiée `/programme/projets/:id`).
    await ouvrirOutil(page, 'Pilotage', '/programme/projets');
    await page.locator('.suite-row-click').first().waitFor({ state: 'visible' });
    await page.getByRole('tab', { name: 'Kanban' }).click();
    await page.locator('.kanban-col').first().waitFor({ state: 'visible' });
    await page.getByRole('tab', { name: 'Liste' }).click();
    await page.locator('.suite-row-click').first().click();
    await page.waitForURL('**/programme/projets/**');
    await page.locator('rjs-suite-gauge').waitFor({ state: 'visible' });

    // 4. Vue 2.1 : Programme & Livrables (livrables + tiroir sections & Porte 8/8 + Auto-évolution P0 + Risques 5×5).
    await ouvrirOutil(page, 'Pilotage', '/programme/gouvernance');
    await page.locator('.suite-row-click').first().waitFor({ state: 'visible' });
    await page.locator('.suite-row-click').first().click();
    await page.locator('dialog[open]').waitFor({ state: 'visible' });
    await page.locator('#sec-code').fill('§1.1');
    await page.locator('#sec-title').fill('Section E2E vérifiée');
    await page.getByRole('button', { name: 'Ajouter une section' }).click();
    await page.getByText('Section E2E vérifiée').waitFor({ state: 'visible' });
    await page.locator('dialog[open] .suite-drawer-close').click();
    await page.getByRole('tab', { name: 'Auto-évolution P0' }).click();
    await page.locator('.suite-kpi-card').first().waitFor({ state: 'visible' });
    await page.getByRole('tab', { name: 'Risques 5×5' }).click();
    await page.locator('.matrice').waitFor({ state: 'visible' });

    // 5. Passage vers l'application sœur Ticketing Forecast depuis l'onglet lié d'Opérations → création + résolution + capitalisation KB.
    await ouvrirOutil(page, 'Opérations', '/ticketing');
    await page.getByRole('button', { name: 'Ouvrir un ticket' }).click();
    await page.locator('#new-tck-title').fill('Incident E2E Moteur 2');
    await page.locator('#new-tck-desc').fill('Vérification complète workflow ticket -> KB');
    await page.locator('dialog[open] .suite-btn-primary').last().click();
    await page.getByRole('button', { name: /« En cours »/ }).click();
    await page.locator('#tck-root').fill('Cause racine identifiée E2E');
    await page.locator('#tck-res').fill('Correctif validé E2E');
    await page.getByRole('button', { name: /« Résolu »/ }).click();
    await page.getByRole('button', { name: 'Capitaliser en Base de Connaissance' }).click();
    await page.getByText('Déjà capitalisé dans la Base de Connaissance').waitFor({ state: 'visible' });
    await page.locator('dialog[open] .suite-drawer-close').click();

    // 6. Vers Connaissance Forecast (articles) → vérifier l'article issu du ticket TCK-001, puis retour Programme.
    await page.locator('.suite-nav-link[href="/connaissance/articles"]').click();
    await page.waitForURL('**/connaissance/articles');
    await page.getByText('Incident E2E Moteur 2').first().waitFor({ state: 'visible' });
    await page.locator('.suite-apps a[href="/programme"]').click();
    await page.waitForURL('**/programme');

    // 7. Vue 2.4 : Supervision & Ordonnanceur MCO → capture sonde + échec simulé ouvrant ticket P1 auto.
    await ouvrirOutil(page, 'Opérations', '/programme/exploitation');
    await page.getByRole('button', { name: 'Capturer une sonde live' }).click();
    await page.locator('.suite-row-click').first().click();
    await page.getByRole('button', { name: 'Déclarer un échec' }).click();
    await page.getByText('Ticket incident P1 ouvert automatiquement').first().waitFor({ state: 'visible' });
    await page.locator('dialog[open] .suite-drawer-close').click();

    // 8. Vue 2.5 : Portail des Outils 3 Familles (Maintenance, MCO, Supervision).
    await ouvrirOutil(page, 'Pilotage', '/programme/portail');
    await page.getByText('OUT-MNT-01').first().waitFor({ state: 'visible' });
    await page.getByText('Maintenance', { exact: true }).first().waitFor({ state: 'visible' });

    // 7 bis. Le bloc repris de Mon projet de vie, après Opérations : ses trois familles, sa période et une création sans quitter la page.
    for (const [famille, adresse] of [['Finances', '/programme/gestion'], ['Projets financés', '/programme/gestion/projets'], ['Cycles', '/programme/gestion/cloture']]) {
      await page.locator('.suite-families a').getByText(famille, { exact: true }).click();
      await page.waitForURL(`**${adresse}`);
      await page.locator('.astra-screen').last().waitFor({ state: 'visible' });
    }
    await ouvrirOutil(page, 'Finances', '/programme/gestion/mouvements');
    await page.locator('.astra-period').waitFor({ state: 'visible' });
    await page.keyboard.press('+');
    await page.keyboard.press('t');
    await page.locator('dialog[open]').waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
    assert.match(page.url(), /\/programme\/gestion\/mouvements/);

    // 7 ter. Réglages : l'équipe s'ouvre, un membre est invité par code, et les règles se lisent.
    await ouvrirOutil(page, 'Réglages', '/programme/equipe');
    await page.getByLabel('Nom de l’équipe').fill('Équipe plateforme');
    await page.getByLabel('Ton nom dans l’équipe').fill('Pilote');
    await page.getByRole('button', { name: 'Ouvrir une équipe' }).click();
    await page.getByRole('button', { name: 'Inviter un membre' }).click();
    await page.locator('rjs-suite-field[name=membre-nom] input').fill('Camille');
    await page.locator('dialog[open]').getByRole('button', { name: /enregistrer/i }).click();
    await page.locator('.suite-code').first().waitFor({ state: 'visible' });
    await ouvrirOutil(page, 'Réglages', '/programme/regles');
    await page.locator('rjs-reglage-guide').first().waitFor({ state: 'visible' });

    // 8. Responsive mobile 390 px : sans erreur ni débordement de la page.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${site}/programme`, { waitUntil: 'load' });
    await page.locator('.suite-kpi-card').first().waitFor({ state: 'visible' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 2, `Débordement horizontal mobile sur /programme : ${overflow}px`);

    assert.deepEqual(horsChub, [], `Appels hors CHUB détectés : ${horsChub.join(', ')}`);
    assert.deepEqual(erreurs, [], `Erreurs JS navigateur : ${erreurs.join(' | ')}`);
    assert.ok(passages['/api/chub/demande'] >= 15, `Attendu >= 15 appels CHUB, vu ${passages['/api/chub/demande']}`);
    console.log(`✓ E2E Pilotage Programme (2.0–2.5 + mobile 390px) : ${passages['/api/chub/demande']} appels CHUB, 0 appel hors CHUB, 0 erreur.`);
  } finally {
    await browser.close();
  }
}
