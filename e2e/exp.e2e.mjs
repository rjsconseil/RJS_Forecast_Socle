// Test E2E Chromium de « Suite Exploitation » (`exp`, Lot B / EXP-P1 sur /exploitation).
// Prouve dans un vrai navigateur :
//   1. Accès direct en 1 clic depuis `/modules` vers `/exploitation` (sans modifier `/forecast`) ;
//   2. Zéro appel réseau `/api/*` hors du goulet unique CHUB (`/api/chub/demande`, `/api/chub/flux`, `/api/chub/telecharger`) ;
//   3. Initialisation 1-clic de l'instance MAC-LOCAL (M2), des 6 rituels MCO et des 12 runbooks I-01..I-12 ;
//   4. Parcours complet des 4 vues : Inventaire, Installation (YAML + contrôle local), MCO (nuits/sauvegarde/rituel/secret),
//      Incidents (12 runbooks, exercice Game Day, étape horodatée, résolution + export post-mortem) ;
//   5. Responsivité mobile 390 px sans erreur JS ni débordement horizontal.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

const PORTES = ['/api/chub/demande', '/api/chub/flux', '/api/chub/telecharger'];

export async function checkExp(site, chrome) {
  const chub = createChubClient({ base: site, catalogue: CHUB_CATALOGUE });
  const rUser = await chub.demande('CHUB.PROFILS.CREER', {
    entree: { label: 'Exploitant E2E', userType: 'individuel', openingStock: 0, requestKey: `e2e-exp-usr-${Date.now()}` },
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

    // 1. Accès direct 1-clic depuis /modules vers /exploitation.
    await page.goto(`${site}/modules`, { waitUntil: 'load' });
    const lienExp = page.locator('section[data-band="flagship"] a.plan-entry[href="/exploitation"]');
    await lienExp.waitFor({ state: 'visible' });
    await lienExp.click();
    await page.waitForURL('**/exploitation');
    await page.locator('rjs-suite-shell').waitFor({ state: 'visible' });

    // 2. Initialisation 1-clic + 6 KPIs SQL + Topologie 4 schémas V2 + instance MAC-LOCAL visible.
    const btnInit = page.getByRole('button', { name: 'Initialiser la Suite Exploitation' });
    await btnInit.waitFor({ state: 'visible' });
    await btnInit.click();
    await btnInit.waitFor({ state: 'hidden' });
    await page.locator('.suite-kpi-card').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('.suite-kpi-card').count(), 6, 'La vue /exploitation doit afficher 6 KPIs SQL');
    await page.getByText('Operations').first().waitFor({ state: 'visible' });
    await page.locator('tbody').getByText('MAC-LOCAL').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('.astra-part-steps a').count(), 4, 'Le bandeau MPV doit afficher 4 rubriques');
    assert.equal(await page.locator('.astra-bridge').count(), 4, 'Le rail doit afficher 4 ponts chiffrés');

    // 3. Vue /exploitation/installation : manifeste initial + exécution contrôle local lecture seule.
    await page.locator('.suite-nav-link[href="/exploitation/installation"]').click();
    await page.waitForURL('**/exploitation/installation');
    await page.getByText('v1.3.0-local').first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Exécuter le contrôle local' }).click();
    await page.getByRole('tab', { name: 'Contrôles de réception' }).click();
    await page.getByText(/Contrôle local lecture seule/).first().waitFor({ state: 'visible' });

    // 4. Vue /exploitation/mco : 6 rituels MCO + bascule Calendrier MCO V2 + acquittement.
    await page.locator('.suite-nav-link[href="/exploitation/mco"]').click();
    await page.waitForURL('**/exploitation/mco');
    await page.getByText('RIT-01').first().waitFor({ state: 'visible' });
    await page.getByRole('tab', { name: 'Calendrier MCO' }).click();
    await page.getByText('Cadence quotidienne').first().waitFor({ state: 'visible' });
    await page.getByRole('tab', { name: 'Vue liste MCO' }).click();
    await page.getByRole('button', { name: 'Acquitter' }).first().click();

    // 5. Vue /exploitation/incidents : 12 runbooks I-01..I-12 + Game Day + étape + résolution + post-mortem.
    await page.locator('.suite-nav-link[href="/exploitation/incidents"]').click();
    await page.waitForURL('**/exploitation/incidents');
    await page.locator('article.exp-card').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('article.exp-card').count(), 12, 'Les 12 fiches runbook I-01..I-12 doivent être affichées');

    await page.locator('article.exp-card').first().getByRole('button', { name: 'Lancer un exercice' }).click();
    await page.locator('aside .exp-btn-primary').last().click();
    await page.getByRole('button', { name: 'Valider l’étape' }).first().click();
    await page.locator('aside').getByText('diagnostic').first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Marquer résolu' }).click();
    await page.locator('aside').getByText('resolu').first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Exporter le post-mortem' }).click();
    await page.getByText(/# Post-mortem INC-001/).first().waitFor({ state: 'visible' });
    await page.locator('aside .suite-drawer-close').click();

    // 5b. Vue /exploitation/supervision : 4 sparklines SVG, capture métriques et export config OBS-01.
    await page.locator('.suite-nav-link[href="/exploitation/supervision"]').click();
    await page.waitForURL('**/exploitation/supervision');
    await page.locator('rjs-suite-sparkline').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('rjs-suite-sparkline').count(), 4, 'La vue /exploitation/supervision doit afficher 4 courbes sparkline SVG');
    await page.getByRole('button', { name: 'Capturer les métriques', exact: true }).click();
    await page.getByRole('button', { name: 'Exporter la configuration OBS-01' }).click();
    await page.getByText(/scrape_interval/).first().waitFor({ state: 'visible' });
    await page.locator('aside .suite-drawer-close').click();

    // 5c. Vue /exploitation/disponibilite : barre 30 j SVG V2, jauges SVG SLO, budget d'erreur et exécution des 5 sondes synthétiques.
    await page.locator('.suite-nav-link[href="/exploitation/disponibilite"]').click();
    await page.waitForURL('**/exploitation/disponibilite');
    await page.locator('rjs-suite-uptime-bar').waitFor({ state: 'visible' });
    await page.locator('rjs-suite-gauge').first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Lancer les 5 sondes' }).click();
    await page.getByText('csp_nonce_headers').first().waitFor({ state: 'visible' });

    // 5d. Vue /exploitation/performances : baselines officielles, santé PG 17 et simulateur capacitaire SQL T1–T4.
    await page.locator('.suite-nav-link[href="/exploitation/performances"]').click();
    await page.waitForURL('**/exploitation/performances');
    await page.getByText('volumetrie_10k').first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'T4' }).click();
    await page.locator('.exp-stat-value').getByText('T4').first().waitFor({ state: 'visible' });

    // 5e. Vue /exploitation/catalogue-n3 (EXP-P3) : 5 applications N3, contrôle compatibilité SQL & Matrice Flotte.
    await page.locator('.suite-nav-link[href="/exploitation/catalogue-n3"]').click();
    await page.waitForURL('**/exploitation/catalogue-n3');
    await page.locator('article.exp-card').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('article.exp-card').count(), 5, 'Les 5 applications N3 du socle doivent être affichées');
    await page.locator('article.exp-card').first().getByRole('button', { name: 'Vérifier compatibilité' }).click();
    await page.getByText(/Compatible : 0 conflit/).first().waitFor({ state: 'visible' });
    await page.getByRole('tab', { name: 'Matrice Flotte' }).click();
    await page.locator('tbody').getByText('MAC-LOCAL').first().waitFor({ state: 'visible' });
    await page.getByRole('tab', { name: 'Assistant install & désinstall 2 temps' }).click();

    // 6. Responsive mobile 390 px sans erreur ni débordement horizontal.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${site}/exploitation`, { waitUntil: 'load' });
    await page.locator('.suite-kpi-card').first().waitFor({ state: 'visible' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 2, `Débordement horizontal mobile sur /exploitation : ${overflow}px`);

    assert.deepEqual(horsChub, [], `Appels hors CHUB détectés : ${horsChub.join(', ')}`);
    assert.deepEqual(erreurs, [], `Erreurs JS navigateur : ${erreurs.join(' | ')}`);
    assert.ok(passages['/api/chub/demande'] >= 20, `Attendu >= 20 appels CHUB, vu ${passages['/api/chub/demande']}`);
    console.log(`✓ E2E Suite Exploitation (EXP-P1 + EXP-P2 + EXP-P3 + mobile 390px) : ${passages['/api/chub/demande']} appels CHUB, 0 appel hors CHUB, 0 erreur.`);
  } finally {
    await browser.close();
  }
}
