// Several CHUBs on one platform: each with its own stack (applications, services, site engine, duplicated Financing engine),
// and a leg 2 that belongs to none of them. Real PostgreSQL, real HTTP servers, behind the real façade.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import pg from 'pg';
import { installerMoteurExploitation, schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { schemaMoteur2iamDe } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import { createSessions } from '../../m_moteur/api/m_services/m_auth.mjs';
import { adresseDesEssais, ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { chubStores, installChub, reloadChubs } from '../../base-de-donnees/scripts/chubs.mjs';
import devFabChubModule from '../src/modules/exploitation/dev-fab-chub/index.mjs';
import { demarrerDispatcheurBiChub } from '../../scripts/dispatcheur-bi-chub.mjs';
import { startChub } from '../../scripts/serveur-chub.mjs';
import { demarrerServeurFinancement } from '../../scripts/serveur-financement.mjs';
import { demarrerServeurJambe2 } from '../../scripts/serveur-jambe2.mjs';
import {
  CHUB_COOKIE,
  CHUB_UI_COOKIE,
  cookiesForChub,
  createChubSessionsResolver,
  deriveChubSessionSecret,
  doorResponse,
  publicChubs,
  resolveChub,
  resolveChubSessionSecrets,
  setCookiesFromChub,
} from '../../shared/exploitation/chubs.mjs';
import { createIdentityDirectory, createIdentityResponder, httpIdentitySource } from '../../shared/exploitation/identity-directory.mjs';
import { topologiePublique, validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
import { creerVerificateurDeCompte } from '../../shared/moteurs-autonomes/pivot-serveur-http.mjs';
import { modulesForChub } from '../../scripts/chub-modules.mjs';

const topologyOf = (chubs, rest = {}) => validerTopologie({ mode: 'bi-jambe', chubs, ...rest });

test('Topology · one CHUB by default, as many as declared, and every conflict is refused', () => {
  const alone = topologyOf(undefined);
  assert.equal(alone.ok, true);
  assert.deepEqual(alone.topologie.chubs.map((c) => [c.id, c.schema, c.financing.schema]), [['principal', 'public', 'Financement']]);

  const many = topologyOf([{ id: 'retail', port: 3510, replicas: 2 }, { id: 'pro', port: 3520, applications: ['famille'], pgUrlEnv: 'SOCLE_PG_URL_CHUB_PRO' }]);
  assert.deepEqual(many.erreurs, []);
  assert.deepEqual(many.topologie.chubs.map((c) => [c.id, c.schema, c.financing.schema]), [
    ['principal', 'public', 'Financement'], ['retail', 'chub_retail', 'Financement_chub_retail'], ['pro', 'chub_pro', 'Financement_chub_pro'],
  ]);
  // A saved topology, already normalized, is read back identical (the Forge page rewrites the file).
  assert.deepEqual(validerTopologie(JSON.parse(JSON.stringify(many.topologie))).topologie.chubs, many.topologie.chubs);
  assert.doesNotMatch(JSON.stringify(topologiePublique(many.topologie).chubs), /127\.0\.0\.1|SOCLE_PG_URL|3510/);

  const refused = (chubs, reason) => assert.match(topologyOf(chubs).erreurs.join('\n'), reason);
  refused([{ id: 'principal', port: 3510 }], /réservé/);
  refused([{ id: 'a b', port: 3510 }], /id invalide/);
  refused([{ id: 'one', port: 3410 }], /Conflit de port TCP 3410/);
  refused([{ id: 'one', port: 3510, replicas: 2 }, { id: 'two', port: 3511 }], /Conflit de port TCP 3511/);
  refused([{ id: 'one', port: 3510 }, { id: 'two', port: 3520, schema: 'chub_one' }], /partage la base et le schéma/);
  refused([{ id: 'one', port: 3510, schema: 'x"; DROP' }], /schema invalide/);
  refused([{ id: 'one', port: 3510, delivery: 'autre' }], /delivery invalide/);
  assert.throws(() => modulesForChub({ applications: ['inconnue'] }), /Application inconnue/);
  assert.throws(() => chubStores(many.topologie, { env: {}, principalUrl: 'postgres://x/y' }), /SOCLE_PG_URL_CHUB_PRO/);
});

test('Façade rules · address, then header, then door ; one session per CHUB ; a door never leads out of the site', () => {
  const { chubs } = topologyOf([{ id: 'retail', port: 3510 }, { id: 'closed', port: 3520, active: false }]).topologie;
  const pick = (url, headers = {}) => { const r = resolveChub({ url, headers, chubs }); return [r.chub?.id ?? null, r.url]; };
  assert.deepEqual(pick('/api/x?a=1'), ['principal', '/api/x?a=1']);
  assert.deepEqual(pick('/api/c/retail/chub/demande?a=1', { 'x-rjs-chub': 'principal' }), ['retail', '/api/chub/demande?a=1']);
  assert.deepEqual(pick('/api/x', { 'x-rjs-chub': 'retail', cookie: 'rjs_chub=closed' }), ['retail', '/api/x']);
  assert.deepEqual(pick('/api/x', { cookie: 'rjs_chub=retail' }), ['retail', '/api/x']);
  assert.deepEqual(pick('/api/x', { cookie: 'rjs_chub=closed' }), ['principal', '/api/x'], 'an outdated door is ignored');
  assert.equal(resolveChub({ url: '/api/c/nowhere/x', chubs }).unknown, 'nowhere');

  const retail = chubs[1];
  const browser = 'theme=dark; rjs_session=A; rjs_session_retail=B; rjs_chub=retail';
  assert.equal(cookiesForChub(browser, chubs[0]), 'theme=dark; rjs_session=A');
  assert.equal(cookiesForChub(browser, retail), 'theme=dark; rjs_session=B; rjs_chub=retail; rjs_session_retail=B');
  assert.equal(cookiesForChub('rjs_session=A', retail), 'rjs_chub=retail', 'the principal session never reaches another CHUB');
  assert.deepEqual(setCookiesFromChub('rjs_session=C; Path=/', retail), ['rjs_session_retail=C; Path=/']);

  const door = (to) => doorResponse(`/api/enter?to=${encodeURIComponent(to)}`, retail).location;
  assert.deepEqual(['/famille?x=1', 'https://evil.test/', '//evil.test', '/\\evil.test', 'javascript:alert(1)'].map(door), ['/famille?x=1', '/', '/', '/', '/']);
});

test('Identity directory · signed, dated, bound to one CHUB ; an unreachable CHUB is not an unknown account', async (t) => {
  const secret = randomBytes(32).toString('hex');
  const [a, b] = [{ id: 'a' }, { id: 'b' }];
  const account = { user: { id: 'usr_1', label: 'Nora', userType: 'individuel', fictitious: false }, credential: null };
  let clock = Date.now;
  const respond = createIdentityResponder({ chub: b, secret, source: { find: async (id) => (id === 'usr_1' ? account : null) }, now: () => clock() });
  const server = createServer(async (req, res) => { if (!(await respond(req, res))) { res.writeHead(418); res.end(); } });
  const url = await new Promise((done) => { server.listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${server.address().port}`)); });
  t.after(() => { server.close(); server.closeAllConnections(); });

  const source = (chub, key = secret) => httpIdentitySource({ chub, urls: ['http://127.0.0.1:1', url], secret: key });
  assert.deepEqual(await source(b).find('usr_1'), account, 'the first replica is down, the second answers');
  assert.equal(await source(b).find('usr_2'), null);
  await assert.rejects(source(a).find('usr_1'), /IDENTITY_HTTP_403/);
  await assert.rejects(source(b, 'another secret').find('usr_1'), /IDENTITY_HTTP_403/);
  clock = () => Date.now() + 120_000;
  await assert.rejects(source(b).find('usr_1'), /IDENTITY_HTTP_403/, 'an old request cannot be replayed');
  clock = Date.now;
  assert.equal((await fetch(`${url}/internal/identity/v1/usr_1`)).status, 403);

  const down = httpIdentitySource({ chub: a, urls: ['http://127.0.0.1:1'], secret });
  const directory = createIdentityDirectory([down, source(b)]);
  assert.equal((await directory.find('usr_1')).found.chub.id, 'b');
  assert.deepEqual(await directory.find('usr_2'), { found: null, unavailable: ['a'] });
  assert.deepEqual(await createIdentityDirectory([]).find('usr_1'), { found: null, unavailable: [] });
});

test('Two complete CHUBs and a leg 2 of its own : separate accounts and data, one leg 2 for both, and any of them may stop', async (t) => {
  const savedSecret = process.env.SOCLE_AUTH_SECRET;
  process.env.SOCLE_AUTH_SECRET = randomBytes(32).toString('hex');
  const suffix = randomBytes(4).toString('hex');
  const database = new URL(adresseDesEssais());
  database.searchParams.delete('options');
  const admin = new pg.Pool({ connectionString: database.href, max: 2 });
  const base = await ouvrirBaseEssai();
  const leg2 = schemasExploitationDe(`leg2_${suffix}`);
  const open = [];
  const created = [`chub_t${suffix}`, `Financement_chub_t${suffix}`, leg2.program, leg2.operations, schemaMoteur2iamDe(`leg2_${suffix}`)];
  t.after(async () => {
    for (const server of open.reverse()) await server.close().catch(() => {});
    for (const schema of created) await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await admin.end();
    await base.supprimer();
    if (savedSecret === undefined) delete process.env.SOCLE_AUTH_SECRET; else process.env.SOCLE_AUTH_SECRET = savedSecret;
  });

  // 1. Install: the second CHUB gets its schema and its own Financing engine, and no leg 2.
  const declared = { id: `t${suffix}`, name: 'Second', port: 3510, applications: ['famille'], financing: { servicePort: 3540 } };
  const draft = topologyOf([declared]).topologie;
  const [store] = chubStores(draft, { principalUrl: database.href });
  const report = await installChub(store);
  assert.deepEqual([report.installed, report.check.aJour, report.check.financement.installe, report.check.exploitation.installe], [true, true, true, false]);
  assert.equal((await installChub(store)).installed, false, 'installing twice only checks');
  // Leg 2 is installed alone, tied to no CHUB schema.
  await installerMoteurExploitation(database.href, { hostSchema: `leg2_${suffix}` });

  // 2. Start everything on free ports, then the façade on the resulting topology.
  const quiet = { port: 0, host: '127.0.0.1', authMode: 'required', silencieux: true };
  const first = await startChub({ chub: { ...draft.chubs[0], schema: base.schema }, pgUrl: base.url, ...quiet });
  open.push(first);
  const second = await startChub({ chub: draft.chubs[1], pgUrl: database.href, ...quiet });
  open.push(second);
  const financing = await demarrerServeurFinancement({ chub: draft.chubs[1], pgUrl: database.href, schema: draft.chubs[1].financing.schema, ...quiet });
  open.push(financing);
  const { topologie, erreurs } = topologyOf([{ ...declared, port: second.port, financing: { servicePort: financing.port } }], {
    jambe1: { actif: true, port: first.port }, jambe2: { actif: true, port: 3999 },
  });
  assert.deepEqual(erreurs, []);
  const exploitation = await demarrerServeurJambe2({
    topologie,
    pgUrl: database.href, schema: leg2.program, ...quiet,
  });
  open.push(exploitation);
  topologie.jambe2.port = exploitation.port;
  topologie.jambe2.url = exploitation.url;
  const facade = await demarrerDispatcheurBiChub({ topologie, port: 0, silencieux: true });
  open.push(facade);
  const id = declared.id;

  const modules = (server) => server.socle.registry.describe().map((m) => m.id);
  assert.ok(modules(first).includes('mon-projet-de-vie') && modules(first).includes('famille'));
  assert.ok(modules(second).includes('famille') && !modules(second).includes('mon-projet-de-vie'), 'each CHUB drives its own lot');

  /** A browser: keeps its cookies, follows no redirect. */
  const browser = () => {
    const jar = new Map();
    const call = async (path, options = {}) => {
      const res = await fetch(`${facade.url}${path}`, {
        redirect: 'manual', ...options,
        headers: { 'content-type': 'application/json', origin: facade.url, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...options.headers },
      });
      for (const line of res.headers.getSetCookie()) { const [, name, value] = /^([^=]+)=([^;]*)/.exec(line); if (value) jar.set(name, value); else jar.delete(name); }
      return res;
    };
    return { jar, call, ask: (demande, entree, path = '/api/chub/demande') => call(path, { method: 'POST', body: JSON.stringify({ demande, ...(entree ? { entree } : {}) }) }) };
  };
  const signUp = (b, email, label) => b.ask('CHUB.SESSION.INSCRIRE', {
    label, userType: 'individuel', openingStock: 0, email, password: 'Un-mot-de-passe-2026!', requestKey: `${label}-${suffix}`,
  });
  const leg2Call = (b) => b.ask('CHUB.OPS.ETATS_OUTILS.VUE_360');

  // 3. The same address opens one account per CHUB, from the same browser, without mixing them.
  const nora = browser();
  const email = `nora-${suffix}@rjs-forecast.local`;
  const onFirst = await signUp(nora, email, 'Nora un');
  assert.ok(onFirst.ok, await onFirst.clone().text());
  assert.equal(onFirst.headers.get('x-rjs-chub'), 'principal');
  const firstToken = nora.jar.get('rjs_session');

  const door = await nora.call(`/api/c/${id}/enter?to=/famille`);
  assert.deepEqual([door.status, door.headers.get('location'), nora.jar.get('rjs_chub'), nora.jar.get('rjs_chub_ui')], [302, '/famille', id, id]);
  assert.equal((await nora.ask('CHUB.BUDGET.CYCLE_COURANT.LIRE')).status === 200, false, 'the session of the first CHUB opens nothing here');
  const onSecond = await signUp(nora, email, 'Nora deux');
  assert.ok(onSecond.ok, await onSecond.clone().text());
  assert.equal(onSecond.headers.get('x-rjs-chub'), id);
  assert.equal(nora.jar.get('rjs_session'), firstToken, 'the first session is untouched');
  assert.ok(nora.jar.get(`rjs_session_${id}`));

  const labels = async (schema) => (await admin.query(`SELECT label FROM "${schema}"."SY_users" ORDER BY label`)).rows.map((r) => r.label);
  assert.deepEqual([await labels(base.schema), await labels(store.chub.schema)], [['Nora un'], ['Nora deux']]);
  // A token of the first CHUB, even placed under the name of the second, is cryptographically refused (401).
  const forged = await fetch(`${facade.url}/api/chub/demande`, {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: `rjs_chub=${id}; rjs_session_${id}=${firstToken}` }, body: JSON.stringify({ demande: 'CHUB.CYCLE.ACTIF.LIRE' }),
  });
  assert.equal(forged.status, 401);

  // 4. One leg 2 for both, whichever CHUB opened the session ; same address, two distinct profiles.
  assert.equal((await leg2Call(nora)).status, 200, 'account of the second CHUB');
  await nora.call('/api/c/principal/enter');
  assert.equal(nora.jar.has('rjs_chub'), false);
  assert.equal(nora.jar.has('rjs_chub_ui'), false);
  assert.equal((await leg2Call(nora)).status, 200, 'account of the principal CHUB');
  const mirrored = (await admin.query(`SELECT login, role, auth::text AS auth FROM "${leg2.program}"."SY_credentials" ORDER BY login`)).rows;
  assert.deepEqual(mirrored.map((r) => r.login), [email, `${id}:${email}`].sort());
  assert.ok(mirrored.every((r) => r.auth.includes('ssoOnly') && !r.auth.includes('hash')), 'no password hash travels');

  // 5. Each CHUB calls its own Financing engine ; without a declared service, it never borrows another's.
  await nora.call(`/api/c/${id}/enter`);
  const health = await nora.ask('CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE');
  assert.equal(health.status, 200, await health.clone().text());
  assert.equal(health.headers.get('x-rjs-moteur-id'), `moteur-financement-${id}`);
  assert.notEqual((await nora.ask('CHUB.MOTEUR_FINANCEMENT.SANTE.LIRE', null, '/api/c/principal/chub/demande')).headers.get('x-rjs-moteur-id'), `moteur-financement-${id}`);
  assert.equal((await nora.call('/api/c/nowhere/health')).status, 404);

  const healthz = async () => { const res = await fetch(`${facade.url}/healthz`); return [res.status, await res.json()]; };
  const [status, all] = await healthz();
  assert.deepEqual([status, all.jambe1.ok, all.chubs[id].ok, all.chubs[id].financement.ok, all.jambe2.ok], [200, true, true, true, true]);

  // 6. Moving to a new database keeps the CHUB's data and its engine (what « base:mettre-a-jour » does).
  const copy = `rjs_multi_chub_${suffix}`;
  const copyUrl = Object.assign(new URL(database.href), { pathname: `/${copy}` }).href;
  await admin.query(`CREATE DATABASE "${copy}" TEMPLATE template0`);
  try {
    const [moved] = await reloadChubs([store], { oldDatabase: database.href, newDatabase: copyUrl });
    assert.equal(moved.chub, id);
    const target = new pg.Client({ connectionString: copyUrl });
    await target.connect();
    try {
      const { rows } = await target.query(`SELECT label FROM "${store.chub.schema}"."SY_users"`);
      assert.deepEqual(rows, [{ label: 'Nora deux' }]);
    } finally { await target.end(); }
  } finally {
    await admin.query(`DROP DATABASE IF EXISTS "${copy}" WITH (FORCE)`);
  }

  // 7. Stop the principal CHUB, then the other: what remains keeps working, leg 2 until the end.
  await first.close();
  assert.equal((await leg2Call(nora)).status, 200, 'leg 2 without the principal CHUB, for an account of the other');
  assert.equal((await nora.ask('CHUB.SESSION.ETAT.LIRE')).status, 200, 'the second CHUB without the first');
  await nora.call('/api/c/principal/enter');
  assert.equal((await nora.ask('CHUB.SESSION.ETAT.LIRE')).status, 502);
  assert.equal((await leg2Call(nora)).status, 200, 'leg 2 for an account whose own CHUB is stopped');
  await second.close();
  exploitation.projecteurSso.invalider();
  assert.equal((await leg2Call(nora)).status, 200, 'leg 2 without any CHUB');
  const [statusAfter, after] = await healthz();
  assert.deepEqual([statusAfter, after.status, after.jambe2.ok], [503, 'degraded', true]);
});

test('Per-CHUB cryptographic secrets · HKDF derivation, sessionSecretEnv validation, anti-double-derivation, rotation, and strict resolver', () => {
  const master = randomBytes(32).toString('hex');
  const oldMaster = randomBytes(32).toString('hex');
  const dedicatedPro = randomBytes(32).toString('hex');
  const oldDedicatedPro = randomBytes(32).toString('hex');

  // 1. HKDF-SHA256 derivation: principal keeps master unchanged; secondary CHUBs are distinct and deterministic.
  assert.equal(deriveChubSessionSecret(master, 'principal'), master);
  const retailSecret = deriveChubSessionSecret(master, 'retail');
  const proDerived = deriveChubSessionSecret(master, 'pro');
  assert.equal(retailSecret.length, 64);
  assert.match(retailSecret, /^[0-9a-f]{64}$/);
  assert.equal(deriveChubSessionSecret(master, 'retail'), retailSecret, 'HKDF derivation is deterministic');
  assert.notEqual(retailSecret, master);
  assert.notEqual(proDerived, master);
  assert.notEqual(retailSecret, proDerived);
  assert.equal(deriveChubSessionSecret(null, 'retail'), null);

  // 2. sessionSecretEnv validation & non-exposure in publicChubs / topologiePublique.
  const valid = topologyOf([
    { id: 'retail', port: 3510 },
    { id: 'pro', port: 3520, sessionSecretEnv: 'SOCLE_AUTH_SECRET_PRO' },
    { id: 'dormant', port: 3530, active: false, sessionSecretEnv: 'SOCLE_AUTH_SECRET_DORMANT' },
  ]);
  assert.deepEqual(valid.erreurs, []);
  const [principalChub, retailChub, proChub] = valid.topologie.chubs;
  assert.equal(principalChub.sessionSecretEnv, null);
  assert.equal(retailChub.sessionSecretEnv, null);
  assert.equal(proChub.sessionSecretEnv, 'SOCLE_AUTH_SECRET_PRO');
  assert.deepEqual(validerTopologie(JSON.parse(JSON.stringify(valid.topologie))).topologie.chubs, valid.topologie.chubs);
  assert.doesNotMatch(JSON.stringify(publicChubs(valid.topologie.chubs)), /SOCLE_AUTH_SECRET_PRO|sessionSecretEnv/);
  assert.doesNotMatch(JSON.stringify(topologiePublique(valid.topologie).chubs), /SOCLE_AUTH_SECRET_PRO|sessionSecretEnv/);

  assert.match(topologyOf([{ id: 'bad', port: 3510, sessionSecretEnv: 'lowercase_env' }]).erreurs.join('\n'), /sessionSecretEnv invalide/);
  assert.match(topologyOf([{ id: 'bad', port: 3510, sessionSecretEnv: '' }]).erreurs.join('\n'), /sessionSecretEnv invalide/);

  // 3. resolveChubSessionSecrets: master/HKDF, dedicated override, fail-closed, anti-double-derivation, rotation.
  const envBase = {
    SOCLE_AUTH_SECRET: master,
    SOCLE_AUTH_SECRET_PREVIOUS: oldMaster,
    SOCLE_AUTH_SECRET_PRO: dedicatedPro,
    SOCLE_AUTH_SECRET_PRO_PREVIOUS: oldDedicatedPro,
  };
  assert.deepEqual(resolveChubSessionSecrets(principalChub, { env: envBase, shared: true }), {
    sessionSecret: master,
    previousSessionSecret: oldMaster,
  });
  assert.deepEqual(resolveChubSessionSecrets(retailChub, { env: envBase, shared: true }), {
    sessionSecret: retailSecret,
    previousSessionSecret: deriveChubSessionSecret(oldMaster, 'retail'),
  });
  assert.deepEqual(resolveChubSessionSecrets(proChub, { env: envBase, shared: true }), {
    sessionSecret: dedicatedPro,
    previousSessionSecret: oldDedicatedPro,
  });
  assert.throws(
    () => resolveChubSessionSecrets(proChub, { env: { SOCLE_AUTH_SECRET: master }, shared: true }),
    /SOCLE_AUTH_SECRET_PRO/,
    'missing dedicated secret fails closed in shared mode',
  );
  assert.deepEqual(
    resolveChubSessionSecrets(proChub, { env: { SOCLE_AUTH_SECRET: master }, shared: false }),
    { sessionSecret: proDerived, previousSessionSecret: null },
    'local mode falls back cleanly when dedicated env is absent',
  );
  assert.throws(
    () => resolveChubSessionSecrets(proChub, { env: { SOCLE_AUTH_SECRET_PRO: 'short' }, shared: false }),
    /trop court/,
  );

  // Anti-double-derivation when spawned by start.mjs (`SOCLE_CHUB_SECRET_RESOLVED === chub.id`).
  const oldRetailSecret = deriveChubSessionSecret(oldMaster, 'retail');
  assert.deepEqual(
    resolveChubSessionSecrets(retailChub, {
      env: { SOCLE_AUTH_SECRET: retailSecret, SOCLE_AUTH_SECRET_PREVIOUS: oldRetailSecret, SOCLE_CHUB_SECRET_RESOLVED: 'retail' },
      shared: true,
    }),
    { sessionSecret: retailSecret, previousSessionSecret: oldRetailSecret },
    'already-resolved child env must never be HKDF-derived a second time',
  );
  assert.deepEqual(
    resolveChubSessionSecrets(proChub, {
      env: { SOCLE_AUTH_SECRET: dedicatedPro, SOCLE_CHUB_SECRET_RESOLVED: 'pro' },
      shared: true,
    }),
    { sessionSecret: dedicatedPro, previousSessionSecret: null },
    'already-resolved child env works even after sessionSecretEnv is stripped',
  );

  // 4. createChubSessionsResolver: strict verification per CHUB, zero fallback, inactive secondary skipped.
  const resolver = createChubSessionsResolver({
    chubs: valid.topologie.chubs,
    env: envBase,
    shared: true,
    createSessionsFn: createSessions,
  });
  const now = Date.now();
  const tokPrincipal = createSessions({ secret: master }).issue('usr_same', now);
  const tokRetail = createSessions({ secret: retailSecret }).issue('usr_same', now);
  const tokPro = createSessions({ secret: dedicatedPro }).issue('usr_same', now);
  const tokOldRetail = createSessions({ secret: oldRetailSecret }).issue('usr_same', now);
  const tokOldPro = createSessions({ secret: oldDedicatedPro }).issue('usr_same', now);

  assert.equal(resolver.verify(tokPrincipal, now, { headers: {} })?.chubId, 'principal');
  assert.equal(resolver.verify(tokPrincipal, now, { headers: { 'x-rjs-chub': 'principal' } })?.chubId, 'principal');
  assert.equal(resolver.verify(tokPrincipal, now, { headers: { 'x-rjs-chub': 'retail' } }), null, 'principal token rejected on retail');
  assert.equal(resolver.verify(tokPrincipal, now, { headers: { 'x-rjs-chub': 'pro' } }), null, 'principal token rejected on pro');
  assert.equal(resolver.verify(tokRetail, now, { headers: { 'x-rjs-chub': 'retail' } })?.chubId, 'retail');
  assert.equal(resolver.verify(tokRetail, now, { headers: {} }), null, 'retail token rejected without header (zero fallback)');
  assert.equal(resolver.verify(tokRetail, now, { headers: { 'x-rjs-chub': 'pro' } }), null, 'retail token rejected on pro');
  assert.equal(resolver.verify(tokRetail, now, { headers: { 'x-rjs-chub': 'unknown' } }), null, 'unknown CHUB rejected');
  assert.equal(resolver.verify(tokRetail, now, { headers: { 'x-rjs-chub': 'dormant' } }), null, 'inactive secondary CHUB rejected');
  assert.equal(resolver.verify(tokPro, now, { headers: { 'x-rjs-chub': 'pro' } })?.chubId, 'pro');
  assert.equal(resolver.verify(tokOldRetail, now, { headers: { 'x-rjs-chub': 'retail' } })?.chubId, 'retail', 'HKDF previous secret rotation works');
  assert.equal(resolver.verify(tokOldRetail, now, { headers: { 'x-rjs-chub': 'principal' } }), null, 'previous retail secret rejected on principal');
  assert.equal(resolver.verify(tokOldPro, now, { headers: { 'x-rjs-chub': 'pro' } })?.chubId, 'pro', 'dedicated *_PREVIOUS rotation works');
  assert.equal(resolver.verify(tokOldPro, now, { headers: { 'x-rjs-chub': 'retail' } }), null, 'previous pro secret rejected on retail');
});

test('Double door cookie (rjs_chub HttpOnly + rjs_chub_ui non-HttpOnly) & cookiesForChub filtering', () => {
  const { chubs } = topologyOf([{ id: 'retail', port: 3510 }]).topologie;
  const [principal, retail] = chubs;

  assert.equal(CHUB_COOKIE, 'rjs_chub');
  assert.equal(CHUB_UI_COOKIE, 'rjs_chub_ui');

  const openRetail = doorResponse('/api/enter?to=/famille', retail, { secure: true });
  assert.equal(openRetail.location, '/famille');
  assert.equal(openRetail.cookies.length, 2);
  assert.equal(openRetail.cookie, openRetail.cookies[0]);
  assert.match(openRetail.cookies[0], /^rjs_chub=retail; Path=\/; HttpOnly; SameSite=Lax; Max-Age=31536000; Secure$/);
  assert.match(openRetail.cookies[1], /^rjs_chub_ui=retail; Path=\/; SameSite=Lax; Max-Age=31536000; Secure$/);
  assert.doesNotMatch(openRetail.cookies[1], /HttpOnly/i, 'UI cookie must be readable by browser JS');

  const openPrincipal = doorResponse('/api/enter?to=/', principal);
  assert.equal(openPrincipal.cookies.length, 2);
  assert.equal(openPrincipal.cookie, openPrincipal.cookies[0]);
  assert.match(openPrincipal.cookies[0], /^rjs_chub=; Path=\/; HttpOnly; SameSite=Lax; Max-Age=0$/);
  assert.match(openPrincipal.cookies[1], /^rjs_chub_ui=; Path=\/; SameSite=Lax; Max-Age=0$/);
  assert.doesNotMatch(openPrincipal.cookies[1], /HttpOnly/i);

  const browser = 'theme=dark; rjs_session=A; rjs_session_retail=B; rjs_chub=retail; rjs_chub_ui=retail';
  assert.equal(cookiesForChub(browser, principal), 'theme=dark; rjs_session=A', 'rjs_chub_ui stripped for principal');
  assert.equal(cookiesForChub(browser, retail), 'theme=dark; rjs_session=B; rjs_chub=retail; rjs_session_retail=B', 'rjs_chub_ui stripped for secondary CHUB');
});

test('Identity directory strict mode & pivot verifier inFlight coalescing + CHUB-scoped cache', async () => {
  const calls = { a: 0, b: 0 };
  const findArgs = [];
  let releaseB;
  const gateB = new Promise((r) => { releaseB = r; });

  const srcA = {
    chub: { id: 'a', keepRoles: true },
    async find(userId) {
      calls.a += 1;
      if (userId === 'usr_same' || userId === 'usr_only_a') {
        return { user: { id: userId, label: 'User A' }, credential: { login: 'a@test', role: 'admin', sessionsFrom: 0, revokedSessions: {} } };
      }
      return null;
    },
  };
  const srcB = {
    chub: { id: 'b', keepRoles: false },
    async find(userId) {
      calls.b += 1;
      await gateB;
      if (userId === 'usr_same') {
        return { user: { id: userId, label: 'User B' }, credential: { login: 'b@test', role: 'admin', sessionsFrom: 0, revokedSessions: {} } };
      }
      return null;
    },
  };

  const baseDir = createIdentityDirectory([srcA, srcB]);
  const instrumentedDir = {
    async find(userId, opts) {
      findArgs.push({ userId, ...opts });
      return baseDir.find(userId, opts);
    },
  };

  // Strict mode on unknown / missing CHUB never queries source A.
  assert.deepEqual(await baseDir.find('usr_only_a', { hint: 'unknown', strict: true }), { found: null, unavailable: [] });
  assert.equal(calls.a, 0);

  // Coalescing inFlight: 20 concurrent verifications for (b, usr_same) trigger ONE single directory lookup.
  const verifier = creerVerificateurDeCompte(instrumentedDir);
  const now = Date.now();
  const sessB = { userId: 'usr_same', sessionId: 's_b', issuedAt: now, chubId: 'b' };
  const sessA = { userId: 'usr_same', sessionId: 's_a', issuedAt: now, chubId: 'a' };

  const pendingB = Array.from({ length: 20 }, () => verifier(sessB, 'b'));
  const resA = await verifier(sessA, 'a');
  assert.deepEqual(resA, { valide: true, administrateur: true }, 'same userId on CHUB a is resolved independently from CHUB b');
  assert.equal(calls.a, 1);

  releaseB();
  const resultsB = await Promise.all(pendingB);
  assert.equal(calls.b, 1, '20 concurrent calls coalesced into 1 single inFlight lookup');
  assert.ok(resultsB.every((r) => r.valide === true && r.administrateur === false), 'CHUB b keeps keepRoles=false');
  assert.ok(findArgs.every((a) => a.strict === true), 'strict=true propagated whenever session.chubId is set');

  // Strict check: usr_only_a with hint='b' must NOT fall back to source A.
  const callsABefore = calls.a;
  assert.deepEqual(await baseDir.find('usr_only_a', { hint: 'b', strict: true }), { found: null, unavailable: [] });
  assert.equal(calls.a, callsABefore, 'strict mode never scans source A');

  // inFlight cleanup on error: a failing lookup does not poison subsequent retries.
  let flakyCount = 0;
  const flakyVerifier = creerVerificateurDeCompte({
    async find() {
      flakyCount += 1;
      if (flakyCount === 1) throw new Error('transient');
      return { found: { user: { id: 'usr_retry' }, credential: { role: 'member', sessionsFrom: 0, revokedSessions: {} }, chub: { id: 'b', keepRoles: false } }, unavailable: [] };
    },
  });
  await assert.rejects(() => flakyVerifier({ userId: 'usr_retry', issuedAt: now, sessionId: 's1', chubId: 'b' }, 'b'), /transient/);
  assert.deepEqual(await flakyVerifier({ userId: 'usr_retry', issuedAt: now, sessionId: 's1', chubId: 'b' }, 'b'), { valide: true, administrateur: false });
  assert.equal(flakyCount, 2);
});

test('dev-fab-chub · exposes CHUB sessionSecretEnv masked and documents HKDF derivation on SOCLE_AUTH_SECRET', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'rjs-dev-fab-chub-'));
  const topoPath = join(dir, 'plateforme-topologie.json');
  const savedVar = process.env.SOCLE_AUTH_SECRET_RETAIL_TEST;
  process.env.SOCLE_AUTH_SECRET_RETAIL_TEST = 'super-secret-value-never-exposed-123456';
  t.after(() => {
    rmSync(dir, { recursive: true, force: true });
    if (savedVar === undefined) delete process.env.SOCLE_AUTH_SECRET_RETAIL_TEST;
    else process.env.SOCLE_AUTH_SECRET_RETAIL_TEST = savedVar;
  });

  const { topologie } = topologyOf([{ id: 'retail', port: 3510, sessionSecretEnv: 'SOCLE_AUTH_SECRET_RETAIL_TEST' }]);
  writeFileSync(topoPath, JSON.stringify(topologie, null, 2), 'utf8');

  const svc = devFabChubModule.setup({ parameters: null, stateOf: () => ({}), modules: {} });
  const res = await svc.lireParametresChub({ userId: 'usr_admin' }, { _fichierTopologie: topoPath });
  const masterRow = res.parametres.find((p) => p.nom === 'SOCLE_AUTH_SECRET');
  const chubRow = res.parametres.find((p) => p.nom === 'SOCLE_AUTH_SECRET_RETAIL_TEST');
  assert.ok(masterRow && masterRow.masqueSecret === true);
  assert.match(masterRow.description, /HKDF/i);
  assert.match(masterRow.description, /sessionSecretEnv/);
  assert.ok(chubRow && chubRow.masqueSecret === true);
  assert.ok(chubRow.valeur.includes('***'));
  assert.doesNotMatch(JSON.stringify(res.parametres), /super-secret-value-never-exposed/);
});

test('Cross-CHUB cryptographic isolation (PG 17) · same userId collision, *_PREVIOUS rotation, strict Leg 2 SSO, and direct Financing 401', async (t) => {
  const savedSecret = process.env.SOCLE_AUTH_SECRET;
  const savedPrevSecret = process.env.SOCLE_AUTH_SECRET_PREVIOUS;
  const oldMaster = randomBytes(32).toString('hex');
  const newMaster = randomBytes(32).toString('hex');
  process.env.SOCLE_AUTH_SECRET = newMaster;
  process.env.SOCLE_AUTH_SECRET_PREVIOUS = oldMaster;

  const suffix = randomBytes(4).toString('hex');
  const secId = `s${suffix}`;
  const tempDbName = `rjs_lot1a_iso_${suffix}`;
  const baseRoot = new URL(adresseDesEssais());
  baseRoot.searchParams.delete('options');
  const maintenanceUrl = Object.assign(new URL(baseRoot.href), { pathname: '/postgres' }).href;
  const adminRoot = new pg.Pool({ connectionString: maintenanceUrl, max: 2 });
  adminRoot.on('error', () => {});
  await adminRoot.query(`CREATE DATABASE "${tempDbName}" TEMPLATE template0`);
  const tempDbUrl = Object.assign(new URL(baseRoot.href), { pathname: `/${tempDbName}` }).href;
  const tempPool = new pg.Pool({ connectionString: tempDbUrl, max: 2 });
  tempPool.on('error', () => {});

  const open = [];
  t.after(async () => {
    for (const server of open.reverse()) await server.close().catch(() => {});
    await tempPool.end().catch(() => {});
    await adminRoot.query(`DROP DATABASE IF EXISTS "${tempDbName}" WITH (FORCE)`).catch(() => {});
    await adminRoot.end().catch(() => {});
    if (savedSecret === undefined) delete process.env.SOCLE_AUTH_SECRET;
    else process.env.SOCLE_AUTH_SECRET = savedSecret;
    if (savedPrevSecret === undefined) delete process.env.SOCLE_AUTH_SECRET_PREVIOUS;
    else process.env.SOCLE_AUTH_SECRET_PREVIOUS = savedPrevSecret;
  });

  // 1. Install principal CHUB, secondary CHUB (+ its Financing engine), and Leg 2 in the isolated temporary database.
  const principalSchema = `chub_p_${suffix}`;
  const declared = { id: secId, name: 'Second Iso', port: 3610, applications: ['famille'], financing: { servicePort: 3640 } };
  const draft = topologyOf([declared], { jambe1: { actif: true, port: 3600, schema: principalSchema } }).topologie;
  const [principalChub, secChub] = draft.chubs;
  const { installer } = await import('../../m_moteur/base-de-donnees/m_installer.mjs');
  const { m_urlWithSchema } = await import('../../m_moteur/base-de-donnees/m_standalone.mjs');
  await tempPool.query(`CREATE SCHEMA "${principalSchema}"`);
  await installer(m_urlWithSchema(tempDbUrl, principalSchema));
  const [secStore] = chubStores(draft, { principalUrl: tempDbUrl });
  const secReport = await installChub(secStore);
  assert.equal(secReport.installed, true);
  const leg2 = schemasExploitationDe(`leg2_${suffix}`);
  await installerMoteurExploitation(tempDbUrl, { hostSchema: `leg2_${suffix}` });

  // 2. Start principal CHUB, secondary CHUB, secondary Financing engine, Leg 2, and Façade.
  const quiet = { port: 0, host: '127.0.0.1', authMode: 'required', silencieux: true };
  const first = await startChub({ chub: principalChub, pgUrl: tempDbUrl, ...quiet });
  open.push(first);
  const second = await startChub({ chub: secChub, pgUrl: tempDbUrl, ...quiet });
  open.push(second);
  const financingSec = await demarrerServeurFinancement({
    chub: secChub,
    pgUrl: tempDbUrl,
    schema: secChub.financing.schema,
    ...quiet,
  });
  open.push(financingSec);

  const { topologie, erreurs } = topologyOf(
    [{ ...declared, port: second.port, financing: { servicePort: financingSec.port } }],
    { jambe1: { actif: true, port: first.port, schema: principalSchema }, jambe2: { actif: true, port: 3998 } },
  );
  assert.deepEqual(erreurs, []);

  const exploitation = await demarrerServeurJambe2({
    topologie,
    pgUrl: tempDbUrl,
    schema: leg2.program,
    ...quiet,
  });
  open.push(exploitation);
  topologie.jambe2.port = exploitation.port;
  topologie.jambe2.url = exploitation.url;

  const facade = await demarrerDispatcheurBiChub({ topologie, port: 0, silencieux: true });
  open.push(facade);

  // 3. Create the EXACT SAME `userId` in BOTH principal AND secondary CHUB, plus a user existing ONLY in principal.
  const regShared = await fetch(`${first.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: first.url },
    body: JSON.stringify({
      demande: 'CHUB.SESSION.INSCRIRE',
      entree: {
        label: 'Alice Principal', userType: 'individuel', openingStock: 0,
        email: `alice-p-${suffix}@rjs.local`, password: 'Un-mot-de-passe-2026!', requestKey: `alice-p-${suffix}`,
      },
    }),
  });
  assert.ok(regShared.ok, await regShared.clone().text());
  const sharedUserId = (await regShared.json()).donnees.userId;
  const tokenPrincipal = /^rjs_session=([^;]+)/.exec(regShared.headers.getSetCookie()[0])[1];

  // Mirror the EXACT SAME userId into secondary CHUB (different profile/email) so only crypto separates their tokens!
  await second.socle.modules.users.assurerProfilSso({
    id: sharedUserId, label: 'Alice Second', userType: 'individuel', fictitious: false,
  });
  await second.socle.store.within(sharedUserId, async () => {
    await second.socle.om.command('seedSecUserCred', { userId: sharedUserId }, {}, (tx) => {
      second.socle.om.create(tx, 'credential', {
        login: `alice-s-${suffix}@rjs.local`,
        auth: { ssoOnly: true },
        role: 'member',
        sessionsFrom: 0,
      }, { userId: sharedUserId });
      return { ok: true };
    });
  }, { lotsApres: [] });

  // Second user existing ONLY in principal (never in secondary CHUB).
  const regOnlyP = await fetch(`${first.url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: first.url },
    body: JSON.stringify({
      demande: 'CHUB.SESSION.INSCRIRE',
      entree: {
        label: 'Bob Only Principal', userType: 'individuel', openingStock: 0,
        email: `bob-p-${suffix}@rjs.local`, password: 'Un-mot-de-passe-2026!', requestKey: `bob-p-${suffix}`,
      },
    }),
  });
  assert.ok(regOnlyP.ok, await regOnlyP.clone().text());
  const onlyPrincipalUserId = (await regOnlyP.json()).donnees.userId;

  const secNewSecret = deriveChubSessionSecret(newMaster, secId);
  const secOldSecret = deriveChubSessionSecret(oldMaster, secId);
  const tokenSec = createSessions({ secret: secNewSecret }).issue(sharedUserId);
  const oldTokenPrincipal = createSessions({ secret: oldMaster }).issue(sharedUserId);
  const oldTokenSec = createSessions({ secret: secOldSecret }).issue(sharedUserId);
  const secTokenForOnlyPrincipalUser = createSessions({ secret: secNewSecret }).issue(onlyPrincipalUserId);

  const postDemande = (url, demande, { cookie, headers = {} } = {}) => fetch(`${url}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: url, ...(cookie ? { cookie } : {}), ...headers },
    body: JSON.stringify({ demande }),
  });

  // 4. Anti-collision with same userId: cross-CHUB token is cryptographically rejected with 401 on CHUBs & façade.
  const okFirst = await postDemande(first.url, 'CHUB.PROFILS.LISTER', { cookie: `rjs_session=${tokenPrincipal}` });
  assert.equal(okFirst.status, 200);
  assert.equal((await okFirst.json()).donnees[0].label, 'Alice Principal');
  const okSecond = await postDemande(second.url, 'CHUB.PROFILS.LISTER', { cookie: `rjs_session=${tokenSec}` });
  assert.equal(okSecond.status, 200);
  assert.equal((await okSecond.json()).donnees[0].label, 'Alice Second');
  assert.equal((await postDemande(second.url, 'CHUB.PROFILS.LISTER', { cookie: `rjs_session=${tokenPrincipal}` })).status, 401, 'principal token rejected on secondary CHUB despite identical userId');
  assert.equal((await postDemande(first.url, 'CHUB.PROFILS.LISTER', { cookie: `rjs_session=${tokenSec}` })).status, 401, 'secondary token rejected on principal CHUB despite identical userId');
  assert.equal((await postDemande(facade.url, 'CHUB.PROFILS.LISTER', { cookie: `rjs_chub=${secId}; rjs_session_${secId}=${tokenPrincipal}` })).status, 401, 'façade cross-CHUB token forgery rejected with 401');

  // 5. Rotation *_PREVIOUS: tokens signed with previous master/derived secret remain valid on their own CHUB only.
  assert.equal((await postDemande(first.url, 'CHUB.PROFILS.LISTER', { cookie: `rjs_session=${oldTokenPrincipal}` })).status, 200, 'previous master secret accepted on principal');
  assert.equal((await postDemande(second.url, 'CHUB.PROFILS.LISTER', { cookie: `rjs_session=${oldTokenSec}` })).status, 200, 'previous HKDF secret accepted on secondary CHUB');
  assert.equal((await postDemande(second.url, 'CHUB.PROFILS.LISTER', { cookie: `rjs_session=${oldTokenPrincipal}` })).status, 401, 'previous master secret rejected on secondary CHUB');
  assert.equal((await postDemande(first.url, 'CHUB.PROFILS.LISTER', { cookie: `rjs_session=${oldTokenSec}` })).status, 401, 'previous secondary secret rejected on principal');

  // 6. Strict Leg 2 SSO: rejects cross-CHUB tokens and never falls back to principal when x-rjs-chub targets secondary CHUB.
  assert.equal((await postDemande(exploitation.url, 'CHUB.OPS.ETATS_OUTILS.VUE_360', { cookie: `rjs_session=${tokenPrincipal}`, headers: { 'x-rjs-chub': secId } })).status, 401, 'Leg 2 rejects principal token under secondary x-rjs-chub');
  assert.equal((await postDemande(exploitation.url, 'CHUB.OPS.ETATS_OUTILS.VUE_360', { cookie: `rjs_session=${tokenSec}`, headers: { 'x-rjs-chub': 'principal' } })).status, 401, 'Leg 2 rejects secondary token under principal x-rjs-chub');
  assert.equal((await postDemande(exploitation.url, 'CHUB.OPS.ETATS_OUTILS.VUE_360', { cookie: `rjs_session=${tokenSec}`, headers: { 'x-rjs-chub': secId } })).status, 200, 'Leg 2 accepts valid secondary token');
  assert.equal((await postDemande(exploitation.url, 'CHUB.OPS.ETATS_OUTILS.VUE_360', { cookie: `rjs_session=${oldTokenSec}`, headers: { 'x-rjs-chub': secId } })).status, 200, 'Leg 2 accepts rotated secondary token');
  assert.equal((await postDemande(exploitation.url, 'CHUB.OPS.ETATS_OUTILS.VUE_360', { cookie: `rjs_session=${secTokenForOnlyPrincipalUser}`, headers: { 'x-rjs-chub': secId } })).status, 401, 'Leg 2 strict SSO does not fall back to principal for an account absent from secondary CHUB');
  const { rows: leaked } = await tempPool.query(`SELECT id FROM "${leg2.program}"."SY_users" WHERE id = $1`, [onlyPrincipalUserId]);
  assert.deepEqual(leaked, [], 'principal-only user must never be projected into Leg 2 under a secondary CHUB request');

  // 7. Financing cross-CHUB 401 even in direct access (bypassing the façade completely).
  assert.equal((await postDemande(financingSec.url, 'CHUB.MOTEUR_FINANCEMENT.RESULTATS.LIRE', { cookie: `rjs_session=${tokenPrincipal}` })).status, 401, 'direct Financing rejects principal token with 401');
  assert.equal((await postDemande(financingSec.url, 'CHUB.MOTEUR_FINANCEMENT.RESULTATS.LIRE', { cookie: `rjs_session=${oldTokenPrincipal}` })).status, 401, 'direct Financing rejects previous principal token with 401');
  assert.equal((await postDemande(financingSec.url, 'CHUB.MOTEUR_FINANCEMENT.RESULTATS.LIRE', { cookie: `rjs_session=${tokenSec}` })).status, 200, 'direct Financing accepts valid secondary CHUB token');
  assert.equal((await postDemande(financingSec.url, 'CHUB.MOTEUR_FINANCEMENT.RESULTATS.LIRE', { cookie: `rjs_session=${oldTokenSec}` })).status, 200, 'direct Financing accepts rotated secondary CHUB token');
});
