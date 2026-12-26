// Parcours d'une application autonome dans Chromium (`npm run e2e:app -- <clé>`), en lecture seule sur 1440×900 et 390×844.
// Remplace l'ancien e2e/astra.e2e.mjs (BPM-Astra supprimé).
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';
import { inscriptions } from '../scripts/inscriptions.mjs';

const base = process.env.BPM_BASE_URL ?? 'http://localhost:4300';
const chrome = process.env.CHROME_PATH
  ?? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(existsSync)
  ?? chromium.executablePath();
assert(chrome && existsSync(chrome), 'Navigateur introuvable : indiquez CHROME_PATH.');

const apps = await inscriptions();
const only = process.env.E2E_APP ? apps.find((a) => a.cle === process.env.E2E_APP) : null;
assert(!process.env.E2E_APP || only, `Application inconnue : ${process.env.E2E_APP} (inscrites : ${apps.map((a) => a.cle).join(', ')})`);
const cibles = only ? [only] : apps;

const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });
const profils = (await chub.demande('CHUB.PROFILS.LISTER')).donnees;
const profil = profils.find((u) => u.label.startsWith('TEST PROJETS')) ?? profils[0];
assert.ok(profil, 'Aucun profil disponible pour le parcours application autonome.');

const browser = await chromium.launch({ executablePath: chrome, headless: true });
const echecs = [];
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce', locale: 'fr-FR' });
    await context.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), profil.id);
    const page = await context.newPage();
    page.on('pageerror', (e) => echecs.push(`pageerror (${viewport.width}px) : ${e.message}`));
    for (const app of cibles) {
      for (const p of app.pages) {
        const url = `${base}/mon-projet-de-vie/${p.slug}`;
        await page.goto(url, { waitUntil: 'networkidle' });
        await page.locator('main h1').first().waitFor({ timeout: 10000 });
        const debord = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (debord > 0) echecs.push(`${app.cle} /${p.slug} (${viewport.width}px) : déborde de ${debord} px`);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}
assert.deepEqual(echecs, [], `Parcours application autonome :\n  ${echecs.join('\n  ')}`);
console.log(`✓ Parcours application(s) autonome(s) : ${cibles.map((a) => a.cle).join(', ')} (1440px & 390px)`);
