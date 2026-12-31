// Moteur PostgreSQL (« sgbd ») : ses garanties sur une vraie base de test (SOCLE_PG_URL_ESSAIS ou SOCLE_PG_URL,
// jamais celle du site). Les tables restent dans un schéma éphémère propre à cette suite.
//   SOCLE_PG_URL_ESSAIS=postgres://rjs@localhost:5544/socle_test node --test api/test/sgbd.test.mjs
import test, { after } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { APPLICATIONS, sqlDesApplications } from './helpers/applications.mjs';
import { checkJournalOrder } from './helpers/journal-order.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { camille, key, operation, rejects } from './helpers.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { nettoyerCache, preparer } from '../../m_moteur/base-de-donnees/m_prepare.mjs';
import { apresLecture, enArrierePlan } from '../../m_moteur/api/m_storage/m_screens.mjs';

// Un test ne doit jamais vider le schéma public, même si la variable pointe sur la mauvaise base.
// Les connexions créées par le moteur et celles des vérifications ont le même search_path isolé.
const schema = 'essai_sgbd_' + randomUUID().replaceAll('-', '');
const target = new URL(adresseDesEssais());
target.searchParams.set('options', '-c search_path=' + schema);
const url = target.href;

async function resetSchema(create) {
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    assert.equal((await client.query('SHOW search_path')).rows[0].search_path, schema);
    await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    if (create) await client.query(`CREATE SCHEMA "${schema}"`);
  } finally {
    await client.end();
  }
}
const freshBase = async () => { await resetSchema(true); await installer(url); };
after(() => resetSchema(false));
const open = (opts = {}) => createSocle({ pgUrl: url, modules: SOCLE_MODULES, ...opts });
const count = (state, c) => Object.keys(state[c]).length;
/** Comme le serveur : chaque appel travaille dans la partition de son user (moteur asynchrone). */
const inUser = (socle, ctx, fn) => socle.store.within(ctx.userId, fn);
const op = (socle, ctx, input) => inUser(socle, ctx, () => operation(socle, ctx, input));

test('sgbd · inscription, écritures et lectures par partition, relecture après redémarrage', async () => {
  await freshBase();
  const socle = await open();
  await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
  const { ctx: a } = await camille(socle);
  const { ctx: b } = await camille(socle, { label: 'Bruno' });
  await Promise.all([
    ...Array.from({ length: 5 }, (_, i) => op(socle, a, { direction: 'charge', amount: 10 + i, date: '2026-11-01' })),
    ...Array.from({ length: 3 }, (_, i) => op(socle, b, { direction: 'charge', amount: 20 + i, date: '2026-11-01' })),
  ]);
  const seen = await socle.store.within(a.userId, () => ({ ops: count(socle.stateOf(a), 'operations'), register: socle.modules['mon-projet-de-vie'].reads.register(a, { period: '2026-11' }).lines.length }));
  assert.deepEqual(seen, { ops: 5, register: 5 });
  assert.deepEqual((await socle.modules.users.listUsers()).map((u) => u.label), ['Camille', 'Bruno']);
  await socle.close();
  const again = await open();
  assert.equal(await again.store.within(b.userId, () => count(again.stateOf(b), 'operations')), 3);
  // Idempotence : la même clé de demande rend le même résultat, sans seconde écriture.
  const requestKey = key('op');
  const input = { requestKey, direction: 'charge', label: 'Unique', amount: 5, date: '2026-11-02', status: 'realized', costCenterRef: 'std:divers' };
  const first = await inUser(again, a, () => again.modules.budget.createOperation(a, input));
  const replay = await inUser(again, a, () => again.modules.budget.createOperation(a, input));
  assert.equal(replay.replayed, true);
  assert.equal(replay.operation?.id ?? replay.operationId, first.operation?.id ?? first.operationId);
  await rejects(inUser(again, b, () => again.modules.budget.createOperation(b, { ...input, label: 'Autre' })), 'IDEMPOTENCY_CONFLICT');
  await again.close();
});

test('sgbd · deux serveurs sur la même base : écritures concurrentes sur la même partition, toutes gardées', async () => {
  await freshBase();
  const one = await open();
  await one.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
  const { ctx } = await camille(one);
  const two = await open();
  await Promise.all([
    ...Array.from({ length: 10 }, (_, i) => op(one, ctx, { direction: 'charge', amount: 1 + i, date: '2026-11-01' })),
    ...Array.from({ length: 10 }, (_, i) => op(two, ctx, { direction: 'charge', amount: 100 + i, date: '2026-11-01' })),
  ]);
  assert.ok(one.store.stats.retries + two.store.stats.retries > 0, 'des écritures concurrentes ont été relues et rejouées');
  const total = await one.store.within(ctx.userId, () => count(one.stateOf(ctx), 'operations'));
  assert.equal(total, 20);
  await one.close();
  await two.close();
});

test('sgbd · comptes : e-mail unique sur tout le site, connexion', async () => {
  await freshBase();
  const socle = await open();
  const reg = await socle.modules.users.register({ requestKey: key('i'), email: 'a@example.org', password: 'mot de passe solide', label: 'A', userType: 'individuel', openingStock: 0 });
  assert.equal((await socle.modules.users.authenticate('A@example.org', 'mot de passe solide')).userId, reg.userId);
  await rejects(socle.modules.users.register({ requestKey: key('i'), email: 'a@example.org', password: 'mot de passe solide', label: 'B', userType: 'individuel', openingStock: 0 }), 'UNIQUENESS_VIOLATION');
  await socle.close();
});

test('sgbd · lecture d’une partition en un seul instantané : une écriture intercalée n’est ni vue à moitié ni écrasée', async () => {
  await freshBase();
  const one = await open();
  await one.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
  const { ctx } = await camille(one);
  const two = await open();
  await op(two, ctx, { direction: 'charge', amount: 1, date: '2026-11-01' });
  // Pendant que « one » relit la partition (révision déjà lue, objets pas encore), « two » écrit.
  let intercalated = 0;
  let seen = null;
  const engine = one.store.engine;
  const read = engine.readPartition.bind(engine);
  engine.readPartition = async (key) => {
    const part = await read(key);
    if (key === ctx.userId && intercalated === 1 && !seen) seen = part;
    return part;
  };
  engine.afterRevisionRead = async (key) => {
    if (key !== ctx.userId || intercalated) return;
    intercalated = 1;
    await op(two, ctx, { direction: 'charge', amount: 2, date: '2026-11-01' });
  };
  await op(one, ctx, { direction: 'charge', amount: 3, date: '2026-11-01' });
  engine.afterRevisionRead = null;
  assert.equal(intercalated, 1, 'une écriture a bien été intercalée pendant la lecture');
  assert.ok(seen, 'la lecture intercalée a été observée');
  // L'instantané est cohérent : sa révision est celle de ses objets (l'écriture intercalée n'y est pas).
  assert.equal(Object.keys(seen.collections.operations).length, 1);
  const total = await two.store.within(ctx.userId, () => count(two.stateOf(ctx), 'operations'));
  assert.equal(total, 3, 'aucune écriture n’a été écrasée');
  await one.close();
  await two.close();
});

