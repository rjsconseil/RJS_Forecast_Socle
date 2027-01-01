// Tests unitaires dédiés — Chantier F1 (anti-amplification lectures/matérialisation) + F6 (client abort 499,
// fillfactor/autovacuum Financement, équilibrage backchannel FNV-1a) + contrat F4b (`lotsAvant`).
// Aucune dépendance PostgreSQL requise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createConnection } from 'node:net';
import { readFileSync } from 'node:fs';
import { installScopes } from '../../m_moteur/api/m_scope.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createSessions } from '../../m_moteur/api/m_services/m_auth.mjs';
import {
  createIdentityResponder,
  fnv1a32,
  httpIdentitySource,
} from '../../shared/exploitation/identity-directory.mjs';
import { EXCLUSIONS_MATERIALISATION_JAMBE2 } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { f_assemble } from '../../f_moteur/shared/f_assembly.mjs';
import { f_install } from '../../f_moteur/base-de-donnees/f_installer.mjs';
import usersModule from '../src/modules/users/index.mjs';

/** Fabrique un socle minimal en mémoire pour tester m_scope et m_http sans PostgreSQL. */
function makeStubSocle({ routes = [], chubCatalogue = null, users = null, withinSpy = null } = {}) {
  const withinCalls = [];
  const state = { users: {}, credentials: {}, parameters: {} };
  const store = {
    parts: new Set(['usr_alice', 'usr_bob']),
    engine: { constructor: { id: 'memory' }, ping: async () => {} },
    stateOf: (ctx) => state,
    viewOf: () => ({ ...state, revision: 1 }),
    within: async (userId, fn, opts) => {
      withinCalls.push({ userId, opts });
      if (withinSpy) withinSpy(userId, opts);
      return await fn();
    },
    withinSystem: async (fn) => await fn(),
    directory: async () => Object.values(state.users),
    allOf: async () => [],
    findBy: async () => [],
    receipt: async () => null,
    describe: () => ({}),
    metrics: () => ({ loadedPartitions: 0, maxPartitions: 64, fullMode: false, stats: {} }),
  };
  const mod = { id: 'demo', level: 0, dependsOn: [] };
  const modulesMap = new Map([[mod.id, mod]]);
  const registry = {
    modules: modulesMap,
    extensions: (name) => {
      if (name === 'chubCatalogue' && chubCatalogue) return [() => chubCatalogue];
      return [];
    },
  };
  const socle = {
    registry,
    store,
    modules: { ...(users ? { users } : {}) },
    routesOf: () => routes,
    parameters: { value: () => [{ key: 'individuel', label: 'Individuel' }] },
    metrics: {},
    om: {
      for: () => ({ get: () => null, list: () => [], command: async () => ({}), M_EXT_L_mutate: async () => ({}) }),
      get: () => null,
    },
    lectures: new Map(),
    lecture: () => new Map(),
    lectureAu: async () => new Map(),
    servicesApps: { serviceSigne: () => ({}), profilApplication: () => ({}), configService: () => ({}) },
    moteursSecondaires: {},
    runtime: {},
    stateOf: () => state,
    withinCalls,
  };
  return socle;
}

// ---------- F1a : m_scope.within transmet opts ----------

