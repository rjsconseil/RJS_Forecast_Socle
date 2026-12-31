// Portes CI #3 & #7 (Tome 10 §19.1) — Fermeture intégrale des routes HTTP directes et observabilité CHUB :
//   - En mode local ET en mode authMode=required (anonyme, membre connecté, administrateur connecté),
//     toutes les routes HTTP historiques hors /api/chub/*, /api/health et /metrics répondent 404 (horsChub: true).
//   - Seuls les 3 transports CHUB (/api/chub/demande, /api/chub/flux, /api/chub/telecharger) + sondes infra restent ouverts.
//   - Les compteurs structurés (`chub.demandes`, `chub.erreurs`, `chub.horsChubRejected`, `parActeur`, `parIssue`)
//     sont remontés sur `CHUB.ADMIN.RUNTIME.LIRE` et sur Prometheus `GET /metrics`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';

const ROUTES_DIRECTES_FERMEES = [
  ['GET', '/api/mon-projet-de-vie/summary'],
  ['GET', '/api/mon-projet-de-vie/meteo'],
  ['POST', '/api/mon-projet-de-vie/operations'],
  ['GET', '/api/budget/cost-centers'],
  ['GET', '/api/projects'],
  ['GET', '/api/tasks'],
  ['GET', '/api/financement/envelopes'],
  ['GET', '/api/patrimoine'],
  ['GET', '/api/calendar/noyau'],
  ['GET', '/api/navigation/settings'],
  ['GET', '/api/aa'],
  ['GET', '/api/reglages/bootstrap'],
  ['GET', '/api/om/objects'],
  ['GET', '/api/users'],
  ['GET', '/api/users/types'],
  ['GET', '/api/auth/status'],
  ['POST', '/api/auth/login'],
  ['GET', '/api/changes'],
  ['GET', '/api/admin/runtime'],
  ['GET', '/api/chub/interface'],
  ['GET', '/api/chub/catalogue'],
];

async function startServer(t, { authMode = 'required' } = {}) {
  const prevSecret = process.env.SOCLE_AUTH_SECRET;
  if (authMode === 'required') process.env.SOCLE_AUTH_SECRET = 'test-fermeture-routes-chub-32-chars-ok';
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
    if (prevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = prevSecret;
  });
  return { socle, base, chub };
}

test('Porte #3 & #7 · fermeture stricte de 100 % des routes directes (même admin) et observabilité CHUB + Prometheus', async (t) => {
  const { socle, base, chub } = await startServer(t, { authMode: 'required' });

  // 1. Inscription d'un administrateur 100 % via CHUB.
  const reg = await chub.demande('CHUB.SESSION.INSCRIRE', {
    entree: {
      label: 'Admin Fermeture',
      userType: 'individuel',
      openingStock: 1000,
      email: 'admin.fermeture@example.test',
      password: 'PasswordFermeture123!',
    },
    contexte: { requestKey: 'fermeture-admin-1' },
  });
  assert.equal(reg.status, 201);
  const adminUserId = reg.donnees.userId;
  const [cred] = await socle.store.findBy('credentials', 'login', 'admin.fermeture@example.test', { unique: true });
  await socle.store.mutate((d) => {
    d.credentials[cred.id].role = 'admin';
    d.credentials[cred.id].revision += 1;
    return { value: null };
  }, { partition: adminUserId });
  const login = await chub.demande('CHUB.SESSION.CONNECTER', {
    entree: { email: 'admin.fermeture@example.test', password: 'PasswordFermeture123!' },
  });
  assert.equal(login.status, 200);
  const adminCookie = login.cookie;

  // 2. Même avec un cookie administrateur valide, TOUTES les routes directes historiques renvoient 404 (horsChub: true).
  for (const [method, path] of ROUTES_DIRECTES_FERMEES) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        cookie: adminCookie,
        origin: base,
        ...(method !== 'GET' ? { 'content-type': 'application/json' } : {}),
      },
      body: method !== 'GET' ? '{}' : undefined,
    });
    assert.equal(res.status, 404, `Route directe ${method} ${path} doit être fermée en 404 même pour un admin`);
    const body = await res.json();
    assert.equal(body.error?.code, 'NOT_FOUND');
    assert.equal(body.error?.horsChub, true);
  }

  // 3. Seuls les 3 transports CHUB + /api/health + /metrics répondent.
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
  const chubOk = await chub.demande('CHUB.PILOTAGE.SYNTHESE.LIRE', { cookie: adminCookie });
  assert.equal(chubOk.status, 200);

  // Déclencher aussi une erreur CHUB 404 (demande inconnue) pour vérifier le compteur chub.erreurs.
  const chubErr = await chub.demande('CHUB.INCONNUE.TEST', { cookie: adminCookie });
  assert.equal(chubErr.status, 404);

  // Transport #2 SSE /api/chub/flux ouvert avec session admin.
  const ac = new AbortController();
  const sse = await fetch(`${base}/api/chub/flux`, { headers: { cookie: adminCookie }, signal: ac.signal });
  assert.equal(sse.status, 200);
  ac.abort();

  // Transport #3 binaire /api/chub/telecharger ouvert avec session admin.
  const csvFiles = (await chub.demande('CHUB.OM.CSV.LISTER', { cookie: adminCookie })).donnees;
  assert.ok(Array.isArray(csvFiles) && csvFiles.length > 0);
  const dl = await chub.telecharger('CHUB.OM.EXPORT.CSV', { entree: { file: csvFiles[0] }, cookie: adminCookie });
  assert.equal(dl.status, 200);

  // 4. Porte #7 : Observabilité CHUB sur CHUB.ADMIN.RUNTIME.LIRE et Prometheus GET /metrics.
  const rt = await chub.demande('CHUB.ADMIN.RUNTIME.LIRE', { cookie: adminCookie });
  assert.equal(rt.status, 200);
  assert.equal(rt.donnees.chub.fermetureRoutesDirectes, true);
  assert.equal(rt.donnees.chub.horsChubRejected, ROUTES_DIRECTES_FERMEES.length);
  assert.ok(rt.donnees.chub.demandes >= 6);
  assert.ok(rt.donnees.chub.erreurs >= 1);
  assert.ok(rt.donnees.chub.parActeur['mon-projet-de-vie'] >= 1);
  assert.ok(rt.donnees.chub.parIssue.ok >= 4);
  assert.ok(rt.donnees.chub.parIssue.clientError >= 1);

  const metricsRes = await fetch(`${base}/metrics`, { headers: { cookie: adminCookie } });
  assert.equal(metricsRes.status, 200);
  const metricsText = await metricsRes.text();
  assert.match(metricsText, /rjs_chub_demandes_total\{[^}]+\} [1-9]\d*/);
  assert.match(metricsText, /rjs_chub_erreurs_total\{[^}]+\} [1-9]\d*/);
  assert.match(metricsText, new RegExp(`rjs_chub_hors_chub_rejected_total\\{[^}]+\\} ${ROUTES_DIRECTES_FERMEES.length}\\b`));
});

test('Porte #3 · fermeture des routes directes active également en authMode=local', async (t) => {
  const { base } = await startServer(t, { authMode: 'local' });
  for (const [method, path] of [['GET', '/api/users'], ['GET', '/api/mon-projet-de-vie/summary'], ['GET', '/api/changes'], ['GET', '/api/chub/interface']]) {
    const res = await fetch(`${base}${path}`, { method });
    assert.equal(res.status, 404, `En mode local, ${method} ${path} doit aussi répondre 404`);
  }
});