test('sgbd · une relecture lente ne remplace pas en mémoire une écriture faite depuis par la même instance', async () => {
  await freshBase();
  const one = await open();
  await one.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
  const { ctx } = await camille(one);
  const two = await open();
  await op(two, ctx, { direction: 'charge', amount: 1, date: '2026-11-01' });
  // 1. « one » commence une relecture : son instantané (une opération) est pris, puis elle attend.
  let release;
  const gate = new Promise((r) => { release = r; });
  let paused = false;
  const engine = one.store.engine;
  engine.afterRevisionRead = async (key) => {
    if (key !== ctx.userId || paused) return;
    paused = true;
    await gate;
  };
  const slowRead = one.store.within(ctx.userId, () => null);
  while (!paused) await new Promise((r) => setImmediate(r));
  // 2. « two » écrit une deuxième opération.
  await op(two, ctx, { direction: 'charge', amount: 2, date: '2026-11-01' });
  // 3. « one » écrit une troisième : pendant son enregistrement, la relecture lente se termine.
  const commit = engine.commit.bind(engine);
  engine.commit = async (...args) => {
    const done = await commit(...args);
    engine.commit = commit;
    release();
    await slowRead;
    return done;
  };
  await op(one, ctx, { direction: 'charge', amount: 3, date: '2026-11-01' });
  engine.afterRevisionRead = null;
  // L'instantané lent (une opération) n'a pas remplacé l'état plus récent : rien ne manque en mémoire.
  assert.equal(await one.store.within(ctx.userId, () => count(one.stateOf(ctx), 'operations')), 3, 'aucune opération ne manque en mémoire');
  assert.equal(await two.store.within(ctx.userId, () => count(two.stateOf(ctx), 'operations')), 3);
  await one.close();
  await two.close();
});

test('sgbd · un service appelé hors requête entre de lui-même dans la partition de son user (scripts, mesure de charge)', async () => {
  await freshBase();
  const socle = await open();
  await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
  const { ctx } = await camille(socle);
  // Sans `within` : avant, PARTITION_NOT_LOADED (vue complète inexistante avec un moteur asynchrone).
  const created = await operation(socle, ctx, { direction: 'charge', amount: 12, date: '2026-11-01' });
  assert.ok(created);
  // Une lecture synchrone, elle, se fait dans la partition (comme le serveur le fait pour chaque requête).
  const register = await socle.store.within(ctx.userId, () => socle.modules['mon-projet-de-vie'].reads.register(ctx, { period: '2026-11' }));
  assert.equal(register.lines.length, 1);
  assert.equal((await socle.modules.users.listUsers()).length, 1);
  await socle.close();
});

test('sgbd · limitation des essais de connexion commune à tous les serveurs (table PARAM_limites)', async () => {
  await freshBase();
  const { createThrottle } = await import('../../m_moteur/api/m_services/m_auth.mjs');
  const one = await open();
  const two = await open();
  const a = createThrottle({ max: 3, windowMs: 60000, store: one.store.engine.throttleStore() });
  const b = createThrottle({ max: 3, windowMs: 60000, store: two.store.engine.throttleStore() });
  await a.failed(['login:x@example.org', 'ip:1']);
  await b.failed(['login:x@example.org', 'ip:2']);
  await a.failed(['login:x@example.org', 'ip:1']);
  await assert.rejects(b.check(['login:x@example.org']), { code: 'AUTH_THROTTLED' });
  await b.succeeded(['login:x@example.org']);
  await a.check(['login:x@example.org']);
  await one.close();
  await two.close();
});

test('sgbd · l’ordre des clés JSONB ne fait pas évoluer le catalogue au redémarrage', async () => {
  await freshBase();
  const first = await open();
  const [before] = await first.store.engine.allRevisions();
  await first.close();
  const second = await open();
  try {
    const [after] = await second.store.engine.allRevisions();
    assert.deepEqual(after, before);
  } finally {
    await second.close();
  }
});

test('sgbd · une révision de patrimoine périmée annule le cap complet, y compris après redémarrage', async () => {
  await freshBase();
  const one = await open();
  const two = await open();
  const { ctx, bundle } = await camille(one);
  const read = (s) => inUser(s, ctx, () => s.modules['mon-projet-de-vie'].setupProfile(ctx).principal);
  let current;
  try {
    const before = await read(one);
    await two.modules.patrimoine.updatePatrimoine(ctx, bundle.patrimoineId, {
      expectedRevision: before.patrimoine.revision, objective: 56000,
    });
    const input = { expectedRevision: before.revision, horizonYears: 11, savingsTarget: 230,
      wealthTarget: { expectedRevision: before.patrimoine.revision, objective: 70000 } };
    await rejects(one.modules['mon-projet-de-vie'].updateVision(ctx, input), 'STALE_VERSION');
    const after = await read(one);
    assert.equal(after.patrimoine.objectiveCents, 5600000);
    assert.equal(after.revision, before.revision);
    assert.deepEqual(after.vision, before.vision);
    input.wealthTarget.expectedRevision = after.patrimoine.revision;
    await one.modules['mon-projet-de-vie'].updateVision(ctx, input);
    current = await read(two);
    assert.equal(current.patrimoine.objectiveCents, 7000000);
    assert.equal(current.vision.horizonYears, 11);
    assert.equal(current.vision.savingsTargetCents, 23000);
  } finally {
    await one.close();
    await two.close();
  }
  const reopened = await open();
  try { assert.deepEqual(await read(reopened), current); }
  finally { await reopened.close(); }
});

test('sgbd · à date égale le journal suit la séquence SQL, même après réouverture', async (t) => {
  await freshBase();
  const socle = await open();
  await checkJournalOrder(t, socle, async () => {
    await socle.close();
    return open();
  });
});

