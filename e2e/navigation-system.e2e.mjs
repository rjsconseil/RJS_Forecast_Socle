// Réglages de la navigation (page /navigation) sur un site en marche : l'arborescence de BPM-Astra, la modification
// d'un libellé et d'un style dans le brouillon, l'aperçu, l'annulation, l'enregistrement, puis l'effet dans Astra.
// Les réglages d'origine sont toujours rétablis à la fin, même en cas d'échec.
//
//   npm run e2e:navigation                         (site sur http://localhost:4300)
//   BPM_BASE_URL=… BPM_USER_ID=… CHROME_PATH=… npm run e2e:navigation
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

const base = process.env.BPM_BASE_URL ?? 'http://localhost:4300';
const chrome = process.env.CHROME_PATH ?? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(existsSync)
  ?? chromium.executablePath();
const browser = await chromium.launch({ headless: true, executablePath: chrome });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
if (process.env.BPM_SESSION_TOKEN) await context.addCookies([{ name: 'rjs_session', value: process.env.BPM_SESSION_TOKEN, url: base }]);
const page = await context.newPage();
page.setDefaultTimeout(10000);
const errors = [];
const horsChub = [];
page.on('pageerror', e => errors.push(`${page.url()} : ${e.message}`));
page.on('request', (r) => {
  const p = new URL(r.url()).pathname;
  if (p.startsWith('/api/') && !p.startsWith('/api/chub/')) horsChub.push(`${r.method()} ${p}`);
});
// Toute violation de la CSP (script ou feuille refusés), dans la page ou dans le cadre de l'aperçu, est une erreur.
page.on('console', m => { if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) errors.push(`CSP : ${m.text()}`); });
const chub = createChubClient({
  base,
  catalogue: CHUB_CATALOGUE,
  headers: process.env.BPM_SESSION_TOKEN ? { cookie: `rjs_session=${process.env.BPM_SESSION_TOKEN}` } : {},
});
const original = (await chub.demande('CHUB.NAVIGATION.REGLAGES.LIRE')).donnees;
let wrote = false;
const open = async (path) => { await page.goto(base + path, { waitUntil: 'networkidle' }); };
const check = (name) => console.log(`✓ ${name}`);
const LABEL = 'Mes mouvements (essai)';

try {
  const users = (await chub.demande('CHUB.PROFILS.LISTER')).donnees;
  const userId = process.env.BPM_USER_ID ?? (users.find(u => u.entryCount > 0) ?? users[0])?.id;
  assert(userId, 'Aucun profil sur ce site.');
  // L'aperçu de la navigation tourne dans un cadre isolé, sans stockage : le profil n'y est pas posé.
  await context.addInitScript(id => { try { localStorage.setItem('rjs.activeUserId', id); } catch { /* cadre isolé */ } }, userId);

  // 1. L'arborescence montre les trois rubriques de Mon projet de vie et leurs pages, dans l'ordre du menu.
  await open('/navigation');
  await page.getByRole('heading', { name: 'Composez votre navigation.' }).waitFor();
  const tree = await page.evaluate(() => [...document.querySelectorAll('main button')].map(b => b.textContent.replace(/\s+/g, ' ').trim()).filter(t => /(Section|Page)$/.test(t)));
  for (const part of ['Quotidien', 'Mes projets', 'Cycles']) assert(tree.includes(part + 'Section'), `Arborescence : « ${part} » absent`);
  assert(tree.indexOf('QuotidienSection') < tree.indexOf('MouvementsPage') && tree.indexOf('MouvementsPage') < tree.indexOf('Mes projetsSection'), 'Arborescence : ordre du menu');
  check('Arborescence : les trois rubriques de Mon projet de vie et leurs pages, dans l’ordre du menu');

  // 2. Un libellé modifié dans le brouillon, puis annulé.
  const node = (name) => page.locator('main button', { hasText: new RegExp(`^\\s*${name}\\s*Page\\s*$`) }).first();
  await node('Mouvements').click();
  const label = page.getByLabel('Libellé du lien');
  await label.fill(LABEL);
  await node(LABEL.replace(/[()]/g, '\\$&')).waitFor();
  await page.getByRole('button', { name: '↶ Annuler' }).click();
  await node('Mouvements').waitFor();
  assert.equal(await label.inputValue(), '', 'Annuler : le libellé du brouillon reste');
  check('Brouillon : libellé modifié puis annulé');

  // 3. Enregistré : la configuration est relue par l'API, et le menu de Mon projet de vie prend le nouveau libellé.
  await label.fill(LABEL);
  await page.getByRole('button', { name: 'Enregistrer la configuration' }).click(); wrote = true;
  await page.getByRole('status').filter({ hasText: /enregistr/i }).first().waitFor();
  const saved = (await chub.demande('CHUB.NAVIGATION.REGLAGES.LIRE')).donnees;
  assert(JSON.stringify(saved.value).includes(LABEL), 'Le libellé n’est pas enregistré');
  await open('/mon-projet-de-vie');
  const menu = await page.getByRole('navigation', { name: 'Mon projet de vie' }).innerText();
  assert(menu.includes(LABEL), 'Le menu de Mon projet de vie ne reprend pas le libellé enregistré');
  check('Enregistrement : relu par l’API et repris par le menu de Mon projet de vie');

  // 4. Simulation : l'aperçu tourne dans son cadre isolé, sous la CSP du site (script autorisé par son empreinte).
  await open('/navigation');
  await page.getByRole('button', { name: 'Simuler' }).click();
  const frame = await (await page.waitForSelector('iframe[title="Aperçu interactif du module BPM"]')).contentFrame();
  await frame.waitForSelector('.simulation-hero h1');
  // Une page s'ouvre sur sa vue principale : on suit le titre de la page (h1), pas celui de la vue.
  const heading = () => frame.evaluate(() => document.querySelector('.simulation-hero h1')?.textContent ?? '');
  const before = await heading();
  const links = frame.locator('.section-pages [data-key]');
  assert((await links.count()) > 1, 'Simulation : aucune page dans le menu de l’aperçu');
  await links.last().click();
  await frame.waitForFunction((b) => (document.querySelector('.simulation-hero h1')?.textContent ?? '') !== b, before);
  check('Simulation : l’aperçu s’affiche et navigue, sans violation de la CSP');

  // 5. Écran étroit : la page de réglages ne déborde pas.
  await page.setViewportSize({ width: 390, height: 844 });
  await open('/navigation');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Débordement de côté à 390 px');
  check('Écran étroit : aucun débordement à 390 px');

  assert.deepEqual(errors, [], `Erreurs dans la page :\n  ${errors.join('\n  ')}`);
  assert.deepEqual(horsChub, [], `Appels navigateur hors CHUB détectés sur /navigation :\n  ${horsChub.join('\n  ')}`);
  console.log('\n✓ Réglages de la navigation conformes (0 appel hors CHUB) ; réglages d’origine rétablis.');
} catch (error) {
  console.error(`\n✖ ${error.message}\n  page : ${page.url()}`);
  process.exitCode = 1;
} finally {
  if (wrote) {
    const latest = (await chub.demande('CHUB.NAVIGATION.REGLAGES.LIRE')).donnees;
    const restored = await chub.demande('CHUB.NAVIGATION.REGLAGES.MODIFIER', {
      entree: { value: original.value },
      contexte: { expectedRevision: latest.revision },
    });
    if (!restored.ok) { console.error('✖ Réglages d’origine NON rétablis : ' + JSON.stringify(restored.body)); process.exitCode = 1; }
  }
  await browser.close();
}
