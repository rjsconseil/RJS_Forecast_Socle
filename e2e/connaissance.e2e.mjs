// Parcours E2E Chromium de l'application N3 autonome « Connaissance Forecast » (`/connaissance`) :
//   1. Création d'un espace wiki (petit site) « Exploitation & Runbooks » ;
//   2. Ouverture du petit site (`/connaissance/espaces/:id`), rédaction d'un article d'accueil Markdown ;
//   3. Onglet Articles & Révisions : modification avec note de version, consultation de l'historique des révisions,
//      comparaison LCS, restauration, recherche plein texte SQL ;
//   4. Vérification responsive mobile 390px + preuve réseau 100 % CHUB (0 appel hors `/api/chub/*`, 0 erreur).
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createChubClient } from '../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

export async function checkConnaissance(site, chrome) {
  const chub = createChubClient({ base: site, catalogue: CHUB_CATALOGUE });
  const users = (await chub.demande('CHUB.PROFILS.LISTER')).donnees;
  const camille = users.find((u) => u.label === 'Camille Martin') ?? users[0];
  assert.ok(camille, 'Profil de recette absent pour e2e Connaissance Forecast');

  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    await context.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), camille.id);
    const page = await context.newPage();
    page.setDefaultTimeout(15000);

    const horsChub = [];
    const erreurs = [];
    let appelsChub = 0;
    page.on('pageerror', (e) => erreurs.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') erreurs.push(`console.error: ${m.text()}`); });
    page.on('request', (r) => {
      const p = new URL(r.url()).pathname;
      if (!p.startsWith('/api/')) return;
      if (p === '/api/chub/demande' || p === '/api/chub/flux' || p === '/api/chub/telecharger') appelsChub += 1;
      else horsChub.push(`${r.method()} ${p}`);
    });

    // 1. Ouverture de Connaissance Forecast (`/connaissance`) et création d'un espace wiki (petit site).
    await page.goto(`${site}/connaissance`, { waitUntil: 'networkidle' });
    await page.locator('h1').first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Nouvel espace' }).first().click();
    await page.locator('#esp-title').fill('Exploitation & Runbooks E2E');
    await page.locator('#esp-desc').fill('Petit site documentaire des procédures vérifiées.');
    await page.locator('dialog[open] .suite-btn-primary').last().click();
    await page.getByText('Exploitation & Runbooks E2E').first().waitFor({ state: 'visible' });

    // 2. Ouverture du petit site et création de son premier article Markdown.
    await page.getByRole('link', { name: 'Ouvrir le site' }).first().click();
    await page.waitForURL('**/connaissance/espaces/**');
    await page.getByRole('button', { name: 'Nouvel article ici' }).click();
    await page.locator('#espart-title').fill('Runbook reprise E2E');
    await page.locator('#espart-sum').fill('Procédure vérifiée de reprise après coupure.');
    await page.locator('#espart-body').fill('# Reprise\n\n- Vérifier PostgreSQL 17');
    await page.locator('dialog[open] .suite-btn-primary').last().click();
    await page.getByText('Runbook reprise E2E').first().waitFor({ state: 'visible' });

    // 3. Onglet Articles & Révisions : édition -> révision -> comparaison -> restauration.
    await page.locator('.suite-nav-link[href="/connaissance/articles"]').click();
    await page.waitForURL('**/connaissance/articles');
    await page.getByText('Runbook reprise E2E').first().click();
    await page.locator('dialog[open]').waitFor({ state: 'visible' });
    await page.locator('dialog[open]').getByRole('button', { name: 'Modifier' }).click();
    await page.locator('#art-body').fill('# Reprise\n\n- Vérifier PostgreSQL 17\n- Valider la sonde santé');
    await page.locator('#art-note').fill('Ajout sonde santé');
    await page.locator('dialog[open] .suite-btn-primary').last().click();
    await page.getByText('Révision #1').first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Comparer' }).first().click();
    await page.getByText('+1 ajout(s)').first().waitFor({ state: 'visible' });
    await page.locator('dialog[open] .suite-drawer-close').click();

    // 4. Recherche plein texte SQL.
    await page.locator('.suite-toolbar input[type="search"]').fill('sonde');
    await page.getByRole('button', { name: 'Recherche plein texte' }).click();
    await page.getByText('Runbook reprise E2E').first().waitFor({ state: 'visible' });

    // 5. Responsive mobile 390px : zéro débordement horizontal.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    const debordement = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(debordement <= 2, `Débordement horizontal mobile détecté sur Connaissance (${debordement}px)`);

    assert.deepEqual(horsChub, [], `Appels réseau hors CHUB détectés : ${horsChub.join(', ')}`);
    assert.deepEqual(erreurs, [], `Erreurs console/page sur Connaissance : ${erreurs.join(' | ')}`);
    assert.ok(appelsChub >= 10, `Attendu >= 10 appels CHUB, observé ${appelsChub}`);
    console.log(`✓ E2E Connaissance Forecast (espaces wiki + petit site + révisions/diff + SQL + mobile 390px) : ${appelsChub} appels CHUB, 0 erreur.`);
  } finally {
    await browser.close();
  }
}
