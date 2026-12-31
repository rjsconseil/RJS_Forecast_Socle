// Parcours E2E navigateur sous SOCLE_AUTH=required + SOCLE_USE_MANIFEST=1 (Axe 5 + Portes CHUB #3/#4) :
// vérifie fermeture 404 des routes directes, refus 401 CHUB anonyme, redirection /connexion, inscription/connexion
// via CHUB, accès protégé avec 0 appel navigateur hors CHUB, déconnexion.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createSocle } from '../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../api/src/modules/index.mjs';
import { createHttpHandler } from '../m_moteur/api/m_services/m_http.mjs';
import { createSiteServer } from '../scripts/site-server.mjs';
import { ouvrirBaseEssai } from '../m_moteur/base-de-donnees/m_test_database.mjs';

process.env.SOCLE_USE_MANIFEST = '1';
process.env.SOCLE_AUTH_SECRET = 'e2e-auth-required-secret-minimum-32-chars-ok';

const essai = await ouvrirBaseEssai();
const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
const handler = createHttpHandler(socle, { authMode: 'required' });
const apiServer = createServer(handler);
await new Promise((r) => apiServer.listen(0, '127.0.0.1', r));
const apiPort = apiServer.address().port;

const siteServer = createSiteServer({
  upstreams: [{ url: `http://127.0.0.1:${apiPort}`, host: '127.0.0.1', port: apiPort }],
  healthPollMs: 0,
});
await new Promise((r) => siteServer.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${siteServer.address().port}`;

const chrome = process.env.CHROME_PATH
  ?? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(existsSync)
  ?? chromium.executablePath();
const browser = await chromium.launch({ executablePath: chrome, headless: true });

try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const consoleErrors = [];
  const horsChub = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('request', (r) => {
    const p = new URL(r.url()).pathname;
    if (p.startsWith('/api/') && !p.startsWith('/api/chub/')) horsChub.push(`${r.method()} ${p}`);
  });

  const chubPost = (demande, entree, contexte) => page.request.post(`${base}/api/chub/demande`, {
    headers: { origin: base, 'content-type': 'application/json' },
    data: { demande, ...(entree ? { entree } : {}), ...(contexte ? { contexte } : {}) },
  });

  // 1. Route directe historique fermée (404) et demande CHUB protégée sans session → 401
  assert.equal((await page.request.get(`${base}/api/mon-projet-de-vie/summary`)).status(), 404, 'Route directe /api/mon-projet-de-vie/summary doit être fermée en 404');
  const anonApi = await chubPost('CHUB.PILOTAGE.SYNTHESE.LIRE');
  assert.equal(anonApi.status(), 401, 'CHUB.PILOTAGE.SYNTHESE.LIRE doit renvoyer 401 sans session');

  // 2. Navigation sur une page protégée sans session → redirection automatique vers /connexion
  await page.goto(`${base}/mon-projet-de-vie`, { waitUntil: 'domcontentloaded' });
  await page.waitForURL((u) => u.pathname.startsWith('/connexion'), { timeout: 10000 });

  // 3. Inscription via CHUB.SESSION.INSCRIRE depuis le contexte navigateur (pose le cookie HttpOnly)
  const reg = await chubPost(
    'CHUB.SESSION.INSCRIRE',
    {
      label: 'Camille Auth',
      userType: 'individuel',
      openingStock: 50000,
      email: 'camille.auth@example.test',
      password: 'PasswordAuth123!',
    },
    { requestKey: 'e2e-auth-reg-1' },
  );
  assert.equal(reg.status(), 201);

  // 4. Accès à une page protégée avec la session → reste sur /bpm-astra et CHUB.PILOTAGE.SYNTHESE.LIRE répond 200
  const authApi = await chubPost('CHUB.PILOTAGE.SYNTHESE.LIRE');
  assert.equal(authApi.status(), 200);
  await page.goto(`${base}/mon-projet-de-vie`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !window.location.pathname.startsWith('/connexion'), { timeout: 10000 });
  await page.waitForLoadState('networkidle');

  // 5. Déconnexion via CHUB.SESSION.DECONNECTER → CHUB.PILOTAGE.SYNTHESE.LIRE repasse à 401 et redirection vers /connexion
  const out = await chubPost('CHUB.SESSION.DECONNECTER');
  assert.equal(out.status(), 200);
  assert.equal((await chubPost('CHUB.PILOTAGE.SYNTHESE.LIRE')).status(), 401);
  await page.goto(`${base}/mon-projet-de-vie`, { waitUntil: 'domcontentloaded' });
  await page.waitForURL((u) => u.pathname.startsWith('/connexion'), { timeout: 10000 });

  assert.deepEqual(horsChub, [], `Appels navigateur hors CHUB détectés : ${horsChub.join(', ')}`);
  console.log('✓ e2e:auth (SOCLE_AUTH=required + SOCLE_USE_MANIFEST=1 + 100 % CHUB) : 5/5 étapes validées.');
} finally {
  await browser.close();
  await new Promise((r) => siteServer.close(r));
  await handler.close();
  await new Promise((r) => apiServer.close(r));
  await socle.close();
  await essai.supprimer();
}