test('sgbd · LISTEN/NOTIFY relaie les annonces SSE entre deux instances HTTP sur la même base', async () => {
  await freshBase();
  const { createServer } = await import('node:http');
  const { createHttpHandler } = await import('../../m_moteur/api/m_services/m_http.mjs');
  const one = await open();
  const two = await open();
  const h1 = createHttpHandler(one, { authMode: 'local' });
  const h2 = createHttpHandler(two, { authMode: 'local' });
  const s1 = createServer(h1);
  const s2 = createServer(h2);
  await Promise.all([
    new Promise((r) => s1.listen(0, '127.0.0.1', r)),
    new Promise((r) => s2.listen(0, '127.0.0.1', r)),
    h1.ready,
    h2.ready,
  ]);
  const base1 = `http://127.0.0.1:${s1.address().port}`;
  const base2 = `http://127.0.0.1:${s2.address().port}`;
  const ac = new AbortController();
  try {
    const stream = await fetch(`${base2}/api/chub/flux`, { signal: ac.signal });
    assert.equal(stream.status, 200);
    const reader = stream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const nextEvent = async () => {
      const deadline = Date.now() + 4000;
      while (Date.now() < deadline) {
        const sep = buffer.indexOf('\n\n');
        if (sep !== -1) {
          const block = buffer.slice(0, sep);
          buffer = buffer.slice(sep + 2);
          return block;
        }
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
      }
      throw new Error(`Événement SSE non reçu dans les temps (reçu : ${buffer})`);
    };
    const ready = await nextEvent();
    assert.match(ready, /^event: ready/m);

    const post = await fetch(`${base1}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-client-id': 'cli_instance_1' },
      body: JSON.stringify({
        demande: 'CHUB.PROFILS.CREER',
        entree: { label: 'Relayé', userType: 'individuel', openingStock: 0 },
        contexte: { requestKey: 'sse-pg-1' },
      }),
    });
    assert.equal(post.status, 201);
    const created = (await post.json()).donnees;

    const changeBlock = await nextEvent();
    assert.match(changeBlock, /^event: change/m);
    const dataLine = changeBlock.split('\n').find((l) => l.startsWith('data: '));
    const payload = JSON.parse(dataLine.slice(6));
    assert.equal(payload.module, 'users');
    assert.equal(payload.userId, created.userId);
    assert.equal(payload.clientId, 'cli_instance_1');
  } finally {
    ac.abort();
    await h1.close();
    await h2.close();
    s1.close();
    s2.close();
    await one.close();
    await two.close();
  }
});

test('sgbd · schéma installé, table PARAM_colonnes, zéro DDL, champ non installé refusé, exclusion des catalogues (DEC-05)', async () => {
  await freshBase();
  const one = await open();
  const two = await open();
  const pg = (await import('pg')).default;
  const check = new pg.Client({ connectionString: url });
  await check.connect();
  try {
    // 1. Les index déclarés de SY_credentials existent déjà dès l'ouverture (avant tout findBy)
    const { rows: idxs } = await check.query(`SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND tablename = 'SY_credentials'`);
    const idxNames = new Set(idxs.map((r) => r.indexname));
    assert.ok(idxNames.has('SY_credentials_login'), 'index unique login créé à l’ouverture');
    assert.ok(idxNames.has('SY_credentials_user'), 'recherche par user servie par l’index (user_id, ord) de la table');

    // 2. PARAM_colonnes contient les colonnes déclarées (pas seulement les commentaires)
    const { rows: meta } = await check.query(`SELECT field_key, column_type FROM \"M_columns\" WHERE table_name = 'SY_credentials'`);
    assert.ok(meta.some((r) => r.field_key === 'login' && r.column_type === 'text'));

    // 3. findBy n'exécute AUCUNE instruction DDL (CREATE INDEX) et readPartition(user) n'interroge ni pg_attribute ni les tables catalogue AA_MP_ref*
    const { ctx } = await camille(one);
    await one.store.engine.readPartition(ctx.userId); // chauffe le cache mémoire
    // Les procédures qui ont recalculé enregistrent leur résultat en arrière-plan : on attend la fin avant d'espionner.
    await Promise.allSettled([...enArrierePlan]);
    const seenSql = [];
    const origConnect = one.store.engine.pool.connect.bind(one.store.engine.pool);
    one.store.engine.pool.connect = async (...args) => {
      const client = await origConnect(...args);
      const origQuery = client.query.bind(client);
      client.query = (sql, ...rest) => {
        const texte = typeof sql === 'string' ? sql : sql?.text; // requête simple ou préparée
        if (texte) seenSql.push(texte);
        return origQuery(sql, ...rest);
      };
      return client;
    };
    await one.store.engine.findBy('credentials', 'login', 'inexistant@example.org');
    await one.store.engine.readPartition(ctx.userId);
    one.store.engine.pool.connect = origConnect;

    assert.ok(!seenSql.some((s) => /CREATE\s+(?:UNIQUE\s+)?INDEX/i.test(s)), 'aucun CREATE INDEX dans findBy()');
    assert.ok(!seenSql.some((s) => /\bpg_attribute\b/i.test(s)), 'aucune introspection pg_attribute lors d’une lecture sur cache chaud');
    const unionQuery = seenSql.find((s) => s.includes('UNION ALL'));
    assert.ok(unionQuery, 'la lecture de partition user utilise UNION ALL');
    assert.ok(!/AA_MP_ref/i.test(unionQuery), 'les tables catalogue système sont exclues de readPartition(userId)');

    // 4. Le site ne crée jamais de colonne : un champ que l'installateur n'a pas prévu est refusé, rien n'est écrit.
    const revision = (await two.store.engine.revisions([ctx.userId])).get(ctx.userId).revision;
    const entry = { id: 'dyn_1', userId: ctx.userId, revision: 1, champInattenduDec05: 'ok' };
    await assert.rejects(two.store.engine.commit([{
      key: ctx.userId, expected: revision, revision: revision + 1, updatedAt: '2026-11-03T12:00:00Z',
      upserts: [['operations', 'dyn_1', entry, true]],
    }]), (err) => err.code === 'BASE_NON_INSTALLEE' && /champInattenduDec05/.test(err.message));
    assert.equal(await one.store.engine.findObject('operations', 'dyn_1'), null);
    assert.equal((await one.store.engine.revisions([ctx.userId])).get(ctx.userId).revision, revision);
    const { rows: colonnes } = await check.query(`SELECT 1 FROM \"M_columns\" WHERE field_key = 'champInattenduDec05'`);
    assert.deepEqual(colonnes, []);
    // Une collection sans table installée non plus.
    await assert.rejects(one.store.engine.findAll('inconnues'), (err) => err.code === 'BASE_NON_INSTALLEE');
  } finally {
    await check.end();
    await one.close();
    await two.close();
  }
});

test('sgbd · vues métier scalaires, concordance avec le moteur, périmètre et changement de révision', async () => {
  await freshBase();
  const socle = await open();
  const { screenData } = await import('../../m_moteur/api/m_readings/m_screen_data.mjs');
  const { engine } = socle.store;
  try {
    await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
    const { ctx } = await camille(socle);
    const { ctx: other } = await camille(socle, { label: 'Bruno' });
    await op(socle, other, { direction: 'charge', amount: 77, date: '2026-11-01' });
    await op(socle, ctx, { direction: 'charge', amount: 12.34, date: '2026-11-01' });
    await inUser(socle, ctx, () => socle.modules.budget.createRecurrence(ctx, {
      requestKey: key(), direction: 'income', label: 'Annuel', amount: 1200.06,
      cadence: 'yearly', firstDate: '2026-11-02', costCenterRef: 'std:salaires',
    }));
    const read = () => {
      const { 'mon-projet-de-vie': bpm, core, patrimoine } = socle.modules;
      return [bpm.reads.budgetType(ctx), bpm.reads.register(ctx, {}), bpm.reads.impact(ctx),
        bpm.life.lifeManagement(ctx), core.listProjects(ctx), patrimoine.read(ctx), bpm.bilans.detail(ctx, 'current')];
    };
    const before = await inUser(socle, ctx, read);
    const inspect = screens => socle.store.within(ctx.userId, () => screenData(socle.stateOf(ctx)), { screens });
    const first = await inspect('/api/mon-projet-de-vie/register');
    assert.equal(first.operations.size, 1);
    // Les lots relus par la base juste après la dernière écriture sont déjà là, pas seulement ceux de la page.
    assert.equal([...first.monthly.values()][0].monthlyAverageCents, 10001);
    assert.equal([...first.operations.values()][0].displayAmountCents, 1234);
    const all = await inspect(true);
    assert.equal(all.operations, first.operations);
    assert.equal([...all.monthly.values()][0].monthlyAverageCents, 10001);
    assert.deepEqual(await inUser(socle, ctx, read), before);
    assert.equal(await engine.readScreens(ctx.userId, -1, '2026-11-03'), null);
    const { rows } = await engine.pool.query(`SELECT table_name,column_name FROM information_schema.columns
      WHERE table_schema=current_schema() AND table_name LIKE 'VIEW\\_%' AND data_type IN ('ARRAY','json','jsonb')`);
    assert.deepEqual(rows, []);
    await op(socle, ctx, { direction: 'income', amount: 50, date: '2026-11-02' });
    const next = await inspect('/api/mon-projet-de-vie/register');
    assert.notEqual(next, first);
    assert.equal(next.operations.size, 2);
    const commands = socle.modules['mon-projet-de-vie'].projects;
    const project = await inUser(socle, ctx, () => commands.createProject(ctx, { requestKey: key(), title: 'Cuisine', description: 'Test SQL', amount: 1200 }));
    const task = await inUser(socle, ctx, () => commands.createTask(ctx, { requestKey: key(), title: 'Pose', projectId: project.coreProjectId, plannedHours: 6.25 }));
    await op(socle, ctx, { budgetId: project.budgetId, taskId: task.task.id, direction: 'charge', label: 'Pose', amount: 450, date: '2026-11-03', fund: true });
    const compare = () => [read(), socle.modules['mon-projet-de-vie'].projects.overview(ctx), socle.modules['mon-projet-de-vie'].reads.projectFlows(ctx, { source: 'all' })];
    const reference = await inUser(socle, ctx, compare);
    const rows2 = await inspect(true);
    assert.equal(rows2.projects.get(project.coreProjectId).plannedHundredths, 625);
    assert.equal([...rows2.postings.values()].find((r) => r.budgetId === project.budgetId).projectMoveCents, 45000);
    assert.deepEqual(await inUser(socle, ctx, compare), reference);
  } finally { await socle.close(); }
});

test('sgbd · aucune conversion silencieuse d’un entier hors plage ou fractionnaire', async () => {
  const { typedRows } = await import('../../m_moteur/api/m_storage/m_screens.mjs');
  const convert = amountCents => typedRows({ fields: [{ name: 'amountCents', dataTypeID: 1700 }], rows: [{ id: 'm', amountCents }] }).get('m').amountCents;
  assert.equal(convert('-1234.00'), -1234);
  assert.equal(convert(null), null);
  assert.throws(() => convert('9007199254740993'), RangeError);
  assert.throws(() => convert('1.00000000000000000001'), RangeError);
});

test('sgbd · lectures nommées : chaque lot est calculé par la base, règles et filtres en base', { timeout: 600000 }, async () => {
  await freshBase();
  const socle = await open();
  const { screenData } = await import('../../m_moteur/api/m_readings/m_screen_data.mjs');
  const { runBpmFunctionalScenarios } = await import('../scripts/bpm-functional-scenarios.mjs');
  try {
    // Le catalogue et les lots SQL se correspondent un pour un.
    assert.deepEqual([...socle.lectures.keys()].sort(), [...socle.store.engine.screenNames].sort());
    await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
    const report = await runBpmFunctionalScenarios(socle, { until: '2026-11-06', prefix: 'CONCORDANCE' });
    assert.ok(report.profiles.length > 0);
    // Un objectif d'excédent, pour que la lecture progressionExcedent ait des lignes à comparer.
    const premier = (await socle.modules.users.listUsers()).at(-1);
    const avecObjectif = { userId: premier.id };
    const composition = await socle.store.within(premier.id, () => Object.values(socle.stateOf(avecObjectif).bpmCompositions).find((c) => c.userId === premier.id));
    await socle.modules['mon-projet-de-vie'].updateVision(avecObjectif, { expectedRevision: composition.revision, surplus: { target: 1200, periods: 12, startKey: '2026-08' } });
    // Une enveloppe FN_ avec une demande ouverte et un dépassement accordé, pour comparer fnEnveloppes, fnVentilations et fnAbandon.
    const envTest = await socle.modules.financement.createEnvelope(avecObjectif, {
      requestKey: `sgbd-fn-env-${premier.id}`,
      targetType: 'equipment',
      amount: 500,
      allocationDate: '2026-10-01',
    });
    await socle.modules.financement.createRequest(avecObjectif, envTest.envelope.id, {
      requestKey: `sgbd-fn-req-${premier.id}`,
      requesterType: 'component',
      requesterId: 'cmp_sgbd_1',
      amount: 150,
    });
    await socle.modules.financement.createOverrun(avecObjectif, envTest.envelope.id, {
      requestKey: `sgbd-fn-ovr-${premier.id}`,
      reason: 'ventilation',
      amount: 100,
      approve: true,
    });
    // Un actif patrimonial, pour comparer les lots `assets` et `wealthDetail`.
    await socle.modules.administration.setAppParameter(null, 'patrimoine', 'mon-projet-de-vie', 'patrimoine.actifsActifs', { value: true, expectedRevision: 1, note: 'Tests' });
    await socle.modules['mon-projet-de-vie'].createAsset(avecObjectif, {
      requestKey: `sgbd-pt-asset-${premier.id}`,
      label: 'Actif de contrôle',
      assetType: 'immobilier',
      acquisitionDate: '2026-10-01',
      acquisitionValue: 1000,
      patrimoineContribution: 1000,
      budgetContribution: 0,
    });
    const { enArrierePlan: enCours } = await import('../../m_moteur/api/m_storage/m_screens.mjs');
    await Promise.allSettled([...enCours]);
    let compared = 0;
    const sizes = {};
    for (const user of await socle.modules.users.listUsers()) {
      const ctx = { userId: user.id };
      await socle.store.within(user.id, () => {
        const state = socle.stateOf(ctx);
        const prepared = screenData(state);
        for (const nom of socle.lectures.keys()) {
          const enBase = prepared?.[nom];
          assert.ok(enBase, `lot ${nom} non préparé par la base`);
          // Une seule source : la lecture rend les lignes du lot, sans calcul JavaScript.
          const lu = socle.lecture(state, nom);
          assert.equal(lu.toutes(), enBase, `${nom} (${user.label})`);
          compared += enBase.size;
          sizes[nom] = (sizes[nom] ?? 0) + enBase.size;
        }
      }, { screens: true });
    }
    assert.ok(compared > 100, `trop peu de lignes comparées : ${compared}`);
    // Le scénario est celui de BPM : les lots des autres applications et du budget partagé sont comparés par leurs propres tests (famille-japon.test.mjs).
    const autres = SOCLE_MODULES.filter((m) => m.id !== 'mon-projet-de-vie' && APPLICATIONS.includes(m.id)).flatMap((m) => (m.lectures ?? []).map((l) => l.nom));
    for (const nom of [...socle.lectures.keys()].filter((n) => !n.startsWith('partage') && !autres.includes(n))) assert.ok(sizes[nom] > 0, `aucune ligne comparée pour ${nom}`);

    // Règles en base : une fonction par règle, recopiée dans les vues ; liens indexés par utilisateur.
    const { pool } = socle.store.engine;
    const fonctions = (await pool.query(`SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname=current_schema() AND proname LIKE 'FUNC\\_%' AND provolatile='i'`)).rows.map((r) => r.proname).sort();
    // Les filtres standard sont écrits une seule fois, dans base-de-donnees/objets/00-filtres.sql.
    const { objetsSql } = await import('../../m_moteur/base-de-donnees/m_installer.mjs');
    const filtres = objetsSql(['00-filtres']).filter((o) => o.sorte === 'fonction' && !o.nom.startsWith('outils.')).map((o) => o.nom);
    assert.ok(filtres.length >= 13, `filtres standard introuvables : ${filtres.length}`);
    // Le budget partagé et les applications déclarent les leurs par le même mécanisme, en tête de leur fichier.
    const { readFile } = await import('node:fs/promises');
    const partage = await readFile(new URL('../../base-de-donnees/objets/19-budget-partage.sql', import.meta.url), 'utf8');
    const filtresApplications = [...`${partage}\n${sqlDesApplications()}`.matchAll(/^CALL "M_PROC_sync_state_filter"\('(FUNC_\w+)'/gm)].map((m) => m[1]);
    assert.deepEqual(fonctions, [...filtres, ...filtresApplications, 'FUNC_CL_cle_rang', 'FUNC_MB_partage_sens', 'FUNC_MP_cout_projet', 'FUNC_CL_cycle_actif', 'FUNC_MQ_date_imputation', 'FUNC_MQ_ecart',
      'FUNC_CL_id_cycle', 'FUNC_CL_periode_cle', 'FUNC_CL_periode_debut', 'FUNC_CL_periode_fin', 'FUNC_CL_periode_rang',
      'FUNC_MB_fenetre_debut', 'FUNC_MB_fenetre_fin', 'FUNC_MQ_montant_affiche', 'FUNC_MB_moyenne_mensuelle', 'FUNC_MB_nature_charge', 'FUNC_MB_occurrences', 'FUNC_MB_poste_standard', 'FUNC_MB_ref_poste',
      'FUNC_FN_source_financement', 'FUNC_MP_source_financement', 'FUNC_MB_statut_echeance', 'FUNC_MQ_tresorerie'].sort());

    // Occurrences des récurrences : la fonction SQL rend les mêmes dates que occurrenceDates, fins de mois,
    // 29 février, fin de récurrence et fenêtres avant la première date compris.
    const { occurrenceDates } = await import('../src/modules/budget/recurrence.mjs');
    const premieres = ['2024-01-31', '2024-02-29', '2026-01-30', '2026-03-15', '2025-12-31', '2026-11-02'];
    const fenetres = [['2024-01-01', '2024-12-31'], ['2026-02-01', '2026-02-28'], ['2025-06-15', '2027-06-14'], ['2023-01-01', '2023-12-31'],
      ['2026-11-01', '2026-11-30'], ['2028-02-01', '2028-03-31']];
    let dates = 0;
    for (const cadence of ['weekly', 'monthly', 'quarterly', 'yearly', 'autre']) {
      for (const firstDate of premieres) {
        for (const endDate of [null, '2026-06-30', '2028-02-29']) {
          for (const [from, to] of fenetres) {
            const attendu = occurrenceDates({ cadence, firstDate, endDate }, from, to);
            const { rows } = await pool.query(`SELECT to_char(d,'YYYY-MM-DD') AS d FROM "FUNC_MB_occurrences"($1::date,$2::text,$3::date,$4::date,$5::date) d`,
              [firstDate, cadence, endDate, from, to]);
            assert.deepEqual(rows.map((r) => r.d), attendu, `${cadence} ${firstDate} → ${endDate} sur ${from}..${to}`);
            dates += attendu.length;
          }
        }
      }
    }
    assert.ok(dates > 1000, `trop peu d'occurrences comparées : ${dates}`);

    // Échéances par date prévue : "FUNC_MB_echeances" rend les lignes de budgetLines (mouvements et occurrences attendues).
    const { budgetLines } = await import('../src/modules/budget/lines.mjs');
    let echeances = 0;
    for (const user of await socle.modules.users.listUsers()) {
      await socle.store.within(user.id, async () => {
        const state = socle.stateOf({ userId: user.id });
        const budgets = Object.values(state.budgets).filter((b) => b.userId === user.id).map((b) => b.id);
        for (const [from, to] of [['2026-10-01', '2026-11-30'], ['2026-11-06', '2027-11-05'], ['2025-01-01', '2026-10-31']]) {
          const js = budgetLines(state, budgets, { from, to }).map((l) => ({
            id: l.id, kind: l.kind, operationId: l.operationId, recurrenceId: l.recurrenceId, occurrenceDate: l.occurrenceDate ?? null,
            budgetId: l.budgetId, direction: l.direction, label: l.label, plannedDate: l.plannedDate, plannedCents: l.plannedCents ?? null,
            realizedDate: l.realizedDate ?? null, realizedCents: l.realizedCents ?? null, accountingDate: l.accountingDate ?? null,
            settled: l.settled, costCenterId: l.costCenterId ?? null, standardCostCenter: l.standardCostCenter ?? null,
            categoryId: l.categoryId, taskId: l.taskId, depassee: !l.settled && l.plannedDate < '2026-11-06',
          }));
          const { rows } = await pool.query(`SELECT id,kind,"operationId","recurrenceId","occurrenceDate","budgetId",direction,label,
            "plannedDate","plannedCents","realizedDate","realizedCents","accountingDate",settled,"costCenterId","standardCostCenter",
            "categoryId","taskId",depassee FROM "FUNC_MB_echeances"($1::text,$2::date,$3::date,$4::date)`, [user.id, from, to, '2026-11-06']);
          const sql = rows.map((r) => ({ ...r, plannedCents: r.plannedCents === null ? null : Number(r.plannedCents),
            realizedCents: r.realizedCents === null ? null : Number(r.realizedCents) }));
          const parId = (lignes) => new Map(lignes.map((l) => [l.id, l]));
          assert.deepEqual(parId(sql), parId(js), `échéances ${from}..${to} (${user.label})`);
          echeances += js.length;
        }
      }, { screens: true });
    }
    assert.ok(echeances > 50, `trop peu d'échéances comparées : ${echeances}`);

    // Fenêtre des échéances préparées : mêmes bornes en SQL et en JS (29 février compris).
    const { fenetreEcheances } = await import('../src/modules/budget/lectures.mjs');
    for (const jour of ['2026-11-06', '2028-02-29', '2027-01-01']) {
      const { rows: [f] } = await pool.query(`SELECT to_char("FUNC_MB_fenetre_debut"($1::date),'YYYY-MM-DD') AS debut,
        to_char("FUNC_MB_fenetre_fin"($1::date),'YYYY-MM-DD') AS fin`, [jour]);
      assert.deepEqual(f, fenetreEcheances(jour), jour);
    }

    // Périodes des cycles : rang, bornes, clé et identifiant calculés par la base comme par modules/cycle/periods.mjs,
    // pour chaque jour d'ancrage (1 à 28), fins de mois, 29 février et changements d'année compris.
    const { periodContaining, cycleIdOf } = await import('../src/modules/cycle/periods.mjs');
    const jours = ['2024-02-28', '2024-02-29', '2024-03-01', '2025-12-31', '2026-01-01', '2026-01-27', '2026-11-28', '2026-12-17', '2028-02-29', '1999-12-31'];
    const premiers = ['2024-01-15', '2026-11-28', '1999-06-01'];
    let periodes = 0;
    for (let ancrage = 1; ancrage <= 28; ancrage++) {
      const { rows } = await pool.query(`SELECT j, p, to_char("FUNC_CL_periode_debut"(r,$2::integer),'YYYY-MM-DD') AS debut,
          to_char("FUNC_CL_periode_fin"(r,$2::integer),'YYYY-MM-DD') AS fin, "FUNC_CL_periode_cle"(r) AS cle,
          array(SELECT "FUNC_CL_id_cycle"(r, "FUNC_CL_periode_rang"(x::date,$2::integer)) FROM unnest($3::text[]) x) AS ids
        FROM unnest($1::text[]) WITH ORDINALITY AS t(j, p), LATERAL (SELECT "FUNC_CL_periode_rang"(j::date,$2::integer) AS r) rr ORDER BY p`,
      [jours, ancrage, premiers]);
      for (const row of rows) {
        const attendu = periodContaining(row.j, ancrage);
        assert.deepEqual({ debut: row.debut, fin: row.fin, cle: row.cle }, { debut: attendu.start, fin: attendu.end, cle: attendu.key }, `${row.j} ancrage ${ancrage}`);
        assert.deepEqual(row.ids, premiers.map((d) => cycleIdOf(attendu, periodContaining(d, ancrage).index)), `identifiants ${row.j} ancrage ${ancrage}`);
        periodes += 1;
      }
    }
    assert.equal(periodes, 28 * jours.length);

    // Procédures de calcul (08-procedures.sql) : entrées, empreinte, résultat enregistré réutilisé tant que les entrées
    // et les paramètres ne changent pas, recalcul sinon ; enregistrement en arrière-plan après une lecture d'écran.
    {
      const appel = async (profil, jour, mode) => {
        const c = await pool.connect();
        try {
          await c.query('BEGIN');
          const { rows: [s] } = await c.query('CALL "PROC_CL_periodes"($1::text,$2::date,$3::text,NULL,NULL,NULL)', [profil, jour, mode]);
          const lignes = (await c.query(`FETCH ALL FROM "${s.resultat}"`)).rows;
          await c.query('COMMIT');
          return { issue: s.issue, empreinte: s.empreinte, lignes: lignes.map((l) => JSON.stringify(l)).sort() };
        } catch (error) {
          await c.query('ROLLBACK');
          throw error;
        } finally { c.release(); }
      };
      const { rows: profils } = await pool.query(`SELECT DISTINCT user_id FROM "M_cycle_links" WHERE state='active' ORDER BY 1 LIMIT 2`);
      assert.ok(profils.length > 0);
      for (const { user_id: profil } of profils) {
        await pool.query('DELETE FROM \"M_fingerprints\" WHERE user_id=$1', [profil]);
        const calcule = await appel(profil, '2026-11-06', 'total');
        assert.equal(calcule.issue, 'recalcule');
        assert.ok(calcule.lignes.length > 0);
        const enregistre = await appel(profil, '2026-11-06', 'enregistrer');
        assert.equal(enregistre.issue, 'enregistre');
        assert.deepEqual(enregistre.lignes, calcule.lignes, 'le résultat enregistré est celui du calcul');
        const reutilise = await appel(profil, '2026-11-06', 'total');
        assert.equal(reutilise.issue, 'reutilise');
        assert.equal(reutilise.empreinte, calcule.empreinte);
        assert.deepEqual(reutilise.lignes, calcule.lignes, 'la table de résultats rend les mêmes lignes');
        assert.equal((await appel(profil, '2026-11-06', 'enregistrer')).issue, 'deja_enregistre');
        // Un autre jour (paramètre) ou une entrée changée : nouvelle empreinte, recalcul.
        assert.equal((await appel(profil, '2026-12-17', 'total')).issue, 'recalcule');
        const entrees = await appel(profil, '2026-11-06', 'entrees');
        assert.equal(entrees.issue, 'entrees');
        assert.equal(entrees.empreinte, calcule.empreinte);
        assert.ok(entrees.lignes.length >= 2, 'les dépendances versionnées sont restituées');
        const { rows: [emp] } = await pool.query('SELECT "empreinteEntrees" FROM "M_fingerprints" WHERE procedure = $1 AND user_id = $2', ['PROC_CL_periodes', profil]);
        assert.equal(emp.empreinteEntrees, entrees.empreinte, 'l’empreinte des entrées est enregistrée');
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query(`UPDATE "M_cycles" SET "idCycle"='XXX99_00001' WHERE user_id=$1 AND "periodKey"=(SELECT min("periodKey") FROM "M_cycles" WHERE user_id=$1)`, [profil]);
          const { rows: [s] } = await client.query('CALL "PROC_CL_periodes"($1::text,$2::date,$3::text,NULL,NULL,NULL)', [profil, '2026-11-06', 'total']);
          assert.equal(s.issue, 'recalcule', 'une entrée changée invalide le résultat enregistré');
          await client.query('ROLLBACK');
        } finally { client.release(); }
      }
      await assert.rejects(appel(profils[0].user_id, '2026-11-06', 'nimporte'), /Mode de lancement inconnu/);

      // Lecture d'écran : la première recalcule et enregistre en arrière-plan, la suivante réutilise.
      const { enArrierePlan } = await import('../../m_moteur/api/m_storage/m_screens.mjs');
      const profil = profils[0].user_id;
      // Écritures d'arrière-plan des lectures précédentes terminées avant de repartir d'un journal vide.
      await Promise.allSettled([...enArrierePlan]);
      await pool.query('DELETE FROM \"M_fingerprints\" WHERE user_id=$1', [profil]);
      await pool.query('DELETE FROM \"M_runs\"');
      const { rows: [{ revision }] } = await pool.query('SELECT revision FROM \"M_partitions\" WHERE user_id=$1', [profil]);
      const engine = socle.store.engine;
      const premier = await engine.readScreens(profil, Number(revision), '2026-11-06', ['periodes']);
      await Promise.allSettled([...enArrierePlan]);
      const second = await engine.readScreens(profil, Number(revision), '2026-11-06', ['periodes']);
      await Promise.allSettled([...enArrierePlan]);
      assert.deepEqual([...second.periodes], [...premier.periodes]);
      const { rows: journal } = await pool.query('SELECT procedure, mode, issue, "dureeMs" IS NOT NULL AS avec_duree FROM \"M_runs\" ORDER BY id');
      assert.deepEqual(journal, [
        { procedure: 'PROC_CL_periodes', mode: 'total', issue: 'recalcule', avec_duree: true },
        { procedure: 'PROC_CL_periodes', mode: 'enregistrer', issue: 'enregistre', avec_duree: true },
        { procedure: 'PROC_CL_periodes', mode: 'total', issue: 'reutilise', avec_duree: true },
      ]);
      assert.equal(typeof engine.poolStats().enArrierePlan, 'number');
      const { rows: lot } = await pool.query('CALL "PROC_CL_lot"($1::text,$2::date,$3::text)', [profil, '2026-11-06', 'total']);
      assert.ok(Array.isArray(lot));

      // Évolution 1 : mémoïsation des empreintes O(1) — active en READ ONLY, inactive en écriture libre, et
      // isolée par jeton de lot entre deux appels séparés par un UPDATE dans une même transaction.
      const cMemo = await pool.connect();
      try {
        await cMemo.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
        const rFin = (await cMemo.query('CALL "PROC_FN_enveloppes"($1::text, $2::date, $3::text, NULL, NULL, NULL)', [profil, '2026-11-06', 'total'])).rows[0];
        await cMemo.query(`CLOSE "${rFin.resultat}"`);
        const guc = (await cMemo.query(`SELECT current_setting('m_inputs.PROC_FN_enveloppes', true) AS v`)).rows[0].v;
        assert.match(guc ?? '', /\|ro\|[0-9a-f]{32}$/, `GUC mémoïsé attendu en READ ONLY : ${guc}`);
        const rAbandon = (await cMemo.query('CALL "PROC_FN_abandon"($1::text, $2::date, $3::text, NULL, NULL, NULL)', [profil, '2026-11-06', 'total'])).rows[0];
        await cMemo.query(`CLOSE "${rAbandon.resultat}"`);
        assert.equal(rAbandon.empreinte, rFin.empreinte, 'mêmes tables versionnées FN_ (enveloppes/abandon) : empreinte identique');
        const rTaches = (await cMemo.query('CALL "PROC_FN_ventilations"($1::text, $2::date, $3::text, NULL, NULL, NULL)', [profil, '2026-11-06', 'total'])).rows[0];
        await cMemo.query(`CLOSE "${rTaches.resultat}"`);
        const gucVent = (await cMemo.query(`SELECT current_setting('m_inputs.PROC_FN_ventilations', true) AS v`)).rows[0].v;
        assert.match(gucVent ?? '', /\|ro\|[0-9a-f]{32}$/, `GUC mémoïsé attendu sur PROC_FN_ventilations : ${gucVent}`);
        assert.equal(rTaches.empreinte, rFin.empreinte, 'enveloppes et ventilations lisent les mêmes tables, comportements compris : empreinte identique');
        const rSources = (await cMemo.query('CALL "PROC_FN_sources"($1::text, $2::date, $3::text, NULL, NULL, NULL)', [profil, '2026-11-06', 'total'])).rows[0];
        await cMemo.query(`CLOSE "${rSources.resultat}"`);
        assert.notEqual(rSources.empreinte, rFin.empreinte, 'PROC_FN_sources versionne aussi M_envelope_sources : empreinte distincte');
        await cMemo.query('COMMIT');

        await cMemo.query('BEGIN');
        assert.equal((await cMemo.query('SELECT "M_FUNC_memoization_token"() AS j')).rows[0].j, null);
        const sAvant = (await cMemo.query('CALL "PROC_MB_sommes_periodes"($1::text, $2::date, $3::text, NULL, NULL, NULL)', [profil, '2026-11-06', 'total'])).rows[0];
        await cMemo.query(`CLOSE "${sAvant.resultat}"`);
        assert.equal((await cMemo.query(`SELECT coalesce(current_setting('m_inputs.PROC_MB_sommes_periodes', true), '') AS v`)).rows[0].v, '');
        // Lot 1 (jeton lot:1), puis UPDATE intercalé, puis Lot 2 (jeton lot:2) : l'empreinte doit changer.
        await cMemo.query('CALL "PROC_MB_lot"($1::text, $2::date, $3::text)', [profil, '2026-11-06', 'total']);
        const guc1 = (await cMemo.query(`SELECT current_setting('m_inputs.PROC_MB_sommes_periodes', true) AS v`)).rows[0].v;
        assert.match(guc1 ?? '', /\|lot:1\|/);
        await cMemo.query(`UPDATE "MQ_operations" SET "amountCents" = "amountCents" + 1 WHERE id = (SELECT id FROM "MQ_operations" WHERE user_id = $1 LIMIT 1)`, [profil]);
        const sApresLibre = (await cMemo.query('CALL "PROC_MB_sommes_periodes"($1::text, $2::date, $3::text, NULL, NULL, NULL)', [profil, '2026-11-06', 'total'])).rows[0];
        await cMemo.query(`CLOSE "${sApresLibre.resultat}"`);
        assert.notEqual(sApresLibre.empreinte, sAvant.empreinte, 'en écriture libre, un UPDATE change tout de suite l’empreinte');
        await cMemo.query('CALL "PROC_MB_lot"($1::text, $2::date, $3::text)', [profil, '2026-11-06', 'total']);
        const guc2 = (await cMemo.query(`SELECT current_setting('m_inputs.PROC_MB_sommes_periodes', true) AS v`)).rows[0].v;
        assert.match(guc2 ?? '', /\|lot:2\|/);
        assert.notEqual(guc2.slice(-32), guc1.slice(-32), 'le second lot dans la même transaction repart avec un jeton neuf');
        await cMemo.query('ROLLBACK');
      } finally { cMemo.release(); }

      // Évolution 2 : relectures ciblées sur brouillon (1 lot lu au lieu des 39).
      if (socle.store.stats.relecturesBrouillon > 0) {
        assert.ok(
          socle.store.stats.lotsRelusBrouillon <= socle.store.stats.relecturesBrouillon * 2,
          `relectures brouillon ciblées attendues (${socle.store.stats.lotsRelusBrouillon} lots pour ${socle.store.stats.relecturesBrouillon} relectures)`,
        );
      }

      // Évolution 4 : préparation de nuit (base:preparer) — chauffe les 29 procédures actives (24 CL/MB/MP + 5 FN) pour une
      // date donnée afin que la première lecture d'écran du matin réutilise 29/29 lectures actives sans recalculer.
      await Promise.allSettled([...enArrierePlan]);
      await pool.query('DELETE FROM \"M_fingerprints\"');
      await pool.query('DELETE FROM \"M_runs\"');
      const prep = await preparer(url, { jour: '2026-12-20' });
      assert.ok(prep.profils >= 2);
      assert.equal(prep.empreintes, prep.profils * 29);
      const { rows: [{ revision: revPrep }] } = await pool.query('SELECT revision FROM \"M_partitions\" WHERE user_id=$1', [profil]);
      await engine.readScreens(profil, Number(revPrep), '2026-12-20', null);
      await Promise.allSettled([...enArrierePlan]);
      const { rows: matinal } = await pool.query('SELECT procedure, mode, issue FROM \"M_runs\" ORDER BY id');
      assert.equal(matinal.length, 29);
      assert.ok(matinal.every((r) => r.mode === 'total' && r.issue === 'reutilise'), 'après preparer(), 29/29 lectures actives réutilisées sans recalcul');

      // Évolution 7 : nettoyage périodique du cache (journal + lignes orphelines d'un profil supprimé).
      await pool.query(`INSERT INTO \"M_fingerprints\" (procedure, user_id, parametres, "empreinteEntrees", "empreinteResultat", lignes)
        VALUES ('PROC_CL_periodes', 'user_fantome', 'jour=2026-12-20', 'a', 'a', 0)`);
      await pool.query(`INSERT INTO "CL_res_periodes" (user_id, id, "cycleLinkId", "periodKey", "periodStart", "periodEnd", rank, opened, "current")
        VALUES ('user_fantome', 'fantome@2026-12', 'fantome', '2026-12', '2026-12-01', '2026-12-31', 0, true, true)`);
      const net = await nettoyerCache(url, { retentionJours: 0 });
      assert.ok(net.lancementsSupprimes >= 29, `journal purgé : ${net.lancementsSupprimes}`);
      assert.ok(net.orphelinsSupprimes >= 2, `orphelins purgés : ${net.orphelinsSupprimes}`);
      const { rows: [restEmp] } = await pool.query('SELECT count(*)::int AS n FROM \"M_fingerprints\"');
      assert.equal(restEmp.n, prep.profils * 29, 'les profils actifs gardent leurs empreintes');

      // Évolution 6 : préfixes resserrés — les écrans sans procédure ne déclenchent plus les 13 lots BPM.
      assert.deepEqual(socle.store.lotsDe('/api/mon-projet-de-vie/cost-centers'), []);
      assert.ok(socle.store.lotsDe('/api/mon-projet-de-vie/setup').length <= 3, `setup lots : ${socle.store.lotsDe('/api/mon-projet-de-vie/setup')}`);
      assert.ok(!socle.store.lotsDe('/api/mon-projet-de-vie/register').includes('fnAbandon'));
      assert.ok(socle.store.lotsDe('/api/mon-projet-de-vie/projects').includes('fnAbandon'));
    }

    // Les écrans lisent les échéances préparées par la base : budgetLines rend les mêmes lignes, dans le même ordre,
    // que le calcul en JavaScript, dans la fenêtre comme hors fenêtre (où il calcule lui-même).
    let lignesEcrans = 0;
    for (const user of await socle.modules.users.listUsers()) {
      await socle.store.within(user.id, () => {
        const state = socle.stateOf({ userId: user.id });
        const budgets = Object.values(state.budgets).filter((b) => b.userId === user.id).map((b) => b.id);
        for (const [from, to] of [['2026-10-01', '2026-11-30'], ['2024-11-06', '2027-11-05'], ['2020-01-01', '2030-12-31']]) {
          const parBase = socle.modules.budget.budgetLines(state, budgets, { from, to, by: 'planned' });
          assert.deepEqual(parBase, budgetLines(state, budgets, { from, to, by: 'planned' }), `budgetLines ${from}..${to} (${user.label})`);
          lignesEcrans += parBase.length;
        }
      }, { screens: true });
    }
    assert.ok(lignesEcrans > 100, `trop peu de lignes d'écran comparées : ${lignesEcrans}`);
    const index = (await pool.query(`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname=current_schema()
      AND tablename='MQ_operations' AND indexname='MQ_operations_budgetId'`)).rows[0];
    assert.match(index?.indexdef ?? '', /\(user_id, "budgetId"\)/);

    // Des parcours complets ne laissent aucun lien cassé ; un lien cassé à la main est relevé.
    assert.deepEqual((await pool.query('SELECT user_id, collection, champ, id, cible FROM "M_VIEW_orphans"')).rows, []);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`UPDATE "MQ_operations" SET "budgetId"='bud_disparu' WHERE id=(SELECT id FROM "MQ_operations" LIMIT 1)`);
      const { rows } = await client.query('SELECT collection, champ, cible FROM "M_VIEW_orphans"');
      assert.deepEqual(rows, [{ collection: 'operations', champ: 'budgetId', cible: 'bud_disparu' }]);
    } finally { await client.query('ROLLBACK'); client.release(); }

    // Garanties : toutes posées et validées sur des données produites par l'application ; une valeur hors règle est refusée.
    const garanties = (await pool.query('SELECT "table", garantie, validee, regle FROM "M_VIEW_guarantees"')).rows;
    assert.ok(garanties.length > 15, `trop peu de garanties : ${garanties.length}`);
    assert.deepEqual(garanties.filter((g) => !g.validee), []);
    for (const [sql, garantie] of [
      [`UPDATE "MQ_operations" SET direction='autre' WHERE id=(SELECT id FROM "MQ_operations" LIMIT 1)`, 'g_MQ_operations_direction_liste'],
      [`UPDATE "MQ_operations" SET "amountCents"=-1 WHERE id=(SELECT id FROM "MQ_operations" LIMIT 1)`, 'g_MQ_operations_amountCents_positif'],
    ]) await assert.rejects(pool.query(sql), (err) => err.code === '23514' && err.constraint === garantie, garantie);
    // Types métier : jours en date, horodatages en timestamptz, centimes et révisions en bigint.
    const types = Object.fromEntries((await pool.query(`SELECT column_name, data_type FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = 'MQ_operations'
        AND column_name IN ('date', 'realizedDate', 'closedOn', 'createdAt', 'closedAt', 'amountCents', 'revision')`)).rows
      .map((r) => [r.column_name, r.data_type]));
    assert.deepEqual(types, {
      date: 'date', realizedDate: 'date', closedOn: 'date', createdAt: 'timestamp with time zone',
      closedAt: 'timestamp with time zone', amountCents: 'bigint', revision: 'bigint',
    });
    for (const jour of ['2026-02-30', '17/12/2026']) {
      await assert.rejects(pool.query(`UPDATE "MQ_operations" SET date=$1 WHERE id=(SELECT id FROM "MQ_operations" LIMIT 1)`, [jour]),
        (err) => ['22007', '22008'].includes(err.code), jour);
    }
  } finally { await socle.close(); }
});