test('F1a · m_scope transmet le 3e argument opts à socle.store.within', async () => {
  const calls = [];
  const modUsers = { id: 'users', level: 0, dependsOn: [] };
  const socle = {
    registry: { modules: new Map([['users', modUsers]]) },
    modules: { users: {} },
    lectures: new Map(),
    lecture: () => null,
    lectureAu: () => null,
    servicesApps: { serviceSigne: () => ({}), profilApplication: () => ({}), configService: () => ({}) },
    om: { for: () => ({}) },
    parameters: {},
    metrics: {},
    lecteurs: {},
    aLOuverture: {},
    avantLectures: {},
    inspector: {},
    principles: {},
    stateOf: () => ({}),
    state: {},
    config: {},
    store: {
      stateOf: () => ({}),
      viewOf: () => ({}),
      within: async (userId, fn, opts) => {
        calls.push({ userId, opts });
        return await fn();
      },
      withinSystem: async (fn) => await fn(),
      directory: async () => [],
      allOf: async () => [],
      findBy: async () => [],
      receipt: async () => null,
      describe: () => ({}),
    },
  };

  const scopeOf = installScopes(socle);
  const scope = scopeOf('users');

  const r1 = await scope.store.within('usr_42', async () => 'ok-sso', { lotsApres: [] });
  assert.equal(r1, 'ok-sso');
  assert.deepEqual(calls[0], { userId: 'usr_42', opts: { lotsApres: [] } });

  await scope.store.within('usr_42', async () => 'ok-opts', { lotsAvant: ['a'], lotsApres: ['b'], skipRefresh: true });
  assert.deepEqual(calls[1], {
    userId: 'usr_42',
    opts: { lotsAvant: ['a'], lotsApres: ['b'], skipRefresh: true },
  });

  await scope.store.within('usr_42', async () => 'ok-default');
  assert.deepEqual(calls[2], { userId: 'usr_42', opts: undefined });
});

test('F1a · users.listUsers passe { lotsApres: [] } à store.within', async () => {
  const withinOpts = [];
  const u1 = { id: 'usr_1', label: 'Alice', userType: 'individuel', createdAt: '2026-01-01T00:00:00.000Z' };
  const fakeScope = {
    om: { get: () => u1, list: () => [] },
    parameters: { value: () => [{ key: 'individuel', label: 'Individuel' }] },
    registry: { extensions: () => [] },
    store: {
      directory: async () => [u1],
      viewOf: () => ({ users: { usr_1: u1 } }),
      within: async (userId, fn, opts) => {
        withinOpts.push({ userId, opts });
        return await fn();
      },
    },
  };
  const service = usersModule.setup(fakeScope);
  const list = await service.listUsers();
  assert.equal(list.length, 1);
  assert.equal(list[0].userTypeLabel, 'Individuel');
  assert.deepEqual(withinOpts, [{ userId: 'usr_1', opts: { lotsApres: [] } }]);
});

// ---------- F1a + Contrat F4b : m_http.mjs ----------

