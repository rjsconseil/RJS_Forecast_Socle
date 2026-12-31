// Several CHUBs on one platform: each with its own stack (applications, services, site engine, duplicated Financing engine),
// and a leg 2 that belongs to none of them. Real PostgreSQL, real HTTP servers, behind the real façade.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import test from 'node:test';
import pg from 'pg';
import { installerMoteurExploitation, schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { schemaMoteur2iamDe } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import { adresseDesEssais, ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { chubStores, installChub, reloadChubs } from '../../base-de-donnees/scripts/chubs.mjs';
import { demarrerDispatcheurBiChub } from '../../scripts/dispatcheur-bi-chub.mjs';
import { startChub } from '../../scripts/serveur-chub.mjs';
import { demarrerServeurFinancement } from '../../scripts/serveur-financement.mjs';
import { demarrerServeurJambe2 } from '../../scripts/serveur-jambe2.mjs';
import { cookiesForChub, doorResponse, resolveChub, setCookiesFromChub } from '../../shared/exploitation/chubs.mjs';
import { createIdentityDirectory, createIdentityResponder, httpIdentitySource } from '../../shared/exploitation/identity-directory.mjs';
import { topologiePublique, validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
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
  const financing = await demarrerServeurFinancement({ pgUrl: database.href, schema: draft.chubs[1].financing.schema, ...quiet });
  open.push(financing);
  const { topologie, erreurs } = topologyOf([{ ...declared, port: second.port, financing: { servicePort: financing.port } }], {
    jambe1: { actif: true, port: first.port }, jambe2: { actif: true, port: 3999 },
  });
  assert.deepEqual(erreurs, []);
  const exploitation = await demarrerServeurJambe2({
    pgUrl: database.href, schema: leg2.program, ...quiet,
    identitySources: topologie.chubs.map((chub) => httpIdentitySource({ chub, urls: [chub.url], secret: process.env.SOCLE_AUTH_SECRET })),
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
  assert.deepEqual([door.status, door.headers.get('location'), nora.jar.get('rjs_chub')], [302, '/famille', id]);
  assert.equal((await nora.ask('CHUB.BUDGET.CYCLE_COURANT.LIRE')).status === 200, false, 'the session of the first CHUB opens nothing here');
  const onSecond = await signUp(nora, email, 'Nora deux');
  assert.ok(onSecond.ok, await onSecond.clone().text());
  assert.equal(onSecond.headers.get('x-rjs-chub'), id);
  assert.equal(nora.jar.get('rjs_session'), firstToken, 'the first session is untouched');
  assert.ok(nora.jar.get(`rjs_session_${id}`));

  const labels = async (schema) => (await admin.query(`SELECT label FROM "${schema}"."SY_users" ORDER BY label`)).rows.map((r) => r.label);
  assert.deepEqual([await labels(base.schema), await labels(store.chub.schema)], [['Nora un'], ['Nora deux']]);
  // A token of the first CHUB, even placed under the name of the second, is refused.
  const forged = await fetch(`${facade.url}/api/chub/demande`, {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: `rjs_chub=${id}; rjs_session_${id}=${firstToken}` }, body: JSON.stringify({ demande: 'CHUB.CYCLE.ACTIF.LIRE' }),
  });
  assert.notEqual(forged.status, 200);

  // 4. One leg 2 for both, whichever CHUB opened the session ; same address, two distinct profiles.
  assert.equal((await leg2Call(nora)).status, 200, 'account of the second CHUB');
  await nora.call('/api/c/principal/enter');
  assert.equal(nora.jar.has('rjs_chub'), false);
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
