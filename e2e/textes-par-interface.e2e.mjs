// Chaque interface ne charge que ses propres textes. Dans une même fenêtre, sans rechargement, on passe d'une interface à
// l'autre : le site demande alors ce qui lui manque, une seule fois, avant d'afficher la page. Aucun écran ne montre une clé.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

const CLE = /(?<![\w.-])(?:libelle|aide|message|meteo)\.[\w-]+\.[\w.-]+/;

export async function checkTextes(site, chrome) {
  const profils = (await createChubClient({ base: site, catalogue: CHUB_CATALOGUE }).demande('CHUB.PROFILS.LISTER')).donnees;
  const foyer = profils.find((u) => u.label.startsWith('TEST PROJETS'));
  assert.ok(foyer, 'Foyer d’essai des projets absent');
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  const erreurs = [];
  /** Une fenêtre ouverte à une adresse ; `aller` suit un lien et rend les lectures de textes que ce passage a coûtées. */
  const ouvrir = async (adresse, profil) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.setDefaultTimeout(12000);
    if (profil) await page.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), profil);
    page.on('pageerror', (e) => erreurs.push(e.message));
    let lectures = [];
    page.on('request', (r) => {
      const { demande, entree } = r.url().endsWith('/api/chub/demande') ? r.postDataJSON() : {};
      if (/^CHUB\.REGLAGES\.(BOOTSTRAP|TEXTES)\.LIRE$/.test(demande)) lectures.push(entree ?? 'tout');
    });
    const verifier = async (ou) => {
      await page.locator('main h1').first().waitFor();
      const visible = await page.evaluate(() => [document.title, document.body.innerText, ...[...document.querySelectorAll('[title], [aria-label], [placeholder]')].flatMap((e) => [e.title, e.ariaLabel, e.getAttribute('placeholder')])].join('\n'));
      assert.doesNotMatch(visible, CLE, `${ou} montre une clé de texte`);
      const cout = lectures;
      lectures = [];
      return cout;
    };
    const aller = async (vers) => {
      const avant = await page.locator('main router-outlet + *').evaluate((e) => e.tagName);
      await page.evaluate((a) => { history.pushState(null, '', a); dispatchEvent(new PopStateEvent('popstate')); }, vers);
      await page.waitForFunction((nom) => { const e = document.querySelector('main router-outlet + *'); return e && e.tagName !== nom; }, avant);
      return verifier(vers);
    };
    await page.goto(site + adresse, { waitUntil: 'load' });
    return { page, aller, cout: await verifier(adresse) };
  };
  try {
    const { page, aller, cout } = await ouvrir('/mon-projet-de-vie', foyer.id);
    assert.deepEqual(cout, [{ interface: 'mon-projet-de-vie' }], 'à l’ouverture, une seule lecture : les textes communs et ceux de l’interface');
    assert.deepEqual(await aller('/famille'), [{ interface: 'famille', deja: 'mon-projet-de-vie' }]);
    assert.deepEqual(await aller('/modules'), [], 'une page commune n’a rien à demander');
    assert.deepEqual(await aller('/financement'), [{ interface: 'financement', deja: 'mon-projet-de-vie,famille' }]);
    assert.deepEqual(await aller('/mon-projet-de-vie'), [], 'textes déjà là');
    assert.deepEqual(await aller('/reglages/ensemble'), ['tout'], 'Réglages montre les textes de toutes les interfaces');
    await page.close();

    // Un visiteur : « Démarrer un projet » est une page de Mon projet de vie, hors de son adresse. Si la lecture échoue, les textes d'origine.
    const visiteur = await ouvrir('/famille');
    await visiteur.page.route('**/api/chub/demande', (route) => (route.request().postDataJSON().demande === 'CHUB.REGLAGES.TEXTES.LIRE' ? route.fulfill({ status: 503, json: {} }) : route.continue()));
    assert.deepEqual(await visiteur.aller('/creer'), [{ interface: 'mon-projet-de-vie', deja: 'famille' }]);
    await visiteur.page.unrouteAll();
    await visiteur.aller('/modules');
    assert.deepEqual(await visiteur.aller('/creer'), [{ interface: 'mon-projet-de-vie', deja: 'famille' }], 'la lecture manquée repart à l’ouverture suivante');
    assert.deepEqual(erreurs, []);
    console.log('✓ Textes par interface : à chaque passage, seulement ce qui manque, une seule fois ; aucune clé affichée, même lecture en échec');
  } finally {
    await browser.close();
  }
}
