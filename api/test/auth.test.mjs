// Authentification (chantier 5) : inscription, connexion, jetons signés, révocation, limitation des essais, et ce
// que la connexion exigée change à l'API (chacun dans sa partition, administration réservée). Passe par la vraie couche
// HTTP (http.mjs) sur un port local.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { authSecret, clientAddress, createSessions, createThrottle, hashPassword, memoryThrottleStore, verifyPassword } from '../../m_moteur/api/m_services/m_auth.mjs';
import { key, makeSocle } from './helpers.mjs';

async function serve(authMode) {
  const { socle } = await makeSocle();
  const server = createServer(createHttpHandler(socle, { authMode }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  /** Un navigateur minimal : garde son cookie de session et passe intégralement par le bus CHUB. */
  const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });
  const browser = () => {
    let cookie = '';
    return async (method, path, body, headers = {}) => {
      const res = await chub.appelerRoute(method, path, { body: body ?? undefined, cookie: cookie || null, headers });
      if (res.setCookie) cookie = res.setCookie.split(';')[0].endsWith('=') ? '' : res.setCookie.split(';')[0];
      return { status: res.status, body: res.body, setCookie: res.setCookie };
    };
  };
  return { socle, base, browser, close: async () => { server.close(); await socle.close(); } };
}

const signup = (call, email, label = 'Camille') => call('POST', '/api/auth/register', {
  requestKey: key('inscription'), email, password: 'mot de passe solide', label, userType: 'individuel', openingStock: 0, anchorDay: 1, cycleStartDate: '2026-08-01',
});

test('auth · le hachage ne bloque pas le serveur : une autre tâche avance pendant la vérification', async () => {
  const rec = await hashPassword('mot de passe solide');
  let ticks = 0;
  const timer = setInterval(() => { ticks += 1; }, 1);
  const checks = await Promise.all(Array.from({ length: 4 }, () => verifyPassword('mot de passe solide', rec)));
  clearInterval(timer);
  assert.deepEqual(checks, [true, true, true, true]);
  assert.ok(ticks > 0, 'la boucle d’événements a tourné pendant les quatre calculs');
});

test('auth · empreinte scrypt salée, jeton signé : falsifié, expiré ou d’une autre clé = refusé', async () => {
  const rec = await hashPassword('mot de passe solide');
  assert.equal(rec.algo, 'scrypt');
  assert.ok(!JSON.stringify(rec).includes('solide'), 'le mot de passe n’est jamais enregistré');
  assert.notEqual((await hashPassword('mot de passe solide')).salt, rec.salt, 'un sel par empreinte');
  assert.equal(await verifyPassword('mot de passe solide', rec), true);
  assert.equal(await verifyPassword('mot de passe faux!', rec), false);
  const sessions = createSessions({ secret: 'secret-a', ttlHours: 1 });
  const token = sessions.issue('usr_1', 1_000);
  assert.equal(sessions.verify(token, 2_000).userId, 'usr_1');
  assert.equal(sessions.verify(token, 1_000 + 3600_000 + 1), null, 'expiré');
  assert.equal(createSessions({ secret: 'secret-b' }).verify(token, 2_000), null, 'autre secret');
  const [payload, sig] = token.split('.');
  const forged = Buffer.from(JSON.stringify({ u: 'usr_2', iat: 1_000, exp: 9e15 })).toString('base64url');
  assert.equal(sessions.verify(`${forged}.${sig}`, 2_000), null, 'charge modifiée');
  assert.equal(sessions.verify(`${payload}.x${sig}`, 2_000), null, 'signature modifiée');
});

