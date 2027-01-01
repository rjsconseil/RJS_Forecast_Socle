// Test E2E Chromium de « Ticketing Forecast » (application autonome N3 · petite sœur de Programme).
// Prouve dans un vrai navigateur :
//   1. Accès direct à `/ticketing` sans dépendre de l'initialisation de Programme ;
//   2. Zéro appel réseau `/api/*` hors du goulet unique CHUB (`/api/chub/demande`, `/api/chub/flux`, `/api/chub/telecharger`) ;
//   3. Création d'un ticket ouvrant automatiquement sa tâche commune, transitions, commentaire, capitalisation KB ;
//   4. Consultation SLA & Incidents unifiés + émission sur le bus RJSF-OPS-EVENT ;
//   5. Responsivité mobile 390 px sans erreur console ni débordement horizontal.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createChubClient } from '../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

const PORTES = ['/api/chub/demande', '/api/chub/flux', '/api/chub/telecharger'];

export async function checkTicketing(site, chrome) {
  const chub = createChubClient({ base: site, catalogue: CHUB_CATALOGUE });
  const rUser = await chub.demande('CHUB.PROFILS.CREER', {
    entree: { label: 'Opérateur Ticketing E2E', userType: 'individuel', openingStock: 0, anchorDay: 1, requestKey: `e2e-tck-usr-${Date.now()}` },
  });
  assert.ok(rUser.status < 400, `Création profil E2E Ticketing échouée : ${JSON.stringify(rUser.body)}`);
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

    // 1. Ouverture directe de /ticketing (lignée Forecast visible).
    await page.goto(`${site}/ticketing`, { waitUntil: 'load' });
    await page.locator('rjs-suite-shell').waitFor({ state: 'visible' });
    await page.locator('.suite-lineage').getByText('Forecast', { exact: true }).waitFor({ state: 'visible' });

    // 2. Création d'un ticket -> ouvre la tâche commune, transition, commentaire, capitalisation KB.
    await page.getByRole('button', { name: 'Ouvrir un ticket' }).click();
    await page.locator('#new-tck-title').fill('Incident E2E Ticketing');
    await page.locator('#new-tck-desc').fill('Vérification complète Ticketing autonome');
    await page.locator('dialog[open] .suite-btn-primary').last().click();
    await page.getByText('Voir dans les tâches').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /« En cours »/ }).click();
    await page.locator('#tck-root').fill('Cause racine E2E');
    await page.locator('#tck-res').fill('Résolution E2E');
    await page.getByRole('button', { name: /« Résolu »/ }).click();
    await page.getByRole('button', { name: 'Capitaliser en Base de Connaissance' }).click();
    await page.getByText('Déjà capitalisé dans la Base de Connaissance').waitFor({ state: 'visible' });
    await page.locator('dialog[open] .suite-drawer-close').click();

    // 3. Vue SLA & Incidents unifiés.
    await page.locator('.suite-nav-link[href="/ticketing/sla"]').click();
    await page.waitForURL('**/ticketing/sla');
    await page.getByText('Objectifs SLA par gravité').waitFor({ state: 'visible' });

    // 4. Vue Écoute OPS-EVENT.
    await page.locator('.suite-nav-link[href="/ticketing/ecoute"]').click();
    await page.waitForURL('**/ticketing/ecoute');
    await page.locator('#ops-titre').fill('Signalement E2E bus OPS');
    await page.getByRole('button', { name: 'Émettre sur le bus OPS' }).click();
    await page.getByText('Dernier accusé de réception').waitFor({ state: 'visible' });

    // 5. Responsive mobile 390 px.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${site}/ticketing`, { waitUntil: 'load' });
    await page.locator('.suite-kpi-card').first().waitFor({ state: 'visible' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 2, `Débordement horizontal mobile sur /ticketing : ${overflow}px`);

    assert.deepEqual(horsChub, [], `Appels hors CHUB détectés : ${horsChub.join(', ')}`);
    assert.deepEqual(erreurs, [], `Erreurs JS navigateur : ${erreurs.join(' | ')}`);
    assert.ok(passages['/api/chub/demande'] >= 10, `Attendu >= 10 appels CHUB, vu ${passages['/api/chub/demande']}`);
    console.log(`✓ E2E Ticketing Forecast (file + tâche commune + SLA + OPS-EVENT + mobile 390px) : ${passages['/api/chub/demande']} appels CHUB, 0 erreur.`);
  } finally {
    await browser.close();
  }
}
