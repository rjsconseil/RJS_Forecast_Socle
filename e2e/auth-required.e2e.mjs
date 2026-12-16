// Parcours E2E navigateur sous SOCLE_AUTH=required + SOCLE_USE_MANIFEST=1 (Axe 5) :
// vérifie redirection /connexion, refus 401 anonyme, inscription/connexion, accès protégé, déconnexion.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createSocle } from '../api/src/socle/index.mjs';
import { SOCLE_MODULES } from '../api/src/modules/index.mjs';
import { createHttpHandler } from '../api/src/http.mjs';
import { createSiteServer } from '../scripts/site-server.mjs';

process.env.SOCLE_USE_MANIFEST = '1';
process.env.SOCLE_AUTH_SECRET = 'e2e-auth-required-secret-minimum-32-chars-ok';

const dir = mkdtempSync(join(tmpdir(), 'e2e-auth-req-'));
const dataFile = join(dir, 'auth.sqlite');
const socle = await createSocle({ dataFile, modules: SOCLE_MODULES, engine: 'sqlite' });
const handler = createHttpHandler(socle, { dataFile, authMode: 'required' });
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
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

  // 1. Requête API protégée sans session → 401
  const anonApi = await page.request.get(`${base}/api/bpm/summary`);
  assert.equal(anonApi.status(), 401, '/api/bpm/summary doit renvoyer 401 sans session');

  // 2. Navigation sur une page protégée sans session → redirection automatique vers /connexion
  await page.goto(`${base}/bpm-astra/tableau-de-bord`, { waitUntil: 'domcontentloaded' });
  await page.waitForURL((u) => u.pathname.startsWith('/connexion'), { timeout: 10000 });

  // 3. Inscription via POST /api/auth/register depuis le contexte navigateur (pose le cookie HttpOnly)
  const reg = await page.request.post(`${base}/api/auth/register`, {
    headers: { origin: base, 'content-type': 'application/json' },
    data: {
      requestKey: 'e2e-auth-reg-1',
      label: 'Camille Auth',
      userType: 'individuel',
      openingStock: 50000,
      email: 'camille.auth@example.test',
      password: 'PasswordAuth123!',
    },
  });
  assert.equal(reg.status(), 201);

  // 4. Accès à une page protégée avec la session → reste sur /bpm-astra et /api/bpm/summary répond 200
  const authApi = await page.request.get(`${base}/api/bpm/summary`);
  assert.equal(authApi.status(), 200);
  await page.goto(`${base}/bpm-astra/tableau-de-bord`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !window.location.pathname.startsWith('/connexion'), { timeout: 10000 });

  // 5. Déconnexion → /api/bpm/summary repasse à 401 et redirection vers /connexion
  const out = await page.request.post(`${base}/api/auth/logout`, { headers: { origin: base } });
  assert.equal(out.status(), 200);
  assert.equal((await page.request.get(`${base}/api/bpm/summary`)).status(), 401);
  await page.goto(`${base}/bpm-astra/tableau-de-bord`, { waitUntil: 'domcontentloaded' });
  await page.waitForURL((u) => u.pathname.startsWith('/connexion'), { timeout: 10000 });

  console.log('✓ e2e:auth (SOCLE_AUTH=required + SOCLE_USE_MANIFEST=1) : 5/5 étapes validées.');
} finally {
  await browser.close();
  await new Promise((r) => siteServer.close(r));
  await handler.close();
  await new Promise((r) => apiServer.close(r));
  await socle.close();
  rmSync(dir, { recursive: true, force: true });
}
