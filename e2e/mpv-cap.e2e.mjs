// Seul le serveur temporaire de scripts/e2e-ci.mjs appelle ce scénario d'écriture.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

export async function checkMpvCap(site, chrome) {
  const health = await fetch(site + '/api/health').then((r) => r.json());
  assert.equal(health.engine, 'sqlite');
  assert.equal(health.auth, 'local');
  const users = await fetch(site + '/api/users').then((r) => r.json());
  const camille = users.find((u) => u.label === 'Camille Martin');
  assert.ok(camille, 'Profil de recette absent');

  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(10000);
    await page.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), camille.id);
    const writes = [];
    page.on('request', (r) => {
      const path = new URL(r.url()).pathname;
      if (path.startsWith('/api/bpm/') && r.method() !== 'GET') writes.push(r.method() + ' ' + path);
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
    assert.deepEqual(writes, ['PUT /api/bpm/vision']);
    console.log('✓ Mon projet de vie · une commande pour le patrimoine visé, l’épargne et l’horizon, relus après rechargement');
  } finally {
    await browser.close();
  }
}
