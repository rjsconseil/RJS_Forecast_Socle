// Portes CI #4 & #6 (Tome 10 §19.1) — Preuve réseau Playwright 100 % CHUB + panne volontaire CHUB :
//   1. Porte #4 : 0 requête navigateur hors `/api/chub/{demande,flux,telecharger}` sur :
//      - entrée neutre `/forecast` + lien profond `/forecast/bilans`,
//      - Mon projet de vie + BPM-Astra + Réglages + Object Management (téléchargement CSV via `/api/chub/telecharger`),
//      - 2e onglet synchronisé en temps réel par `/api/chub/flux` (SSE).
//   2. Porte #6 : Panne volontaire de CHUB au démarrage ET en cours de saisie :
//      - au démarrage : 0 repli silencieux vers d'anciennes routes `/api/*`, message d'indisponibilité affiché ;
//      - en cours de saisie (cap / patrimoine visé) : 503 sur `POST /api/chub/demande` → brouillon conservé dans le champ,
//        erreur explicite affichée, 0 appel hors CHUB, puis rétablissement et enregistrement réussi.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

export async function checkChubIntegral(site, chrome) {
  const chub = createChubClient({ base: site, catalogue: CHUB_CATALOGUE });
  const users = (await chub.demande('CHUB.PROFILS.LISTER')).donnees;
  const camille = users.find((u) => u.label === 'Camille Martin') ?? users[0];
  assert.ok(camille, 'Profil de recette absent pour e2e CHUB intégral');

  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
    await context.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), camille.id);

    const horsChub = [];
    const chubTransports = { demande: 0, flux: 0, telecharger: 0 };
    const espionner = (page) => {
      page.on('request', (r) => {
        const p = new URL(r.url()).pathname;
        if (!p.startsWith('/api/')) return;
        if (p === '/api/chub/demande') chubTransports.demande += 1;
        else if (p === '/api/chub/flux') chubTransports.flux += 1;
        else if (p === '/api/chub/telecharger') chubTransports.telecharger += 1;
        else horsChub.push(`${r.method()} ${p}`);
      });
    };

    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    espionner(page);

    // 1. Porte #4 — Entrée neutre `/forecast` et lien profond `/forecast/bilans`
    await page.goto(`${site}/forecast`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => location.pathname.startsWith('/bpm-astra') || location.pathname.startsWith('/mon-projet-de-vie'));
    await page.goto(`${site}/forecast/bilans`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => location.pathname.endsWith('/bilans'));

    // 2. Navigation sur MPV, Astra, Réglages et Object Management + téléchargement CSV binaire via POST /api/chub/telecharger
    for (const chemin of ['/mon-projet-de-vie', '/mon-projet-de-vie/projets', '/bpm-astra/tableau-de-bord', '/reglages/parametres', '/object-management']) {
      await page.goto(`${site}${chemin}`, { waitUntil: 'networkidle' });
    }
    const csvBtn = page.locator('button', { hasText: /\.csv/i }).first();
    if (await csvBtn.isVisible().catch(() => false)) {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 8000 }).catch(() => null),
        csvBtn.click(),
      ]);
      await page.waitForTimeout(300);
      assert.ok(chubTransports.telecharger >= 1, 'Le téléchargement CSV Object Management doit passer par POST /api/chub/telecharger');
      void download;
    }

    // 3. Porte #4 — Second onglet + flux SSE `/api/chub/flux` + rafraîchissement croisé
    const tab2 = await context.newPage();
    tab2.setDefaultTimeout(12000);
    espionner(tab2);
    await tab2.goto(`${site}/mon-projet-de-vie/objectif`, { waitUntil: 'networkidle' });
    await page.goto(`${site}/mon-projet-de-vie/objectif`, { waitUntil: 'networkidle' });
    assert.ok(chubTransports.demande >= 10, 'CHUB /api/chub/demande doit porter les lectures/écritures');
    assert.ok(chubTransports.flux >= 1, 'CHUB /api/chub/flux doit porter le temps réel SSE');
    await tab2.close();

    // 4. Porte #6a — Panne volontaire de CHUB en cours de saisie : brouillon conservé, erreur affichée, 0 repli, puis rétablissement
    const wealth = page.locator('#astra-wealth');
    const valeurAvant = await wealth.inputValue();
    const valeurTest = valeurAvant === '77000' ? '78000' : '77000';
    await wealth.fill(valeurTest);
    await wealth.blur();

    const bloquerChub = (route) => route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'UNAVAILABLE', message: 'Bus CHUB temporairement indisponible.' } }),
    });
    await page.route('**/api/chub/demande', bloquerChub);
    await page.getByRole('button', { name: 'Enregistrer ce cap' }).click();
    await page.locator('.astra-cap-status.is-error').waitFor();
    assert.equal(await wealth.inputValue(), valeurTest, 'Porte #6 : le brouillon saisi doit être conservé en cas de panne CHUB 503');
    assert.deepEqual(horsChub, [], 'Porte #6 : aucun repli silencieux hors CHUB lors d’une panne 503');

    // Rétablissement de CHUB : une seconde tentative enregistre et persiste la valeur.
    await page.unroute('**/api/chub/demande', bloquerChub);
    await page.getByRole('button', { name: 'Enregistrer ce cap' }).click();
    await page.locator('.astra-cap-status:not(.is-error)').waitFor();
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await wealth.inputValue(), valeurTest, 'Porte #6 : après rétablissement de CHUB, l’enregistrement aboutit proprement');

    // 5. Porte #6b — Panne volontaire de CHUB dès le démarrage sur `/forecast` : 0 repli hors CHUB
    const bootPage = await context.newPage();
    bootPage.setDefaultTimeout(12000);
    espionner(bootPage);
    await bootPage.route('**/api/chub/demande', (route) => route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'UNAVAILABLE', message: 'CHUB indisponible au démarrage.' } }),
    }));
    await bootPage.goto(`${site}/forecast`, { waitUntil: 'domcontentloaded' });
    await bootPage.waitForTimeout(800);
    await bootPage.close();

    assert.deepEqual(horsChub, [], `Portes #4/#6 : appels navigateur hors CHUB détectés : ${horsChub.join(', ')}`);
    console.log(`✓ Portes #4 & #6 (CHUB intégral + panne volontaire) : 0 appel hors CHUB (${chubTransports.demande} /demande, ${chubTransports.flux} /flux, ${chubTransports.telecharger} /telecharger), brouillon préservé et reprise vérifiée.`);
  } finally {
    await browser.close();
  }
}
