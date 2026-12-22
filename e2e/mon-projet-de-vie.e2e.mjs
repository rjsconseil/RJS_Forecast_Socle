// Seul le serveur temporaire de scripts/e2e-ci.mjs appelle ce scénario d'écriture.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

const EFFET_PAR_DEMANDE = new Map(CHUB_CATALOGUE.map((c) => [c.demande, c.effet]));

export async function checkMpv(site, chrome) {
  const chub = createChubClient({ base: site, catalogue: CHUB_CATALOGUE });
  const health = await fetch(site + '/api/health').then((r) => r.json());
  assert.equal(health.engine, 'sgbd');
  assert.equal(health.auth, 'local');
  const users = (await chub.demande('CHUB.PROFILS.LISTER')).donnees;
  const camille = users.find((u) => u.label === 'Camille Martin');
  assert.ok(camille, 'Profil de recette absent');

  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(10000);
    await page.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), camille.id);
    const writes = [];
    const horsChub = [];
    page.on('request', (r) => {
      const path = new URL(r.url()).pathname;
      if (path === '/api/chub/demande' && r.method() === 'POST') {
        const body = r.postDataJSON?.();
        if (body?.demande && EFFET_PAR_DEMANDE.get(body.demande) === 'mutation') {
          writes.push(body.demande);
        }
      } else if (path.startsWith('/api/') && !path.startsWith('/api/chub/')) {
        horsChub.push(`${r.method()} ${path}`);
      }
    });

    await page.goto(site + '/mon-projet-de-vie/objectif', { waitUntil: 'networkidle' });
    const wealth = page.locator('#astra-wealth');
    const savings = page.locator('#astra-savings');
    const horizon = page.locator('.astra-cap-fields input[inputmode="numeric"]');
    assert.equal(await wealth.inputValue(), '50000');
    const years = (await horizon.inputValue()) === '11' ? '12' : '11';
    await wealth.fill('65000');
    await savings.fill('250');
    await horizon.fill(years);
    await horizon.blur();
    await page.getByRole('button', { name: 'Enregistrer ce cap' }).click();
    await page.locator('.astra-cap-status:not(.is-error)').waitFor();

    // Après rechargement, seules les données persistées peuvent remplir le formulaire.
    await page.reload({ waitUntil: 'networkidle' });
    assert.equal(await wealth.inputValue(), '65000');
    assert.equal(await savings.inputValue(), '250');
    assert.equal(await horizon.inputValue(), years);
    assert.deepEqual(writes, ['CHUB.VISION.MODIFIER']);
    assert.deepEqual(horsChub, [], `Appels navigateur hors CHUB détectés : ${horsChub.join(', ')}`);
    console.log('✓ Mon projet de vie · une commande pour le patrimoine visé, l’épargne et l’horizon, relus après rechargement');
    writes.length = 0;
    const erreurs = [];
    page.on('pageerror', err => erreurs.push(err.message));
    const base = '/mon-projet-de-vie';
    const menu = page.locator('.astra-nav:not(.astra-nav-reglages)');
    const slugs = ['', 'budget', 'mouvements', 'patrimoine', 'objectif', 'calendrier', 'taches', 'projets', 'cloture', 'bilans'];
    assert.deepEqual(await menu.locator('.astra-nav-label').allTextContents(), ['Quotidien', 'Mes projets', 'Cycles']);
    const groupes = [['', 'budget', 'mouvements'], ['patrimoine', 'objectif'], ['calendrier', 'taches'], ['projets'], ['cloture', 'bilans']];
    const chemin = slug => base + (slug ? '/' + slug : '');
    const verifierMenu = async actif => {
      const reglages = page.locator('.astra-nav-reglages a.navigation-settings-link');
      assert.deepEqual((await reglages.allTextContents()).map(label => label.trim()),
        ['Vue d’ensemble', 'Calculs', 'Écriture', 'Règles et paramètres', 'Contrôle', 'RJSF TM']);
      assert.equal(await reglages.locator('[data-astra-icon]:visible').count(), 6);
      assert.equal(await page.locator('.sidebar a.navigation-settings-link[data-navigation-level="detail"]').count(), 0);
      const visibles = groupes.flatMap(groupe => groupe.includes(actif) ? groupe : groupe.slice(0, 1));
      assert.deepEqual(await menu.locator('a').evaluateAll(links => links.map(a => new URL(a.href).pathname)), visibles.map(chemin));
      assert.equal(await menu.locator('a.nav-enfant > [data-astra-icon]:first-child:visible').count(), visibles.length - groupes.length);
    };
    // Vérifier la projection renseignée et les versements, y compris dans le composant de présentation imbriqué.
    async function verifierCadres(haut, bas) {
      for (const width of [390, 1024, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        const cadre = await page.locator(haut).boundingBox();
        const detail = await page.locator(bas).boundingBox();
        assert.ok(cadre && detail && detail.y >= cadre.y + cadre.height + 8, haut + ' : séparation des cadres à ' + width);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Débordement à ' + width);
        if (width === 1440) {
          const rail = await page.locator('.astra-rail').boundingBox();
          assert.ok(rail && Math.abs(cadre.y - rail.y) < 2, 'Alignement du panneau et du contenu');
        }
      }
    }
    await verifierCadres('.astra-cap', '.astra-goal-grid');
    await verifierMenu('objectif');
    await page.goto(site + base, { waitUntil: 'networkidle' });
    await verifierMenu('');
    await page.reload({ waitUntil: 'networkidle' });
    await verifierMenu('');
    const ouvrir = async slug => {
      await menu.locator('a[href="' + chemin(slug) + '"], a[href^="' + chemin(slug) + '?"]').click();
      await page.locator('mpv-' + (slug || 'quotidien')).waitFor({ state: 'attached' });
      await page.waitForLoadState('networkidle');
      assert.equal(await menu.locator('a[aria-current="page"]').count(), 1, slug);
      assert.equal(await page.locator('mpv-cadre a[href^="/bpm-astra"]').count(), 0, slug);
      assert.doesNotMatch(await page.locator('body').innerText(), /libelle\.[a-z]+\./, slug);
    };
    for (const slug of slugs) {
      await ouvrir(slug);
      await verifierMenu(slug);
      if (slug === 'patrimoine') {
        await verifierCadres('.astra-wealth-hero', '.astra-wealth-grid');
        const lignes = page.locator('.astra-closure-list a');
        assert.ok(await lignes.count());
        assert.ok(await lignes.evaluateAll(liens => liens.every(lien =>
          lien.querySelector('.astra-closure-bar').getBoundingClientRect().top >=
          lien.querySelector('.astra-closure-name').getBoundingClientRect().bottom)), 'La barre doit rester sous la date');
      }
      if (process.env.MPV_CAPTURE && (!slug || slug === 'mouvements')) {
        await page.mouse.move(0, 0);
        await page.screenshot({ animations: 'disabled', path: process.env.MPV_CAPTURE + '/' + (slug || 'accueil') + '.png' });
      }
    }
    const acces = page.locator('.astra-nav-reglages a.navigation-settings-link');
    for (let i = 0; i < 6; i++) {
      const lien = await acces.nth(i).getAttribute('href');
      await acces.nth(i).click();
      await page.waitForURL(site + lien);
      await acces.nth(i).and(page.locator('[aria-current="page"]')).waitFor();
      await verifierMenu();
      assert.equal(await page.locator('.astra-nav:not(.astra-nav-reglages) ~ .astra-nav-reglages').count(), 1);
    }
    await page.reload({ waitUntil: 'networkidle' });
    await verifierMenu();
    await ouvrir('');
    await verifierMenu('');
    console.log('✓ Réglages et RJSF TM · menu principal conservé au-dessus des six accès, rechargement et retour');
    console.log('✓ Mon projet de vie · dix pages, ouverture exclusive du groupe actif et icônes des sous-pages');
    const now = new Date();
    const month = offset => new Date(Date.UTC(now.getFullYear(), now.getMonth() + offset, 1)).toISOString().slice(0, 7);
    const ancienne = async (path, volet, periode = month(-1)) => {
      await page.goto(site + base + '/plafonds' + path + '?period=' + periode, { waitUntil: 'networkidle' });
      const url = new URL(page.url());
      assert.equal(url.pathname, base + '/mouvements');
      assert.equal(url.searchParams.get('volet'), volet);
      assert.equal(url.searchParams.get('period'), periode);
    };
    await ancienne('/std:logement', 'poste');
    await page.locator('mpv-poste rjs-metric-tiles').first().waitFor({ state: 'attached' });
    await ancienne('/postes', 'postes');
    const form = page.locator('#mpv-center-settings');
    const poste = 'Recette photo';
    await form.locator('input').fill(poste);
    await form.locator('button[type=submit]').click();
    await page.locator('.bc-table th a', { hasText: poste }).waitFor();

    // Le jeu de Camille laisse volontairement le dernier cycle en attente. Respecter le verrou avant la saisie.
    const cloture = await chub.demande('CHUB.CLOTURE.DIRECTE.EXECUTER', {
      entree: { periodKey: month(-1) },
      contexte: { requestKey: 'mpv-cloture-recette' },
      userId: camille.id,
    });
    assert.ok(cloture.ok, JSON.stringify(cloture.body));
    await page.goto(site + base + '/budget', { waitUntil: 'networkidle' });
    await page.locator('.bt-edit').click();
    await page.locator('.bm-add', { hasText: 'Entrée récurrente' }).first().click();
    const entree = page.locator('.bm-row.is-new.bm-income');
    await entree.locator('[maxlength]').fill('Recette mensuelle');
    await entree.locator('input.num').fill('2350');
    await entree.locator('.bt-row-actions button').click();
    await entree.waitFor({ state: 'detached' });
    const { averageIncomeCents } = (await chub.demande('CHUB.BUDGET.TYPE.LIRE', { userId: camille.id })).donnees;
    assert.equal(averageIncomeCents, 235000);
    await page.reload({ waitUntil: 'networkidle' });
    if (await page.locator('.bt-edit').isVisible()) await page.locator('.bt-edit').click();
    await page.locator('.bm-add', { hasText: 'Dépense récurrente' }).first().click();
    const ligne = page.locator('.bm-row.is-new');
    await ligne.locator('[maxlength]').fill('Abonnement photo');
    await ligne.locator('input.num').fill('42');
    await ligne.locator('[data-field="Centre"] select').selectOption({ label: poste });
    await ligne.locator('.bt-row-actions button').click();
    await ligne.waitFor({ state: 'detached' });
    await ancienne('', 'plafonds', month(0));
    const row = page.locator('.caps-row').filter({ hasText: poste });
    const amount = page.locator('bpm-cap-dialog input[name=capAmount]');
    if (process.env.MPV_CAPTURE) await page.screenshot({ animations: 'disabled', path: process.env.MPV_CAPTURE + '/plafonds.png' });
    await row.locator('.caps-gauge').click();
    assert.equal(Math.round(Number((await amount.inputValue()).replace(',', '.')) * 100), averageIncomeCents);
    if (process.env.MPV_CAPTURE) await page.screenshot({ animations: 'disabled', path: process.env.MPV_CAPTURE + '/edition.png' });
    await amount.fill('123');
    await page.locator('bpm-cap-dialog button[type=submit]').click();
    await amount.waitFor({ state: 'detached' });
    await page.reload({ waitUntil: 'networkidle' });
    await row.locator('.caps-edit').click();
    assert.equal(await amount.inputValue(), '123');
    await page.locator('.cd-remove').click();
    await row.locator('.caps-set').waitFor();
    await page.locator('[data-volet=registre]').click();
    await page.locator('.mpv-cap-trigger').first().click();
    await amount.waitFor();
    await page.locator('bpm-cap-dialog .cd-actions button', { hasText: 'Annuler' }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    for (const volet of ['plafonds', 'postes', 'registre']) {
      await page.locator('[data-volet=' + volet + ']').click();
      await page.locator('mpv-' + volet).waitFor({ state: 'attached' });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), volet);
    }
    // Une première ouverture sans catalogue HTTP de textes (par exemple avant authentification) utilise les originaux.
    const blockTextes = (route) => {
      const body = route.request().postDataJSON?.() ?? null;
      if (body?.demande === 'CHUB.REGLAGES.TEXTES.LIRE' || body?.demande === 'CHUB.REGLAGES.BOOTSTRAP.LIRE') {
        return route.fulfill({ status: 503, json: {} });
      }
      return route.continue();
    };
    await page.route('**/api/chub/demande', blockTextes);
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('mpv-registre').waitFor({ state: 'attached' });
    assert.equal(await page.locator('[data-volet="postes"]').innerText(), 'Postes et sources');
    assert.doesNotMatch(await page.locator('body').innerText(), /libelle\.[a-z]+\./);
    assert.deepEqual(erreurs, []);
    console.log('✓ Mouvements · anciens liens, poste, charge récurrente, plafond initial, ajustement, relecture, retrait et écran étroit');
    await page.unroute('**/api/chub/demande', blockTextes);
    for (const [route, zone] of [
      ['droits', '.astra-historique-scroll'],
      ['calculs-champs', '.astra-historique-scroll'],
      ['calculs', '.astra-calculs-scroll'],
      ['rjsf-zones', '.astra-calculs-scroll'],
    ]) {
      await page.goto(site + '/reglages/' + route, { waitUntil: 'networkidle' });
      const tableau = page.locator(zone).first();
      await tableau.locator('table').waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, route);
      assert.equal(await tableau.evaluate(el => {
        el.scrollLeft = 100;
        return el.scrollWidth <= el.clientWidth || el.scrollLeft > 0;
      }), true, 'Défilement local indisponible sur ' + route);
    }
    assert.deepEqual(erreurs, []);
    console.log('✓ Réglages · tableaux consultables sans élargir la page sur mobile');
    assert.deepEqual(horsChub, [], `Appels navigateur hors CHUB détectés sur MPV/Réglages : ${horsChub.join(', ')}`);
  } finally {
    await browser.close();
  }
}
