// Test E2E Chromium de « Maintenance, MCO et Supervision » (`exp`, Lot B / EXP-P1 sur /maintenance).
// Prouve dans un vrai navigateur :
//   1. Accès direct en 1 clic depuis `/modules` vers `/maintenance` (sans modifier `/forecast`) ;
//   2. Zéro appel réseau `/api/*` hors du goulet unique CHUB (`/api/chub/demande`, `/api/chub/flux`, `/api/chub/telecharger`) ;
//   3. Initialisation 1-clic de l'instance MAC-LOCAL (M2), des 6 rituels MCO et des 12 runbooks I-01..I-12 ;
//   4. Parcours complet des 4 vues : Inventaire, Installation (YAML + contrôle local), MCO (nuits/sauvegarde/rituel/secret),
//      Incidents (12 runbooks, exercice Game Day, étape horodatée, résolution + export post-mortem) ;
//   5. Responsivité mobile 390 px sans erreur JS ni débordement horizontal.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createChubClient } from '../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

/** Ouvre un outil : la barre ne montre que les enfants de la famille ouverte, on passe donc d'abord par sa famille, dans le bandeau. */
async function ouvrirOutil(page, famille, adresse) {
  await page.locator('.suite-apps a').getByText(famille, { exact: true }).click();
  await page.locator(`.suite-nav-link[href="${adresse}"]`).click();
  await page.waitForURL(`**${adresse}`);
}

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

    // 1. Accès direct 1-clic depuis /modules vers /maintenance.
    await page.goto(`${site}/modules`, { waitUntil: 'load' });
    const lienExp = page.locator('section[data-band="flagship"] a.plan-entry[href="/maintenance"]');
    await lienExp.waitFor({ state: 'visible' });
    await lienExp.click();
    await page.waitForURL('**/maintenance');
    await page.locator('rjs-suite-shell').waitFor({ state: 'visible' });

    // 2. Initialisation 1-clic + 6 KPIs SQL + Topologie 4 schémas V2 + instance MAC-LOCAL visible.
    const btnInit = page.getByRole('button', { name: 'Initialiser l’exploitation' });
    await btnInit.waitFor({ state: 'visible' });
    await btnInit.click();
    await btnInit.waitFor({ state: 'hidden' });
    await page.locator('.suite-kpi-card').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('.suite-kpi-card').count(), 6, 'La vue /maintenance doit afficher 6 KPIs SQL');
    await page.getByText('Operations').first().waitFor({ state: 'visible' });
    await page.locator('tbody').getByText('MAC-LOCAL').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('.suite-apps [data-teinte], .suite-apps [aria-current]').count(), 3, 'Le bandeau doit montrer les trois unions');
    assert.equal(await page.locator('[data-enfant]').count(), 3, 'L’accueil d’une famille montre ses trois enfants');
    assert.equal(await page.locator('.astra-bridge').count(), 4, 'Le rail doit afficher 4 ponts chiffrés');

    // 3. Vue /maintenance/installation : manifeste initial + exécution contrôle local lecture seule.
    await ouvrirOutil(page, 'Maintenance', '/maintenance/installation');
    await page.getByText('v1.3.0-local').first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Exécuter le contrôle local' }).click();
    await page.getByRole('tab', { name: 'Contrôles de réception' }).click();
    await page.getByText(/Contrôle local lecture seule/).first().waitFor({ state: 'visible' });

    // 4. Vue /mco/sauvegarde : 6 rituels MCO + bascule Calendrier MCO V2 + acquittement.
    await ouvrirOutil(page, 'MCO', '/mco/sauvegarde');
    await page.getByText('RIT-01').first().waitFor({ state: 'visible' });
    await page.getByRole('tab', { name: 'Calendrier MCO' }).click();
    await page.getByText('Cadence quotidienne').first().waitFor({ state: 'visible' });
    await page.getByRole('tab', { name: 'Vue liste MCO' }).click();
    await page.getByRole('button', { name: 'Acquitter' }).first().click();

    // 5. Vue /mco/incidents : 12 runbooks I-01..I-12 + Game Day + étape + résolution + post-mortem.
    await ouvrirOutil(page, 'MCO', '/mco/incidents');
    await page.locator('article.suite-card').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('article.suite-card').count(), 12, 'Les 12 fiches runbook I-01..I-12 doivent être affichées');

    await page.locator('article.suite-card').first().getByRole('button', { name: 'Lancer un exercice' }).click();
    await page.locator('dialog[open] .suite-btn-primary').last().click();
    await page.getByRole('button', { name: 'Valider l’étape' }).first().click();
    await page.locator('dialog[open]').getByText('En diagnostic').first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Marquer résolu' }).click();
    await page.locator('dialog[open]').getByText('Résolu', { exact: true }).first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Exporter le post-mortem' }).click();
    await page.getByText(/Post-mortem INC-001/).first().waitFor({ state: 'visible' });
    await page.locator('dialog[open] .suite-drawer-close').click();

    // 5b. Vue /supervision/alertes : 4 sparklines SVG, capture métriques et export config OBS-01.
    await ouvrirOutil(page, 'Supervision', '/supervision/alertes');
    await page.locator('rjs-suite-sparkline').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('rjs-suite-sparkline').count(), 4, 'La vue /supervision/alertes doit afficher 4 courbes sparkline SVG');
    await page.getByRole('button', { name: 'Capturer les métriques', exact: true }).click();
    await page.getByRole('button', { name: 'Exporter la configuration OBS-01' }).click();
    await page.getByText(/scrape_interval/).first().waitFor({ state: 'visible' });
    await page.locator('dialog[open] .suite-drawer-close').click();

    // 5c. Vue /supervision/disponibilite : barre 30 j SVG V2, jauges SVG SLO, budget d'erreur et exécution des 5 sondes synthétiques.
    await ouvrirOutil(page, 'Supervision', '/supervision/disponibilite');
    await page.locator('rjs-suite-uptime-bar').waitFor({ state: 'visible' });
    await page.locator('rjs-suite-gauge').first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'Lancer les 5 sondes' }).click();
    await page.getByText('Les en-têtes de sécurité sont posés').first().waitFor({ state: 'visible' });

    // 5d. Vue /supervision/performances : baselines officielles, santé PG 17 et simulateur capacitaire SQL T1–T4.
    await ouvrirOutil(page, 'Supervision', '/supervision/performances');
    await page.getByText('Écriture à 10 000 opérations').first().waitFor({ state: 'visible' });
    await page.getByRole('button', { name: 'T4' }).click();
    await page.getByText('T4', { exact: true }).first().waitFor({ state: 'visible' });

    // 5e. Vue /maintenance/catalogue (EXP-P3) : 5 applications N3, contrôle compatibilité SQL & Matrice Flotte.
    await ouvrirOutil(page, 'Maintenance', '/maintenance/catalogue');
    await page.locator('article.suite-card').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('article.suite-card').count(), 5, 'Les 5 applications N3 du socle doivent être affichées');
    await page.locator('article.suite-card').first().getByRole('button', { name: 'Vérifier compatibilité' }).click();
    await page.getByText(/Compatible : 0 conflit/).first().waitFor({ state: 'visible' });
    await page.getByRole('tab', { name: 'Matrice Flotte' }).click();
    await page.locator('tbody').getByText('MAC-LOCAL').first().waitFor({ state: 'visible' });
    await page.getByRole('tab', { name: 'Assistant install & désinstall 2 temps' }).click();

    // 5f. Les accueils de MCO et de Supervision montrent leurs enfants ; une ancienne adresse y mène, avec sa question.
    for (const accueil of ['/mco', '/supervision']) {
      await page.goto(`${site}${accueil}`, { waitUntil: 'load' });
      await page.locator('[data-enfant]').first().waitFor({ state: 'visible' });
      assert.equal(await page.locator('[data-enfant]').count(), 3, `${accueil} doit montrer trois enfants`);
    }
    await page.goto(`${site}/exploitation/incidents?runbook=I-04`, { waitUntil: 'load' });
    await page.waitForURL('**/mco/incidents?runbook=I-04');

    // 6. Responsive mobile 390 px sans erreur ni débordement horizontal.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${site}/maintenance`, { waitUntil: 'load' });
    await page.locator('.suite-kpi-card').first().waitFor({ state: 'visible' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 2, `Débordement horizontal mobile sur /maintenance : ${overflow}px`);

    assert.deepEqual(horsChub, [], `Appels hors CHUB détectés : ${horsChub.join(', ')}`);
    assert.deepEqual(erreurs, [], `Erreurs JS navigateur : ${erreurs.join(' | ')}`);
    assert.ok(passages['/api/chub/demande'] >= 20, `Attendu >= 20 appels CHUB, vu ${passages['/api/chub/demande']}`);
    console.log(`✓ E2E Maintenance, MCO et Supervision (EXP-P1 + EXP-P2 + EXP-P3 + mobile 390px) : ${passages['/api/chub/demande']} appels CHUB, 0 appel hors CHUB, 0 erreur.`);
  } finally {
    await browser.close();
  }
}
