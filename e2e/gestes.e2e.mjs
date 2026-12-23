// Les gestes courants, refaits de bout en bout comme une personne les fait, sur ordinateur puis sur téléphone :
//   1. noter une dépense prévue, puis la marquer payée ;   2. noter une tâche, puis la terminer ;
//   3. créer un projet de la vie avec son enveloppe ;      4. lire la météo du cycle depuis Mon quotidien ;
//   5. voir ce qui reste à valider avant la clôture.
// Chaque écriture est relue après rechargement de la page. Seul scripts/e2e-ci.mjs l'appelle, sur une base d'essai.
//   npm run build && npm run e2e:gestes      E2E_SHOTS=<dossier> : garde une capture après chaque geste.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createChubClient } from '../api/src/moteur/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';

const FORMATS = [
  { nom: 'ordinateur', options: { viewport: { width: 1440, height: 1000 } } },
  { nom: 'téléphone', options: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
];
const BASE = '/mon-projet-de-vie';

async function gestes(page, site, format, capture) {
  const ouvrir = async (slug = '') => {
    await page.goto(site + BASE + (slug ? '/' + slug : ''), { waitUntil: 'networkidle' });
    await page.locator('main h1').first().waitFor();
  };
  const creer = async (libelle) => {
    await page.locator('.astra-new-button').click();
    await page.locator('.astra-new-menu').getByRole('menuitem', { name: libelle }).click();
    return page.locator('form').filter({ has: page.getByRole('button', { name: 'Annuler', exact: true }) }).last();
  };
  const envoyer = async (form, bouton) => {
    await form.getByRole('button', { name: bouton }).click();
    await form.waitFor({ state: 'detached' });
  };

  const depense = `Marché (${format})`;
  await ouvrir();
  let form = await creer(/^Dépense/);
  await form.locator('[name=label]').fill(depense);
  await form.locator('[name=amount]').fill('12,50');
  await envoyer(form, 'Enregistrer la prévision');
  await ouvrir('mouvements');
  await page.getByRole('button', { name: 'Tout déplier' }).click();
  // La ligne payée quitte le bouton « Payé » ; un plafond dépassé demande d'abord une confirmation.
  const payer = page.getByRole('button', { name: `Marquer payée aujourd’hui : ${depense}` });
  const confirmer = page.getByRole('button', { name: `Confirmer le règlement : ${depense}` });
  await payer.click();
  await payer.waitFor({ state: 'detached' });
  if (await confirmer.count()) await confirmer.click();
  await confirmer.waitFor({ state: 'detached' });
  await ouvrir('mouvements');
  await page.getByRole('button', { name: 'Tout déplier' }).click();
  await page.getByText(depense, { exact: true }).first().waitFor({ state: 'attached' });
  assert.equal(await payer.count(), 0, 'la dépense payée est encore proposée au règlement');
  await capture('1-depense-payee');

  const tache = `Appeler le plombier (${format})`;
  await ouvrir('taches');
  await page.locator('#task-capture-title').fill(tache);
  await page.locator('.task-capture button[type=submit]').click();
  const carte = page.locator('.task-card').filter({ hasText: tache });
  await carte.waitFor();
  await carte.getByLabel('Déplacer vers').selectOption('done');
  await page.locator('[data-column=done] .task-card').filter({ hasText: tache }).or(page.locator('.board-move-feedback:not(:empty)')).first().waitFor();
  await ouvrir('taches');
  assert.equal(await page.locator('[data-column]:not([data-column=done]) .task-card').filter({ hasText: tache }).count(), 0, 'la tâche terminée est encore à faire');
  await capture('2-tache-terminee');

  const projet = `Repeindre la chambre (${format})`;
  await ouvrir();
  form = await creer(/^Projet de la vie/);
  await form.locator('[name=title]').fill(projet);
  await form.locator('[name=amount]').fill('300');
  await envoyer(form, 'Créer le projet');
  await ouvrir('projets');
  await page.getByText(projet, { exact: true }).first().waitFor();
  await capture('3-projet-cree');

  await ouvrir();
  await page.locator(`main a[href*="${BASE}/previsions"]`).filter({ visible: true }).first().click();
  await page.locator('mpv-previsions').waitFor({ state: 'attached' });
  await page.getByRole('heading', { level: 1, name: 'Météo et prévisions' }).waitFor();
  await page.locator('mpv-previsions').getByText('Lecture en cours…').first().waitFor({ state: 'detached' });
  assert.match(await page.locator('mpv-previsions').innerText(), /€/, 'la trésorerie à venir ne montre aucun montant');
  await capture('4-meteo');

  await ouvrir('cloture');
  await page.getByRole('heading', { name: 'À valider avant la clôture' }).waitFor();
  await page.getByRole('button', { name: 'Tout déplier' }).click();
  await page.getByRole('button', { name: 'Clôturer le cycle' }).waitFor();
  await capture('5-cloture');
}

export async function checkGestes(site, chrome) {
  const chub = createChubClient({ base: site, catalogue: CHUB_CATALOGUE });
  const foyer = (await chub.demande('CHUB.PROFILS.LISTER')).donnees.find((u) => u.label.startsWith('TEST PROJETS'));
  assert.ok(foyer, 'Foyer d’essai des projets absent');
  const dossier = process.env.E2E_SHOTS;
  if (dossier) mkdirSync(dossier, { recursive: true });
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  try {
    for (const { nom, options } of FORMATS) {
      const context = await browser.newContext({ ...options, reducedMotion: 'reduce', locale: 'fr-FR', timezoneId: 'Europe/Paris' });
      await context.addInitScript((id) => localStorage.setItem('rjs.activeUserId', id), foyer.id);
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      const erreurs = [];
      page.on('pageerror', (e) => erreurs.push(e.message));
      const capture = async (geste) => {
        if (dossier) await page.screenshot({ path: join(dossier, `${options.viewport.width}-geste-${geste}.png`), fullPage: true });
      };
      await gestes(page, site, `${nom} ${Date.now().toString(36).slice(-4)}`, capture);
      assert.deepEqual(erreurs, [], `Erreurs dans la page (${nom})`);
      await context.close();
      console.log(`✓ Gestes courants sur ${nom} : dépense payée, tâche terminée, projet créé, météo, clôture`);
    }
  } finally {
    await browser.close();
  }
}
