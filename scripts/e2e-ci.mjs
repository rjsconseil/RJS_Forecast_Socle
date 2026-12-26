// Tests d'interface en intégration continue (et dans le cloud) : le site construit, servi comme en production
// (scripts/site-server.mjs, avec ses en-têtes de sécurité et sa CSP), une API de recette sur une base d'essai
// PostgreSQL jetable (SOCLE_PG_URL_ESSAIS, voir base-de-donnees/moteur/m_base_essai.mjs),
// les jeux d'essai, puis les tests d'interface dans Chromium : réglages de la
// navigation, cap de Mon projet de vie et scénario des projets de la vie de bout en bout.
//   npm run build && npm run e2e:ci
// Navigateur : CHROME_PATH, sinon celui de playwright-core (`npx playwright-core install chromium`).
// Aucune donnée réelle n'est lue ni écrite.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { checkMpv } from '../e2e/mon-projet-de-vie.e2e.mjs';
import { checkEcrans } from '../e2e/ecrans.visuel.mjs';
import { checkA11y } from '../e2e/a11y.e2e.mjs';
import { checkGestes } from '../e2e/gestes.e2e.mjs';
import { checkChubIntegral } from '../e2e/chub-integral.e2e.mjs';
import { checkTextes } from '../e2e/textes-par-interface.e2e.mjs';
import { FICHES, chargerPiece } from '../shared/moteur/m_inscriptions.mjs';
import { ouvrirBaseEssai } from '../base-de-donnees/moteur/m_base_essai.mjs';
import { etapesDuLotE2e, lireLotE2e } from './e2e-lots.mjs';