test('F1a + F4b · m_http propage lotsAvant/lotsApres sur mutations et { lotsApres: [] } sur GET /api/users (required)', async (t) => {
  const sessions = createSessions({ secret: 'a'.repeat(48) });
  const token = sessions.issue('usr_alice');
  const usersStub = {
    accountOf: () => ({ email: 'alice@test.local', role: 'member', sessionsFrom: 0, revokedSessions: [] }),
    userSummary: (id) => ({ id, label: 'Alice', userType: 'individuel' }),
  };
  const chubCatalogue = [
    { demande: 'CHUB.USERS.LISTER', domaine: 'users', acteur: 'users', effet: 'lecture', methode: 'GET', route: '/api/users', paramsChemin: [], paramsRequete: [] },
    { demande: 'CHUB.DEMO.GET', domaine: 'demo', acteur: 'demo', effet: 'lecture', methode: 'GET', route: '/api/demo/items', paramsChemin: [], paramsRequete: [] },
    { demande: 'CHUB.DEMO.POST', domaine: 'demo', acteur: 'demo', effet: 'mutation', methode: 'POST', route: '/api/demo/items', paramsChemin: [], paramsRequete: [] },
  ];
  const routes = [
    ['GET', '/api/users', () => [], {}],
    ['GET', '/api/demo/items', () => ({ ok: true }), { lotsAvant: ['ignoredOnGet'], lotsApres: ['ignoredOnGet'] }],
    ['POST', '/api/demo/items', ({ body }) => ({ saved: body }), { lotsAvant: ['lotA'], lotsApres: ['lotB'] }],
  ];
  // 1a. Mode direct (sans catalogue CHUB) : couvre GET /api/users ligne ~1119 + executeModuleRoute
  const socle = makeStubSocle({ users: usersStub, routes });
  const handler = createHttpHandler(socle, { authMode: 'required', sessions });
  const srv = createServer(handler);
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  // 1b. Mode CHUB : couvre GET /api/users dans executeModuleRoute (ligne ~680)
  const socleChub = makeStubSocle({ users: usersStub, routes, chubCatalogue });
  const handlerChub = createHttpHandler(socleChub, { authMode: 'required', sessions });
  const srvChub = createServer(handlerChub);
  await new Promise((resolve) => srvChub.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await handler.close();
    await handlerChub.close();
    await new Promise((resolve) => srv.close(resolve));
    await new Promise((resolve) => srvChub.close(resolve));
  });
  const base = `http://127.0.0.1:${srv.address().port}`;
  const baseChub = `http://127.0.0.1:${srvChub.address().port}`;

  // 1. GET /api/users en authMode=required (direct + CHUB) doit passer lotsApres: []
  socle.withinCalls.length = 0;
  const rUsers = await fetch(`${base}/api/users`, { headers: { authorization: `Bearer ${token}` } });
  assert.equal(rUsers.status, 200);
  const summaryCall = socle.withinCalls.at(-1);
  assert.equal(summaryCall.userId, 'usr_alice');
  assert.deepEqual(summaryCall.opts, { skipRefresh: true, lotsApres: [] });

  socleChub.withinCalls.length = 0;
  const rUsersChub = await fetch(`${baseChub}/api/chub/demande`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ demande: 'CHUB.USERS.LISTER', entree: {} }),
  });
  assert.equal(rUsersChub.status, 200);
  const summaryCallChub = socleChub.withinCalls.at(-1);
  assert.equal(summaryCallChub.userId, 'usr_alice');
  assert.deepEqual(summaryCallChub.opts, { skipRefresh: true, lotsApres: [] });

  // 2. POST /api/demo/items propage lotsAvant et lotsApres
  socle.withinCalls.length = 0;
  const rPost = await fetch(`${base}/api/demo/items`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ x: 1 }),
  });
  assert.equal(rPost.status, 200);
  const postCall = socle.withinCalls.at(-1);
  assert.deepEqual(postCall.opts, {
    screens: false,
    lotsAvant: ['lotA'],
    lotsApres: ['lotB'],
    skipRefresh: true,
  });

  // 3. GET /api/demo/items ne transmet pas lotsAvant / lotsApres (reste null)
  socle.withinCalls.length = 0;
  const rGet = await fetch(`${base}/api/demo/items`, { headers: { authorization: `Bearer ${token}` } });
  assert.equal(rGet.status, 200);
  const getCall = socle.withinCalls.at(-1);
  assert.deepEqual(getCall.opts, {
    screens: '/api/demo/items',
    lotsAvant: null,
    lotsApres: null,
    skipRefresh: true,
  });
});

// ---------- F6b : m_http client abort 499 sans 5xx ni ERROR ----------