test('auth · connexion exigée : inscription, profil à soi seul, déconnexion, refus sans jeton', async (t) => {
  const app = await serve('required');
  t.after(app.close);
  const anon = app.browser();
  assert.equal((await anon('GET', '/api/mon-projet-de-vie/summary')).body.error.code, 'AUTH_REQUIRED');
  assert.equal((await anon('GET', '/api/mon-projet-de-vie/summary', null, { 'x-user-id': 'usr_quelconque' })).status, 401, 'l’en-tête ne suffit plus');
  assert.equal((await anon('POST', '/api/users', { requestKey: key(), label: 'X' })).status, 401);

  const camille = app.browser();
  const created = await signup(camille, 'Camille@Example.org');
  assert.equal(created.status, 201);
  assert.match(created.setCookie, /HttpOnly; SameSite=Lax/);
  const status = await camille('GET', '/api/auth/status');
  assert.deepEqual([status.body.mode, status.body.user.label, status.body.account.email], ['required', 'Camille', 'camille@example.org']);
  assert.equal((await camille('GET', '/api/mon-projet-de-vie/summary')).status, 200);

  const bruno = app.browser();
  await signup(bruno, 'bruno@example.org', 'Bruno');
  const list = await bruno('GET', '/api/users');
  assert.deepEqual(list.body.map((u) => u.label), ['Bruno'], 'l’annuaire ne montre que son propre profil');
  assert.ok(!JSON.stringify(list.body).includes('scrypt'), 'aucune empreinte dans les lectures');
  // Le profil de Camille n'est pas lisible par Bruno, même en le nommant.
  const camilleId = status.body.user.id;
  const peek = await bruno('GET', '/api/mon-projet-de-vie/summary', null, { 'x-user-id': camilleId });
  assert.ok(!JSON.stringify(peek.body).includes('Camille'));

  // Même adresse : refusée. Administration : réservée.
  assert.equal((await signup(app.browser(), 'camille@example.org')).body.error.code, 'UNIQUENESS_VIOLATION');
  assert.equal((await camille('GET', '/api/admin/journal')).status, 403);

  await camille('POST', '/api/auth/logout');
  assert.equal((await camille('GET', '/api/mon-projet-de-vie/summary')).status, 401);
});

test('auth · connexion exigée : le formulaire « Nouvel utilisateur » passe par l’inscription, avec toute sa composition', async (t) => {
  const app = await serve('required');
  t.after(app.close);
  const roosevelt = app.browser();
  await signup(roosevelt, 'roosevelt@example.org', 'Roosevelt');
  // La création directe reste refusée, même connecté : un profil n'existe qu'avec son compte.
  const direct = await roosevelt('POST', '/api/users', { requestKey: key(), label: 'Autre', userType: 'individuel' });
  assert.deepEqual([direct.status, direct.body.error.code], [403, 'FORBIDDEN']);

  // Ce que le site envoie en connexion exigée : les identifiants et les mêmes champs que la création en mode local.
  const form = app.browser();
  const created = await form('POST', '/api/auth/register', {
    requestKey: key('nouvel-utilisateur'), email: 'nouveau@example.org', password: 'mot de passe solide',
    label: 'Nouveau', userType: 'individuel', openingStock: 10000, openingDate: '2026-11-01', objective: 50000, anchorDay: 1, cycleStartDate: '2026-11-01',
  });
  assert.equal(created.status, 201);
  const userId = created.body.userId;
  const state = await app.socle.store.within(userId, () => app.socle.stateOf({ userId }));
  const pat = Object.values(state.patrimoines).find((p) => p.userId === userId);
  assert.deepEqual([pat.openingStockCents, pat.openingDate, pat.objectiveCents], [1000000, '2026-11-01', 5000000]);
  const cycle = Object.values(state.cycleLinks).find((c) => c.userId === userId);
  assert.equal(cycle.anchorDay, 1);
  assert.equal((await form('GET', '/api/auth/status')).body.user.label, 'Nouveau', 'le nouvel utilisateur est connecté');
});

test('auth · connexion, mauvais mot de passe sans indice, limitation des essais, « se déconnecter partout »', async (t) => {
  const app = await serve('required');
  t.after(app.close);
  await signup(app.browser(), 'camille@example.org');
  const wrong = await app.browser()('POST', '/api/auth/login', { email: 'camille@example.org', password: 'pas le bon mot' });
  const unknown = await app.browser()('POST', '/api/auth/login', { email: 'personne@example.org', password: 'pas le bon mot' });
  assert.deepEqual([wrong.status, wrong.body.error.message], [unknown.status, unknown.body.error.message], 'même refus : rien ne dit si l’adresse existe');

  const phone = app.browser();
  const laptop = app.browser();
  assert.equal((await phone('POST', '/api/auth/login', { email: ' CAMILLE@example.org ', password: 'mot de passe solide' })).status, 200);
  await new Promise((r) => setTimeout(r, 5));
  assert.equal((await laptop('POST', '/api/auth/login', { email: 'camille@example.org', password: 'mot de passe solide' })).status, 200);
  assert.equal((await laptop('POST', '/api/auth/logout-all')).status, 200);
  assert.equal((await phone('GET', '/api/mon-projet-de-vie/summary')).status, 401, 'les jetons émis avant sont refusés');

  // Huit échecs sur une adresse : les essais suivants sont refusés, même avec le bon mot de passe.
  for (let i = 0; i < 8; i += 1) await app.browser()('POST', '/api/auth/login', { email: 'camille@example.org', password: `faux ${i} mot de passe` });
  const blocked = await app.browser()('POST', '/api/auth/login', { email: 'camille@example.org', password: 'mot de passe solide' });
  assert.equal(blocked.body.error.code, 'AUTH_THROTTLED');
  assert.equal(blocked.status, 429);
});