const root = resolve(import.meta.dirname, '..');
assert(existsSync(join(root, 'web/dist/web/browser/index.html')), 'Site non construit : lancer d’abord npm run build.');
delete process.env.SOCLE_TODAY;
const chrome = process.env.CHROME_PATH ?? ['/opt/pw-browsers/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
  ?? (await import('playwright-core')).chromium.executablePath();
assert(chrome && existsSync(chrome), 'Navigateur introuvable : CHROME_PATH, ou npx playwright-core install chromium.');

const dir = await mkdtemp(join(tmpdir(), 'socle-e2e-'));
const freePort = () => new Promise((res) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });
const children = [];
const start = (args, env) => {
  const child = spawn(process.execPath, args, { cwd: root, env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'inherit'] });
  children.push(child);
  return child;
};
const run = (label, args, env) => new Promise((res, rej) => {
  const child = spawn(process.execPath, args, { cwd: root, env: { ...process.env, ...env }, stdio: 'inherit' });
  child.on('exit', (code) => (code === 0 ? res() : rej(new Error(`${label} (code ${code})`))));
});
async function waitFor(url, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { if ((await fetch(url)).ok) return; } catch { /* pas encore prêt */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Injoignable : ${url}`);
}

const AVEC_PARCOURS = FICHES.filter((f) => f.essais.ecrans);
const parcoursDemande = AVEC_PARCOURS.find((f) => process.argv.includes(`--${f.id}`));
const idxLot = process.argv.indexOf('--lot');
const lotSpec = idxLot >= 0 ? process.argv[idxLot + 1] : process.env.SOCLE_E2E_LOT;
const lot = lireLotE2e(lotSpec);
const modeCible = process.argv.includes('--ecrans') || process.argv.includes('--a11y') || process.argv.includes('--gestes') || process.argv.includes('--mpv') || Boolean(parcoursDemande) || Boolean(process.env.E2E_APP);
const etapes = new Set(lot ? etapesDuLotE2e(lot.index, lot.total) : etapesDuLotE2e(1, 1));
const seulProjets = !modeCible && etapes.size === 1 && etapes.has('projets');
const essai = seulProjets ? null : await ouvrirBaseEssai();

try {
  if (seulProjets) {
    if (lot) console.log(`Lot E2E ${lot.index}/${lot.total} : projets (base et serveurs dédiés)`);
    await run('Projets de la vie, de bout en bout', ['e2e/projets.e2e.mjs'], { CHROME_PATH: chrome, E2E_API_PORT: String(await freePort()), E2E_WEB_PORT: String(await freePort()) });
  } else {
  const apiPort = await freePort();
  const sitePort = await freePort();
  const apiEnv = { J1_API_PORT: String(apiPort), J1_ENABLE_RECETTE_RESET: '1', SOCLE_PG_URL: essai.url, SOCLE_AUTH: 'local', SOCLE_HOST: '127.0.0.1' };
  let api = start(['api/src/server.mjs'], apiEnv);
  start(['scripts/site-server.mjs'], { J1_API_PORT: String(apiPort), SOCLE_SITE_PORT: String(sitePort), SOCLE_SITE_HOST: '127.0.0.1' });
  // Adresses en IPv4 explicite : sur les machines de CI, « localhost » peut désigner ::1, où rien n'écoute.
  const site = `http://127.0.0.1:${sitePort}`;
  await waitFor(`${site}/api/health`);
  await run('Jeux d’essai', ['api/scripts/seed.mjs'], { J1_API_URL: `http://127.0.0.1:${apiPort}` });
  // Puis le foyer des projets de la vie (dix projets financés), écrit API arrêtée (un seul écrivain).
  await new Promise((r) => { api.once('exit', r); api.kill('SIGTERM'); });
  await run('Jeu d’essai des projets', ['api/scripts/seed-projets.mjs', '--base', essai.url]);
  api = start(['api/src/server.mjs'], apiEnv);
  await waitFor(`${site}/api/health`);
  // Le site envoie ses en-têtes de sécurité, et l'API refuse une écriture venue d'un autre site à travers le proxy.
  const page = await fetch(site + '/');
  const csp = page.headers.get('content-security-policy') ?? '';
  assert.match(csp, /frame-ancestors 'none'/, 'CSP du site absente');
  // Balises <style> : seulement avec le nonce de la page, neuf à chaque envoi et recopié sur <app-root ngCspNonce>.
  const nonce = /style-src-elem 'self' 'nonce-([^']+)'/.exec(csp)?.[1];
  assert.ok(nonce && !/style-src(-elem)? [^;]*'unsafe-inline'/.test(csp), 'styles en ligne sans nonce acceptés');
  assert.ok((await page.text()).includes(`ngcspnonce="${nonce}"`), 'nonce absent de la page');
  const again = (await fetch(site + '/')).headers.get('content-security-policy') ?? '';
  assert.ok(!again.includes(nonce), 'le nonce doit changer à chaque envoi');
  const evil = await fetch(site + '/api/chub/demande', {
    method: 'POST',
    headers: { origin: 'https://evil.example', 'content-type': 'text/plain' },
    body: JSON.stringify({ demande: 'CHUB.RECETTE.REINITIALISER' }),
  });
  assert.equal(evil.status, 403, 'une écriture d’un autre site doit être refusée');
  assert.equal((await fetch(site + '/api/mon-projet-de-vie/summary')).status, 404, 'route directe /api/mon-projet-de-vie/summary doit être fermée en 404');
  console.log('✓ En-têtes du site (nonce des styles) et refus des écritures d’un autre site');
  const browserEnv = { BPM_BASE_URL: site, CHROME_PATH: chrome };
  // npm run e2e:app -- <clé> : la seule application autonome demandée (E2E_APP), sans les autres parcours du socle.
  // Les parcours de chaque application inscrite : tous ensemble, ou une seule par `npm run e2e:ci -- --<id>`.
  const parcourir = async (fiche) => (await chargerPiece(fiche.essais.ecrans))(site, chrome);
  if (process.argv.includes('--ecrans')) {
    await checkEcrans(site, chrome);
  } else if (process.argv.includes('--a11y')) {
    await checkA11y(site, chrome);
  } else if (process.argv.includes('--gestes')) {
    await checkGestes(site, chrome);
  } else if (process.argv.includes('--mpv')) {
    await checkMpv(site, chrome);
  } else if (parcoursDemande) {
    await parcourir(parcoursDemande);
  } else if (process.env.E2E_APP) {
    await run(`Tests d’interface de l’application ${process.env.E2E_APP}`, ['e2e/astra.e2e.mjs'], browserEnv);
  } else {
    if (lot) console.log(`Lot E2E ${lot.index}/${lot.total} : ${[...etapes].join(', ')}`);
    // BPM-Astra est une archive (docs/ARCHITECTURE.md § 9, fronts spécialisés) : ses parcours (astra.e2e, bpm-navigation.e2e) ne tournent plus.
    if (etapes.has('navigation')) await run('Réglages de la navigation', ['e2e/navigation-system.e2e.mjs'], browserEnv);
    // Avant les parcours, qui écrivent : les écrans se mesurent sur le jeu d'essai tel quel.
    if (etapes.has('ecrans')) await checkEcrans(site, chrome);
    if (etapes.has('a11y')) await checkA11y(site, chrome);
    if (etapes.has('textes')) await checkTextes(site, chrome);
    if (etapes.has('gestes')) await checkGestes(site, chrome);
    if (etapes.has('mpv')) await checkMpv(site, chrome);
    if (etapes.has('chub')) await checkChubIntegral(site, chrome);
    if (etapes.has('applications')) {
      for (const fiche of AVEC_PARCOURS) await parcourir(fiche);
    }
    // Scénario des projets de mai à novembre : sa propre API et son propre site, sur d'autres ports.
    if (etapes.has('projets')) {
      await run('Projets de la vie, de bout en bout', ['e2e/projets.e2e.mjs'], { CHROME_PATH: chrome, E2E_API_PORT: String(await freePort()), E2E_WEB_PORT: String(await freePort()) });
    }
  }
  }
} catch (err) {
  console.error(err.stack ?? err);
  process.exitCode = 1;
} finally {
  for (const c of children) c.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 500));
  await rm(dir, { recursive: true, force: true });
  await essai?.supprimer();
}