test('sgbd · suppression atomique des objets et métadonnées dans la seule partition écrite', async () => {
  await freshBase();
  const socle = await open();
  try {
    const moteur = socle.store.engine;
    const a = (await camille(socle, { cycleStartDate: '2026-11-01' })).ctx;
    const b = (await camille(socle, { cycleStartDate: '2026-11-01', label: 'Second profil' })).ctx;
    for (const ctx of [a, b]) await operation(socle, ctx, { direction: 'charge', amount: 15, date: '2026-11-02' });
    const objets = await moteur.findAll('operations');
    const premier = objets.find(o => o.userId === a.userId);
    const second = objets.find(o => o.userId === b.userId);
    assert.ok(premier.provenance && second.provenance);
    const revision = async () => (await moteur.revisions([a.userId])).get(a.userId).revision;
    const avant = await revision();
    const supprimer = deletes => moteur.commit([{
      key: a.userId, expected: avant, revision: avant + 1, updatedAt: '2026-11-06T00:00:00Z', deletes,
    }]);
    await assert.rejects(supprimer([['operations', premier.id], ['operations', second.id]]), { code: 'PERSISTENCE_CONFLICT' });
    await assert.rejects(supprimer([['collectionInconnue', premier.id]]), { code: 'BASE_NON_INSTALLEE' });
    assert.equal(await revision(), avant);
    for (const objet of [premier, second]) assert.deepEqual(await moteur.findObject('operations', objet.id), objet);
    await supprimer([['operations', premier.id]]);
    assert.equal(await moteur.findObject('operations', premier.id), null);
    assert.deepEqual(await moteur.findObject('operations', second.id), second);
    const { rows } = await moteur.pool.query('SELECT object_id FROM \"M_object_meta\" WHERE table_name=$1 AND object_id=ANY($2::text[])',
      ['MQ_operations', [premier.id, second.id]]);
    assert.deepEqual(rows, [{ object_id: second.id }]);
  } finally { await socle.close(); }
});