test('auth · mode local (poste de travail) : le profil choisi suffit ; un profil existant reçoit ses identifiants', async (t) => {
  const app = await serve('local');
  t.after(app.close);
  const user = await app.socle.modules.users.createUser({ requestKey: key('user'), label: 'Sur le poste', userType: 'individuel', openingStock: 0, anchorDay: 1, cycleStartDate: '2026-08-01' });
  const call = app.browser();
  assert.equal((await call('GET', '/api/mon-projet-de-vie/summary', null, { 'x-user-id': user.userId })).status, 200, 'comme avant : aucun mot de passe sur le poste');
  const set = await call('POST', '/api/auth/credentials', { email: 'poste@example.org', password: 'mot de passe solide' }, { 'x-user-id': user.userId });
  assert.equal(set.status, 200);
  const status = await call('GET', '/api/auth/status');
  assert.equal(status.body.account.email, 'poste@example.org', 'connecté par le cookie posé');
  // Changer d'identifiants exige le mot de passe actuel.
  const change = await call('POST', '/api/auth/credentials', { email: 'poste@example.org', password: 'nouveau mot de passe', currentPassword: 'faux mot de passe' });
  assert.equal(change.body.error.code, 'AUTH_INVALID');
});

// Faiblesses n° 5, 6 et 9 du rapport « architecture et faiblesses ».
test('auth · se déconnecter révoque le jeton de cet appareil, même copié ; les autres appareils restent connectés', async (t) => {
  const app = await serve('required');
  t.after(app.close);
  await signup(app.browser(), 'camille@example.org');
  const phone = app.browser();
  const laptop = app.browser();
  const login = await phone('POST', '/api/auth/login', { email: 'camille@example.org', password: 'mot de passe solide' });
  await laptop('POST', '/api/auth/login', { email: 'camille@example.org', password: 'mot de passe solide' });
  const stolen = login.setCookie.split(';')[0];
  assert.equal((await phone('POST', '/api/auth/logout')).status, 200);
  const replay = await app.browser()('GET', '/api/mon-projet-de-vie/summary', null, { cookie: stolen });
  assert.equal(replay.status, 401, 'le jeton copié avant la déconnexion est refusé');
  assert.equal((await laptop('GET', '/api/mon-projet-de-vie/summary')).status, 200, 'l’autre appareil reste connecté');
});

test('auth · limitation des essais : adresse réelle derrière le proxy du site, compteurs purgés, succès sans effacer l’adresse', async () => {
  const req = (remote, xff) => ({ socket: { remoteAddress: remote }, headers: xff ? { 'x-forwarded-for': xff } : {} });
  assert.equal(clientAddress(req('127.0.0.1', '203.0.113.5')), '203.0.113.5', 'proxy du poste : adresse transmise');
  assert.equal(clientAddress(req('198.51.100.7', '203.0.113.5'), {}), '198.51.100.7', 'proxy inconnu : en-tête ignoré');
  assert.equal(clientAddress(req('198.51.100.7', '10.0.0.1, 203.0.113.5'), { SOCLE_TRUST_PROXY: '1' }), '203.0.113.5', 'proxy de confiance : dernière adresse ajoutée');
  const store = memoryThrottleStore();
  const throttle = createThrottle({ max: 2, windowMs: 1000, store });
  await throttle.failed(['a'], 0);
  await throttle.failed(['a'], 10);
  await assert.rejects(throttle.check(['a'], 20), { code: 'AUTH_THROTTLED' });
  await throttle.check(['a'], 2000);
  await throttle.failed(['b'], 2000);
  assert.deepEqual([...store.failures.keys()], ['b'], 'les compteurs échus sont purgés');
});