test('F6b · m_http renvoie 499 CLIENT_CLOSED sur déconnexion client sans 5xx et conserve 500 sur vraie erreur POST', async (t) => {
  const chubCatalogue = [
    { demande: 'CHUB.DEMO.POST', domaine: 'demo', acteur: 'demo', effet: 'mutation', methode: 'POST', route: '/api/demo/action', paramsChemin: [], paramsRequete: [] },
    { demande: 'CHUB.DEMO.BOOM', domaine: 'demo', acteur: 'demo', effet: 'mutation', methode: 'POST', route: '/api/demo/boom', paramsChemin: [], paramsRequete: [] },
  ];
  let boomCalled = false;
  const socle = makeStubSocle({
    chubCatalogue,
    routes: [
      ['POST', '/api/demo/action', () => ({ ok: true })],
      ['POST', '/api/demo/boom', () => { boomCalled = true; throw new Error('Crash serveur simulé'); }],
    ],
  });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const srv = createServer(handler);
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await handler.close();
    await new Promise((resolve) => srv.close(resolve));
  });
  const { port } = srv.address();

  // Capturer console.error / console.log avec SOCLE_LOG=1 pour vérifier zéro ERROR sur client abort
  const prevLog = process.env.SOCLE_LOG;
  const prevJson = process.env.SOCLE_LOG_JSON;
  const prevLevel = process.env.SOCLE_LOG_LEVEL;
  const origErr = console.error;
  const origLog = console.log;
  const errorsLogged = [];
  const infosLogged = [];
  process.env.SOCLE_LOG = '1';
  process.env.SOCLE_LOG_JSON = '1';
  process.env.SOCLE_LOG_LEVEL = 'info';
  console.error = (...args) => errorsLogged.push(args.join(' '));
  console.log = (...args) => infosLogged.push(args.join(' '));
  t.after(() => {
    console.error = origErr;
    console.log = origLog;
    if (prevLog === undefined) delete process.env.SOCLE_LOG; else process.env.SOCLE_LOG = prevLog;
    if (prevJson === undefined) delete process.env.SOCLE_LOG_JSON; else process.env.SOCLE_LOG_JSON = prevJson;
    if (prevLevel === undefined) delete process.env.SOCLE_LOG_LEVEL; else process.env.SOCLE_LOG_LEVEL = prevLevel;
  });

  // 1. Déconnexion TCP brutale en plein envoi du corps POST /api/chub/demande
  await new Promise((resolve) => {
    const sock = createConnection(port, '127.0.0.1', () => {
      sock.write(
        'POST /api/chub/demande HTTP/1.1\r\n'
        + `Host: 127.0.0.1:${port}\r\n`
        + 'Content-Type: application/json\r\n'
        + 'Content-Length: 4096\r\n'
        + '\r\n'
        + '{"demande":"CHUB.DEMO.POST","donnees":',
      );
      setTimeout(() => sock.destroy(), 25);
    });
    sock.on('close', () => setTimeout(resolve, 60));
  });

  const liveAfterAbort = socle.runtime.liveMetrics();
  assert.equal(liveAfterAbort.http5xxTotal, 0, 'un client abort ne doit jamais incrémenter http5xxTotal');
  assert.equal(liveAfterAbort.http4xxTotal, 1, 'un client abort doit être comptabilisé en 4xx (499)');
  assert.ok(
    infosLogged.some((l) => l.includes('"event":"http.client_aborted"') && l.includes('"level":"info"')),
    `http.client_aborted en niveau info attendu, reçu: ${infosLogged.join(' | ')}`,
  );
  assert.equal(
    errorsLogged.filter((l) => l.includes('"level":"error"')).length,
    0,
    `aucun log ERROR attendu sur client abort, reçu: ${errorsLogged.join(' | ')}`,
  );

  // 2. Invocation directe avec flux rejetant ERR_STREAM_PREMATURE_CLOSE (réponse encore ouverte) -> statut HTTP 499
  const headersSet = {};
  let resStatus = null;
  let resBody = '';
  const fakeReq = {
    method: 'POST',
    url: '/api/chub/demande',
    headers: { host: '127.0.0.1', 'content-type': 'application/json' },
    aborted: false,
    destroyed: false,
    complete: false,
    async *[Symbol.asyncIterator]() {
      const e = new Error('Premature close');
      /** @type {any} */ (e).code = 'ERR_STREAM_PREMATURE_CLOSE';
      throw e;
    },
  };
  const fakeRes = {
    writableEnded: false,
    headersSent: false,
    destroyed: false,
    setHeader(k, v) { headersSet[k] = v; },
    writeHead(s) { resStatus = s; this.headersSent = true; },
    end(chunk) { resBody = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk ?? ''); this.writableEnded = true; },
  };
  await handler(fakeReq, fakeRes);
  assert.equal(resStatus, 499);
  assert.deepEqual(JSON.parse(resBody), {
    error: { code: 'CLIENT_CLOSED', message: 'Connexion interrompue par le client.' },
  });
  assert.equal(socle.runtime.liveMetrics().http5xxTotal, 0);

  // 3. Garde anti-régression : une VRAIE erreur non gérée après lecture complète du corps POST reste 500 INTERNAL
  //    (même si Node marque req.destroyed = true après EOF de readBody !).
  const rBoom = await fetch(`http://127.0.0.1:${port}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-user-id': 'usr_alice' },
    body: JSON.stringify({ demande: 'CHUB.DEMO.BOOM', entree: {} }),
  });
  assert.equal(boomCalled, true);
  assert.equal(rBoom.status, 500);
  const boomJson = await rBoom.json();
  assert.equal(boomJson.error.code, 'INTERNAL');
  assert.equal(socle.runtime.liveMetrics().http5xxTotal, 1);
});

// ---------- F6c : identity-directory FNV-1a + équilibrage + failover ----------

test('F6c · fnv1a32 est déterministe, non signé 32 bits et répartit équitablement les userId', () => {
  assert.equal(fnv1a32('usr_alice'), fnv1a32('usr_alice'));
  assert.ok(Number.isInteger(fnv1a32('usr_alice')) && fnv1a32('usr_alice') >= 0);
  const buckets = [0, 0, 0];
  for (let i = 0; i < 150; i += 1) {
    buckets[fnv1a32(`usr_perf_${i}`) % 3] += 1;
  }
  for (let b = 0; b < 3; b += 1) {
    assert.ok(buckets[b] >= 30, `répartition FNV-1a déséquilibrée sur 150 users : ${JSON.stringify(buckets)}`);
  }
});

test('F6c · httpIdentitySource distribue les appels par FNV-1a et bascule circulairement en cas de panne réplique', async (t) => {
  const secret = 's'.repeat(48);
  const chub = { id: 'principal' };
  const hits = [0, 0, 0];
  const servers = [];
  const urls = [];

  for (let idx = 0; idx < 3; idx += 1) {
    const responder = createIdentityResponder({
      chub,
      secret,
      source: {
        async find(userId) {
          hits[idx] += 1;
          return {
            user: { id: userId, label: `User ${userId}`, userType: 'individuel', fictitious: true },
            credential: { login: `${userId}@test.local`, role: 'member', sessionsFrom: 0, revokedSessions: {} },
            replica: idx,
          };
        },
      },
    });
    const srv = createServer(async (req, res) => {
      if (!(await responder(req, res))) {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
    servers.push(srv);
    urls.push(`http://127.0.0.1:${srv.address().port}`);
  }

  const src = httpIdentitySource({ chub, urls, secret, timeoutMs: 1000 });
  t.after(async () => {
    src.close();
    await Promise.all(servers.map((s) => new Promise((r) => (s.listening ? s.close(r) : r()))));
  });

  // 1. Chaque userId est routé de façon déterministe vers urls[fnv1a32(userId) % 3]
  for (let i = 0; i < 45; i += 1) {
    const uid = `usr_balance_${i}`;
    const expected = fnv1a32(uid) % 3;
    const found = await src.find(uid);
    assert.equal(found.replica, expected, `userId ${uid} doit toucher le réplique #${expected}`);
  }
  assert.ok(hits.every((n) => n >= 5), `tous les réplicas doivent être sollicités : ${JSON.stringify(hits)}`);

  // 2. Failover circulaire : couper le réplique primaire d'un userId -> bascule sur (start + 1) % 3
  const targetUser = 'usr_failover_check';
  const primaryIdx = fnv1a32(targetUser) % 3;
  const fallbackIdx = (primaryIdx + 1) % 3;
  await new Promise((resolve) => {
    servers[primaryIdx].closeIdleConnections?.();
    servers[primaryIdx].closeAllConnections?.();
    servers[primaryIdx].close(resolve);
  });
  const afterFailover = await src.find(targetUser);
  assert.equal(afterFailover.user.id, targetUser);
  assert.equal(afterFailover.replica, fallbackIdx, `doit basculer circulairement de #${primaryIdx} vers #${fallbackIdx}`);
});