test('suivi des lectures : des lectures simples seules n’écrivent rien et ne laissent aucun travail en attente', async () => {
  const ecritures = [];
  const pool = { query: async (sql) => { ecritures.push(sql); return { rows: [] }; } };
  assert.doesNotThrow(() => apresLecture(pool, 'usr_x', '2026-12-23', [{ procedure: 'PROC_PT_objectifs', issue: 'direct', dureeMs: 1, lignes: 0 }]));
  assert.doesNotThrow(() => apresLecture(pool, 'usr_x', '2026-12-23', []));
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(ecritures, []);
});

test('sgbd · rejeu d’idempotence inter-réplicas : le second réplica rafraîchit sa vue locale et ne renvoie jamais goal: null', async () => {
  await freshBase();
  const one = await open();
  const two = await open();
  try {
    const { ctx } = await camille(one);
    // Préchauffe le cache local du réplica `two` à la révision N (avant la création sur `one`).
    await two.store.within(ctx.userId, () => two.modules.patrimoine.goals(ctx));
    const requestKey = key('goal-xrep');
    const input = { requestKey, label: 'Objectif cross-replica', type: 'achat', date: '2031-06-01', targetToday: 5000 };
    // Reproduit exactement la course inter-réplicas : `two` entre dans `within(..., { skipRefresh: true })` (fresh: true sur N),
    // `one` committe N+1 entre-temps, puis `two` rejoue via `this.store.receipt(key)`.
    const { first, replay } = await two.store.within(ctx.userId, async () => {
      const first = await inUser(one, ctx, () => one.modules.patrimoine.createGoal(ctx, input));
      const replay = await two.modules.patrimoine.createGoal(ctx, input);
      return { first, replay };
    }, { skipRefresh: true });
    assert.equal(first.replayed, false);
    assert.ok(first.goal?.id);
    assert.equal(replay.replayed, true);
    assert.ok(replay.goal, 'le rejeu inter-réplicas ne doit jamais renvoyer goal: null');
    assert.equal(replay.goal.id, first.goal.id);
    assert.equal(replay.goal.label, 'Objectif cross-replica');
  } finally {
    await one.close();
    await two.close();
  }
});