test('auth · secret des jetons : exigé avec une base partagée, assez long', () => {
  const saved = process.env.SOCLE_AUTH_SECRET;
  try {
    delete process.env.SOCLE_AUTH_SECRET;
    assert.throws(() => authSecret({ shared: true }), /SOCLE_AUTH_SECRET/);
    process.env.SOCLE_AUTH_SECRET = 'court';
    assert.throws(() => authSecret(), /trop court/);
    process.env.SOCLE_AUTH_SECRET = 'x'.repeat(40);
    assert.equal(authSecret({ shared: true }), 'x'.repeat(40));
  } finally {
    if (saved === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = saved;
  }
});

/** Donne le rôle d'administration au compte (comme api/scripts/make-admin.mjs). */
async function makeAdmin(socle, email) {
  const [c] = await socle.store.findBy('credentials', 'login', email, { unique: true });
  await socle.store.mutate((draft) => { draft.credentials[c.id].role = 'admin'; draft.credentials[c.id].revision += 1; return { value: null }; });
}

test('auth · Réglages : chacun lit les formats et les noms des chiffres, seul un administrateur les change', async (t) => {
  const app = await serve('required');
  t.after(app.close);
  const camille = app.browser();
  await signup(camille, 'camille@example.org');
  // Lectures dont tout le site a besoin pour écrire ses chiffres : ouvertes à chaque compte connecté.
  const formats = await camille('GET', '/api/reglages/formats');
  assert.equal(formats.status, 200);
  assert.ok('dateStyle' in formats.body.formats && 'abregerGrandsMontants' in formats.body.formats);
  assert.equal((await camille('GET', '/api/reglages/noms-des-chiffres')).status, 200);
  assert.equal((await app.browser()('GET', '/api/reglages/formats')).status, 401, 'connexion exigée tout de même');
  // Écrire un réglage : réservé.
  const put = () => camille('PUT', '/api/admin/parameters/format.pourcentage.decimales', { value: 0, expectedRevision: 0 });
  assert.equal((await put()).status, 403);
  assert.equal((await camille('GET', '/api/auth/status')).body.account.role, 'member');
  await makeAdmin(app.socle, 'camille@example.org');
  assert.equal((await camille('GET', '/api/auth/status')).body.account.role, 'admin');
  assert.equal((await put()).status, 200);
});

test('auth · mode local : un profil dont le compte n’est pas administrateur n’écrit pas les réglages', async (t) => {
  const app = await serve('local');
  t.after(app.close);
  const anyone = app.browser();
  await signup(anyone, 'bruno@example.org', 'Bruno');
  const bruno = (await anyone('GET', '/api/users')).body.find((u) => u.label === 'Bruno').id;
  const put = (who) => anyone('PUT', '/api/admin/parameters/format.pourcentage.decimales', { value: 0, expectedRevision: 0 }, { 'x-user-id': who });
  assert.equal((await put(bruno)).status, 403, 'compte membre');
  // Ses droits par famille s'appliquent aussi sur le poste : aucun par défaut, puis « voir » donné par l'administration.
  const lire = () => anyone('GET', '/api/admin/parameters/format.pourcentage.decimales', null, { 'x-user-id': bruno });
  assert.equal((await lire()).status, 403, 'aucun droit par défaut');
  assert.equal((await app.browser()('PUT', `/api/admin/reglages/droits/${bruno}`, { familles: { formats: 'voir' }, expectedRevision: 0 })).status, 200, 'le poste (sans compte) règle les droits');
  assert.equal((await lire()).status, 200, 'lecture permise');
  assert.equal((await put(bruno)).status, 403, 'voir n’est pas régler');
  // Sans compte (poste de travail, profil choisi sans connexion) : comme avant.
  const poste = app.browser();
  assert.equal((await poste('PUT', '/api/admin/parameters/format.pourcentage.decimales', { value: 0, expectedRevision: 0 })).status, 200);
});

test('auth · Réglages : droits par famille (voir / régler) donnés par l’administration', async (t) => {
  const app = await serve('required');
  t.after(app.close);
  const chef = app.browser();
  await signup(chef, 'chef@example.org', 'Chef');
  await makeAdmin(app.socle, 'chef@example.org');
  const camille = app.browser();
  await signup(camille, 'camille@example.org');
  const camilleId = (await camille('GET', '/api/auth/status')).body.user.id;
  const PCT = '/api/admin/parameters/format.pourcentage.decimales';
  // Aucun droit par défaut : pas de lecture, liste vide refusée, droits visibles par soi.
  assert.equal((await camille('GET', PCT)).status, 403);
  assert.equal((await camille('GET', '/api/admin/parameters')).status, 403);
  const mes = await camille('GET', '/api/reglages/mes-droits');
  assert.equal(mes.status, 200);
  assert.ok(Object.values(mes.body.droits).every((n) => n === 'aucun'));
  assert.ok(mes.body.familles.some((f) => f.key === 'aa.budget' && f.suit === 'parametres'), 'une famille par application autonome');
  // Seule l'administration voit et donne les droits.
  assert.equal((await camille('GET', '/api/admin/reglages/droits')).status, 403);
  assert.equal((await camille('PUT', `/api/admin/reglages/droits/${camilleId}`, { familles: { formats: 'regler' }, expectedRevision: 0 })).status, 403);
  const liste = await chef('GET', '/api/admin/reglages/droits');
  assert.equal(liste.status, 200);
  assert.deepEqual(liste.body.comptes.map((c) => [c.label, c.role]), [['Camille', 'member'], ['Chef', 'admin']]);
  assert.equal(liste.body.comptes[1].droits.calculs, 'regler', 'un administrateur règle tout');
  assert.equal((await chef('PUT', `/api/admin/reglages/droits/${camilleId}`, { familles: { formats: 'tout' }, expectedRevision: 0 })).status, 400);
  assert.equal((await chef('PUT', `/api/admin/reglages/droits/${camilleId}`, { familles: { formats: 'voir', historique: 'voir' }, expectedRevision: 0 })).status, 200);
  assert.equal((await chef('PUT', `/api/admin/reglages/droits/${camilleId}`, { familles: {}, expectedRevision: 0 })).status, 409, 'version périmée');
  // Voir : lecture des formats, liste filtrée sur sa famille, pas d'écriture ni d'autre famille.
  assert.equal((await camille('GET', PCT)).status, 200);
  const params = await camille('GET', '/api/admin/parameters');
  assert.equal(params.status, 200);
  assert.ok(params.body.length > 0 && params.body.every((p) => p.key.startsWith('format.') || p.key.startsWith('liste.') || ['budget.centresStandards', 'bpm.chargesIndispensables'].includes(p.key)));
  const refus = await camille('PUT', PCT, { value: 0, expectedRevision: 0 });
  assert.equal(refus.status, 403);
  assert.match(refus.body.error.message, /voir ces réglages, pas les modifier/);
  assert.equal((await camille('GET', '/api/admin/parameters/bpm.verrouCycleSuivant')).status, 403, 'autre famille');
  assert.equal((await camille('GET', '/api/admin/calculs-de-base')).status, 403);
  assert.equal((await camille('GET', '/api/admin/modules')).status, 403, 'hors familles : administration seule');
  // Régler : l'écriture passe et entre au journal, que Camille lit (famille historique) filtré sur ce qu'elle voit.
  assert.equal((await chef('PUT', `/api/admin/reglages/droits/${camilleId}`, { familles: { formats: 'regler', historique: 'voir' }, expectedRevision: 1 })).status, 200);
  const ecrit = await camille('PUT', PCT, { value: 0, expectedRevision: 0 });
  assert.equal(ecrit.status, 200, JSON.stringify(ecrit.body));
  const verrou = (await chef('GET', '/api/admin/parameters/bpm.verrouCycleSuivant')).body;
  assert.equal((await chef('PUT', '/api/admin/parameters/bpm.verrouCycleSuivant', { value: !verrou.value, expectedRevision: verrou.revision })).status, 200);
  const journal = await camille('GET', '/api/admin/reglages/journal');
  assert.equal(journal.status, 200);
  assert.deepEqual(journal.body.entries.map((e) => e.key), ['format.pourcentage.decimales']);
  assert.equal(journal.body.entries[0].by.label, 'Camille');
  assert.equal((await camille('POST', '/api/admin/reglages/points', { label: 'Essai' })).status, 403, 'voir l’historique n’est pas le régler');
});