// ---------- F1b + F6a/F5 : vérifications de contrat (sans PG) ----------

test('F1b · les 23 procédures Jambe 2 déclarées sont toutes listées dans EXCLUSIONS_MATERIALISATION_JAMBE2', () => {
  assert.equal(EXCLUSIONS_MATERIALISATION_JAMBE2.length, 23);
  assert.equal(new Set(EXCLUSIONS_MATERIALISATION_JAMBE2).size, 23);

  const sqlFiles = [
    'base-de-donnees/installation/programme-moteur2.sql',
    'base-de-donnees/installation/exp-moteur2.sql',
    'base-de-donnees/installation/exp-p2-moteur2.sql',
    'base-de-donnees/installation/exp-p3-moteur2.sql',
    'base-de-donnees/installation/ops-n2-moteur2.sql',
  ];
  const declared = new Set();
  for (const rel of sqlFiles) {
    const sql = readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
    for (const [, sec, tr] of sql.matchAll(/CALL "M_PROC_declare_procedure"\(\s*'(\w+)'\s*,\s*'(\w+)'/g)) {
      declared.add(`PROC_${sec}_${tr}`);
    }
  }
  assert.deepEqual([...EXCLUSIONS_MATERIALISATION_JAMBE2].sort(), [...declared].sort());
});

test('F6a + F5 · f_catalog.sql et f_installer.mjs posent fillfactor + autovacuum sur F_fingerprints, F_movements et F_series', async () => {
  const catalogSql = readFileSync(new URL('../../f_moteur/base-de-donnees/f_catalog.sql', import.meta.url), 'utf8');
  assert.match(
    catalogSql,
    /CREATE TABLE "F_fingerprints"[\s\S]*?WITH \(fillfactor = 80, autovacuum_vacuum_scale_factor = 0\.02, autovacuum_vacuum_threshold = 50\);/,
  );

  // Vérification idempotente du chemin f_install avec un client PG simulé
  const runMockInstall = async (presentTables) => {
    const executed = [];
    const mockClient = {
      async query(sql, params) {
        executed.push({ sql, params });
        if (sql.includes('current_setting')) return { rows: [{ level: 'notice' }] };
        if (sql.startsWith('SELECT to_regprocedure($1)')) return { rows: [{ yes: false }] };
        if (sql.startsWith('SELECT to_regclass($1)')) return { rows: [{ yes: presentTables.has(params[0]) }] };
        return { rows: [] };
      },
    };
    const res = await f_install(mockClient, { assembly: f_assemble(), schema: 'Financement', transaction: false });
    return {
      res,
      alters: executed.filter((q) => q.sql.startsWith('ALTER TABLE "Financement".')).map((q) => q.sql),
    };
  };

  const full = await runMockInstall(new Set([
    '"Financement"."F_fingerprints"',
    '"Financement"."F_movements"',
    '"Financement"."F_series"',
  ]));
  assert.equal(full.res.changed, true);
  assert.deepEqual(full.alters, [
    'ALTER TABLE "Financement"."F_fingerprints" SET (fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50)',
    'ALTER TABLE "Financement"."F_movements" SET (fillfactor = 85, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50)',
    'ALTER TABLE "Financement"."F_series" SET (fillfactor = 85, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50)',
  ]);

  // Assemblage partiel sans F_movements ni F_series : n'échoue pas et ne lance ALTER que sur les tables présentes.
  const partial = await runMockInstall(new Set(['"Financement"."F_fingerprints"']));
  assert.deepEqual(partial.alters, [
    'ALTER TABLE "Financement"."F_fingerprints" SET (fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50)',
  ]);
});
