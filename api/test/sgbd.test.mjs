// Moteur PostgreSQL (« sgbd ») : mêmes garanties que SQLite sur une vraie base. Lancé seulement si SOCLE_PG_URL
// désigne une base de test. Les tables restent dans un schéma éphémère propre à cette suite.
//   SOCLE_PG_URL=postgres://rjs@localhost:5544/socle_test node --test api/test/sgbd.test.mjs
import test, { after } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { checkJournalOrder } from './helpers/journal-order.mjs';
import { createSocle } from '../src/socle/index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { camille, key, operation, rejects } from './helpers.mjs';

// Un test ne doit jamais vider le schéma public, même si la variable pointe sur la mauvaise base.
// Les connexions créées par le moteur et celles des vérifications ont le même search_path isolé.
const schema = 'forecast_test_' + randomUUID().replaceAll('-', '');
const skip = process.env.SOCLE_PG_URL ? false : 'SOCLE_PG_URL absente : base PostgreSQL de test non fournie';
let url;
if (!skip) {
  const target = new URL(process.env.SOCLE_PG_URL);
  target.searchParams.set('options', '-c search_path=' + schema);
  url = process.env.SOCLE_PG_URL = target.href;
}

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
const freshBase = () => resetSchema(true);
if (!skip) after(() => resetSchema(false));
const open = (opts = {}) => createSocle({ dataFile: '/tmp/socle-sgbd-test.json', modules: SOCLE_MODULES, dataEngine: 'sgbd', ...opts });
const count = (state, c) => Object.keys(state[c]).length;
/** Comme le serveur : chaque appel travaille dans la partition de son user (moteur asynchrone). */
const inUser = (socle, ctx, fn) => socle.store.within(ctx.userId, fn);
const op = (socle, ctx, input) => inUser(socle, ctx, () => operation(socle, ctx, input));

test('sgbd · inscription, écritures et lectures par partition, relecture après redémarrage', { skip }, async () => {
  await freshBase();
  const socle = await open();
  await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
  const { ctx: a } = await camille(socle);
  const { ctx: b } = await camille(socle, { label: 'Bruno' });
  await Promise.all([
    ...Array.from({ length: 5 }, (_, i) => op(socle, a, { direction: 'charge', amount: 10 + i, date: '2026-11-01' })),
    ...Array.from({ length: 3 }, (_, i) => op(socle, b, { direction: 'charge', amount: 20 + i, date: '2026-11-01' })),
  ]);
  const seen = await socle.store.within(a.userId, () => ({ ops: count(socle.stateOf(a), 'operations'), register: socle.modules.bpm.reads.register(a, { period: '2026-11' }).lines.length }));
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

test('sgbd · deux serveurs sur la même base : écritures concurrentes sur la même partition, toutes gardées', { skip }, async () => {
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

test('sgbd · comptes : e-mail unique sur tout le site, connexion', { skip }, async () => {
  await freshBase();
  const socle = await open();
  const reg = await socle.modules.users.register({ requestKey: key('i'), email: 'a@example.org', password: 'mot de passe solide', label: 'A', userType: 'individuel', openingStock: 0 });
  assert.equal((await socle.modules.users.authenticate('A@example.org', 'mot de passe solide')).userId, reg.userId);
  await rejects(socle.modules.users.register({ requestKey: key('i'), email: 'a@example.org', password: 'mot de passe solide', label: 'B', userType: 'individuel', openingStock: 0 }), 'UNIQUENESS_VIOLATION');
  await socle.close();
});

test('sgbd · lecture d’une partition en un seul instantané : une écriture intercalée n’est ni vue à moitié ni écrasée', { skip }, async () => {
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

test('sgbd · une relecture lente ne remplace pas en mémoire une écriture faite depuis par la même instance', { skip }, async () => {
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

test('sgbd · un service appelé hors requête entre de lui-même dans la partition de son user (scripts, mesure de charge)', { skip }, async () => {
  await freshBase();
  const socle = await open();
  await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
  const { ctx } = await camille(socle);
  // Sans `within` : avant, PARTITION_NOT_LOADED (vue complète inexistante avec un moteur asynchrone).
  const created = await operation(socle, ctx, { direction: 'charge', amount: 12, date: '2026-11-01' });
  assert.ok(created);
  // Une lecture synchrone, elle, se fait dans la partition (comme le serveur le fait pour chaque requête).
  const register = await socle.store.within(ctx.userId, () => socle.modules.bpm.reads.register(ctx, { period: '2026-11' }));
  assert.equal(register.lines.length, 1);
  assert.equal((await socle.modules.users.listUsers()).length, 1);
  await socle.close();
});

test('sgbd · limitation des essais de connexion commune à tous les serveurs (table PARAM_limites)', { skip }, async () => {
  await freshBase();
  const { createThrottle } = await import('../src/socle/auth.mjs');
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

test('sgbd · une collection qui change de section change de table à l’ouverture (SY_parameters → REG_parameters), valeurs gardées', { skip }, async () => {
  await freshBase();
  const first = await open();
  await first.modules.administration.setParameter('format.pourcentage.decimales', { value: 0, expectedRevision: 0, note: 'Essai' });
  await first.close();
  // Base d'avant : les paramètres dans le système.
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query(`ALTER TABLE "REG_parameters" RENAME TO "SY_parameters"; ALTER INDEX "REG_parameters_user" RENAME TO "SY_parameters_user";
    UPDATE "PARAM_tables" SET table_name = 'SY_parameters', section = 'SY' WHERE collection = 'parameters'`);
  // Deux serveurs ouvrent la base en même temps : un seul déplace, l'autre ne trouve plus rien à faire.
  const [one, two] = await Promise.all([open(), open()]);
  try {
    for (const s of [one, two]) {
      assert.equal(await s.store.within('', () => s.parameters.value(s.stateOf(null), 'format.pourcentage.decimales')), 0);
    }
    const { rows } = await client.query(`SELECT table_name, section FROM "PARAM_tables" WHERE collection = 'parameters'`);
    assert.deepEqual(rows.map((r) => ({ ...r })), [{ table_name: 'REG_parameters', section: 'REG' }]);
    const { rows: names } = await client.query(`SELECT to_regclass('"SY_parameters"')::text AS old, to_regclass('"REG_parameters"')::text AS new, to_regclass('"REG_parameters_user"')::text AS idx`);
    assert.deepEqual({ ...names[0] }, { old: null, new: '"REG_parameters"', idx: '"REG_parameters_user"' });
  } finally {
    await client.end();
    await one.close();
    await two.close();
  }
});

test('sgbd · migration des champs métier, compatibilité intermédiaire et écritures après retrait du JSON', { skip }, async () => {
  await freshBase();
  const pg = (await import('pg')).default;
  const { SgbdEngine } = await import('../src/socle/data/engines/sgbd.mjs');
  const { migratePayloadColumns } = await import('../src/socle/data/engines/pg-payload.mjs');
  const client = new pg.Client({ connectionString: url });
  const engine = new SgbdEngine();
  await client.connect();
  try {
    await client.query(`
      CREATE TABLE "PARAM_tables" (collection TEXT PRIMARY KEY, table_name TEXT NOT NULL UNIQUE, section TEXT NOT NULL, space TEXT, ord BIGSERIAL);
      CREATE TABLE "SY_payload_samples" (id TEXT PRIMARY KEY, user_id TEXT, revision BIGINT NOT NULL, data TEXT NOT NULL, ord BIGSERIAL);
      CREATE TABLE "PARAM_journal" (seq BIGSERIAL PRIMARY KEY, at TEXT, command TEXT, user_id TEXT, outcome TEXT, data TEXT NOT NULL);
      INSERT INTO "PARAM_tables" (collection, table_name, section) VALUES ('payloadSamples', 'SY_payload_samples', 'SY')`);
    const record = { id: 'source', revision: 2, amount: 1.5, optional: null, nested: { list: [1, null], note: null } };
    await client.query('INSERT INTO "SY_payload_samples" (id, revision, data) VALUES ($1, $2, $3)', ['source', 5, JSON.stringify(record)]);
    await client.query('BEGIN');
    await migratePayloadColumns(client);
    await client.query('COMMIT');
    const initial = await client.query('SELECT data, amount, data_revision, revision FROM "SY_payload_samples" WHERE id = $1', ['source']);
    assert.deepEqual(initial.rows[0], { data: JSON.stringify(record), amount: '1.5', data_revision: '2', revision: '5' });
    // Un ancien processus a encore pu écrire pendant la période intermédiaire.
    record.amount = 2.5;
    record.addedAfterBackfill = true;
    await client.query('UPDATE "SY_payload_samples" SET data = $1 WHERE id = $2', [JSON.stringify(record), 'source']);
    await engine.open();
    assert.deepEqual(await engine.findObject('payloadSamples', 'source'), record);
    // Le JSON historique est supprimé dès la bascule (plus d'archive data_obsolete).
    const archives = await client.query(`SELECT column_name FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name IN ('SY_payload_samples', 'PARAM_journal') AND column_name IN ('data', 'data_obsolete')`);
    assert.deepEqual(archives.rows, []);
    const updated = { id: 'source', revision: 3, amount: 'indéterminé', nested: { note: null } };
    const created = { id: 'new', revision: 1, amount: 9, optional: null, freshField: false };
    const entry = { at: '2026-01-01T08:30:00.000Z', command: 'sample', outcome: 'applied', userId: null };
    await engine.commit([{
      key: '', expected: null, revision: 6, updatedAt: entry.at,
      upserts: [['payloadSamples', 'source', updated, false], ['payloadSamples', 'new', created, true]],
      journal: [entry],
    }]);
    const snapshot = await engine.readPartition('');
    assert.deepEqual(snapshot.collections.payloadSamples, { source: updated, new: created });
    assert.deepEqual(snapshot.journal, [entry]);
    const written = await client.query('SELECT amount, "freshField" FROM "SY_payload_samples" WHERE id = $1', ['new']);
    assert.deepEqual(written.rows[0], { amount: 9, freshField: false });
  } finally {
    await engine.close();
    await client.end();
  }
});

test('sgbd · data_obsolete et champs retirés supprimés seulement quand les colonnes reprennent tout', { skip }, async () => {
  await freshBase();
  const pg = (await import('pg')).default;
  const { migratePayloadColumns, retirerChampsVides, retirerDataObsolete } = await import('../src/socle/data/engines/pg-payload.mjs');
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(`
      CREATE TABLE "PARAM_tables" (collection TEXT PRIMARY KEY, table_name TEXT NOT NULL UNIQUE, section TEXT NOT NULL, space TEXT, ord BIGSERIAL);
      CREATE TABLE "PARAM_journal" (seq BIGSERIAL PRIMARY KEY, at TEXT, command TEXT, user_id TEXT, outcome TEXT, data TEXT NOT NULL);
      CREATE TABLE "SY_ok" (id TEXT PRIMARY KEY, data TEXT NOT NULL, ord BIGSERIAL);
      CREATE TABLE "SY_perdu" (id TEXT PRIMARY KEY, data TEXT NOT NULL, ord BIGSERIAL);
      INSERT INTO "PARAM_tables" (collection, table_name, section) VALUES ('ok', 'SY_ok', 'SY'), ('perdu', 'SY_perdu', 'SY')`);
    await client.query('INSERT INTO "SY_ok" (id, data) VALUES ($1, $2), ($3, $4)', [
      'a', JSON.stringify({ id: 'a', revision: 1, label: 'A', ancien: null }), 'b', JSON.stringify({ id: 'b', revision: 1, label: 'B' })]);
    await client.query('INSERT INTO "SY_perdu" (id, data) VALUES ($1, $2)', ['x', JSON.stringify({ id: 'x', revision: 1, label: 'X', ancien: 'valeur' })]);
    // Ancienne bascule : data renommée en data_obsolete et gardée.
    await client.query('BEGIN');
    await migratePayloadColumns(client);
    for (const t of ['SY_ok', 'SY_perdu', 'PARAM_journal']) {
      await client.query(`ALTER TABLE "${t}" RENAME COLUMN data TO data_obsolete`);
      await client.query(`ALTER TABLE "${t}" ALTER COLUMN data_obsolete DROP NOT NULL`);
    }
    await client.query('COMMIT');
    // Ligne réécrite depuis : la colonne a une révision plus récente, l'archive est simplement ancienne.
    await client.query(`UPDATE "SY_ok" SET label = 'A bis', revision = 2 WHERE id = 'a'`);
    // Valeur perdue : l'archive dit autre chose que la colonne, à la même révision.
    await client.query(`UPDATE "SY_perdu" SET label = 'autre' WHERE id = 'x'`);
    await client.query('BEGIN');
    const results = await retirerDataObsolete(client);
    await client.query('COMMIT');
    const by = Object.fromEntries(results.map((r) => [r.table, r]));
    assert.equal(by.SY_ok.dropped, true);
    assert.equal(by.PARAM_journal.dropped, true);
    assert.deepEqual({ dropped: by.SY_perdu.dropped, differs: by.SY_perdu.differs }, { dropped: false, differs: 1 });
    const { rows } = await client.query(`SELECT table_name FROM information_schema.columns
      WHERE table_schema = current_schema() AND column_name = 'data_obsolete' ORDER BY 1`);
    assert.deepEqual(rows.map((r) => r.table_name), ['SY_perdu']);
    // Champ retiré du modèle : colonne vide supprimée (avec sa marque de null), colonne encore remplie gardée.
    await client.query('BEGIN');
    const champs = await retirerChampsVides(client, { SY_ok: ['ancien'], SY_perdu: ['ancien'] });
    await client.query('COMMIT');
    assert.deepEqual(champs.map(({ table, dropped, valeurs }) => ({ table, dropped, valeurs })),
      [{ table: 'SY_ok', dropped: true, valeurs: 0 }, { table: 'SY_perdu', dropped: false, valeurs: 1 }]);
    const reste = await client.query(`SELECT table_name FROM information_schema.columns
      WHERE table_schema = current_schema() AND column_name = 'ancien' ORDER BY 1`);
    assert.deepEqual(reste.rows.map((r) => r.table_name), ['SY_perdu']);
    const marques = await client.query(`SELECT count(*)::int n FROM "SY_ok" WHERE 'ancien' = ANY(_forecast_json_nulls)`);
    assert.equal(marques.rows[0].n, 0);
    assert.deepEqual((await retirerChampsVides(client, { SY_ok: ['ancien'] })), []);
  } finally {
    await client.end();
  }
});

test('sgbd · l’ordre des clés JSONB ne fait pas évoluer le catalogue au redémarrage', { skip }, async () => {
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

test('sgbd · une révision de patrimoine périmée annule le cap complet, y compris après redémarrage', { skip }, async () => {
  await freshBase();
  const one = await open();
  const two = await open();
  const { ctx, bundle } = await camille(one);
  const read = (s) => inUser(s, ctx, () => s.modules.bpm.setupProfile(ctx).principal);
  let current;
  try {
    const before = await read(one);
    await two.modules.patrimoine.updatePatrimoine(ctx, bundle.patrimoineId, {
      expectedRevision: before.patrimoine.revision, objective: 56000,
    });
    const input = { expectedRevision: before.revision, horizonYears: 11, savingsTarget: 230,
      wealthTarget: { expectedRevision: before.patrimoine.revision, objective: 70000 } };
    await rejects(one.modules.bpm.updateVision(ctx, input), 'STALE_VERSION');
    const after = await read(one);
    assert.equal(after.patrimoine.objectiveCents, 5600000);
    assert.equal(after.revision, before.revision);
    assert.deepEqual(after.vision, before.vision);
    input.wealthTarget.expectedRevision = after.patrimoine.revision;
    await one.modules.bpm.updateVision(ctx, input);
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

test('sgbd · à date égale le journal suit la séquence SQL, même après réouverture', { skip }, async (t) => {
  await freshBase();
  const socle = await open();
  await checkJournalOrder(t, socle, async () => {
    await socle.close();
    return open();
  });
});

test('sgbd · LISTEN/NOTIFY relaie les annonces SSE entre deux instances HTTP sur la même base', { skip }, async () => {
  await freshBase();
  const { createServer } = await import('node:http');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { createHttpHandler } = await import('../src/http.mjs');
  const tmpDir = mkdtempSync(join(tmpdir(), 'rjs-sgbd-sse-'));
  const dataFile = join(tmpDir, 'socle.sqlite');
  const one = await open();
  const two = await open();
  const h1 = createHttpHandler(one, { authMode: 'local', dataFile });
  const h2 = createHttpHandler(two, { authMode: 'local', dataFile });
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
    const stream = await fetch(`${base2}/api/changes`, { signal: ac.signal });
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

    const post = await fetch(`${base1}/api/users`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-client-id': 'cli_instance_1' },
      body: JSON.stringify({ requestKey: 'sse-pg-1', label: 'Relayé', userType: 'individuel', openingStock: 0 }),
    });
    assert.equal(post.status, 201);
    const created = await post.json();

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
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('sgbd · schéma déclaratif, table PARAM_colonnes, cache versionné, zéro DDL dans findBy et exclusion des catalogues (DEC-05)', { skip }, async () => {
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
    assert.ok(idxNames.has('SY_credentials_userId'), 'index userId créé à l’ouverture');

    // 2. PARAM_colonnes contient les colonnes déclarées (pas seulement les commentaires)
    const { rows: meta } = await check.query(`SELECT field_key, column_type FROM "PARAM_colonnes" WHERE table_name = 'SY_credentials'`);
    assert.ok(meta.some((r) => r.field_key === 'login' && r.column_type === 'text'));

    // 3. findBy n'exécute AUCUNE instruction DDL (CREATE INDEX) et readPartition(user) n'interroge ni pg_attribute ni les tables catalogue AA_MP_ref*
    const { ctx } = await camille(one);
    await one.store.engine.readPartition(ctx.userId); // chauffe le cache mémoire
    const seenSql = [];
    const origConnect = one.store.engine.pool.connect.bind(one.store.engine.pool);
    one.store.engine.pool.connect = async (...args) => {
      const client = await origConnect(...args);
      const origQuery = client.query.bind(client);
      client.query = (sql, ...rest) => {
        if (typeof sql === 'string') seenSql.push(sql);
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

    // 4. Invalidation inter-instances : si « two » ajoute un champ, « one » invalide son cache via @payloadSchemaVersion
    const entry = { id: 'dyn_1', userId: ctx.userId, revision: 1, champInattenduDec05: 'ok' };
    await two.store.engine.commit([{
      key: ctx.userId,
      expected: (await two.store.engine.revisions([ctx.userId])).get(ctx.userId).revision,
      revision: (await two.store.engine.revisions([ctx.userId])).get(ctx.userId).revision + 1,
      updatedAt: '2026-11-03T12:00:00Z',
      upserts: [['operations', 'dyn_1', entry, true]],
    }]);
    const reread = await one.store.engine.findObject('operations', 'dyn_1');
    assert.deepEqual(reread, entry, 'le cache schéma de l’instance 1 se resynchronise automatiquement');

    // 5. Régression démarrage sur table existante sans aucune ligne dans PARAM_colonnes :
    //    ne doit pas lever TypeError dans needsColumns() lors de la réconciliation au boot.
    const opsTable = one.store.engine.tables.get('operations');
    await check.query(`DELETE FROM "PARAM_colonnes" WHERE table_name = $1`, [opsTable]);
    const three = await open();
    try {
      const { rows: restored } = await check.query(`SELECT field_key FROM "PARAM_colonnes" WHERE table_name = $1`, [opsTable]);
      assert.ok(restored.length >= 1, 'les colonnes déclarées doivent être resynchronisées dans PARAM_colonnes');
    } finally {
      await three.close();
    }
  } finally {
    await check.end();
    await one.close();
    await two.close();
  }
});

test('sgbd · vues métier scalaires, concordance avec le moteur, périmètre et changement de révision', { skip }, async () => {
  await freshBase();
  const socle = await open();
  const { screenData } = await import('../src/socle/data/screen-data.mjs');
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
      const { bpm, core, patrimoine } = socle.modules;
      return [bpm.reads.budgetType(ctx), bpm.reads.register(ctx, {}), bpm.reads.impact(ctx),
        bpm.life.lifeManagement(ctx), core.listProjects(ctx), patrimoine.read(ctx), bpm.bilans.detail(ctx, 'current')];
    };
    const before = await inUser(socle, ctx, read);
    const inspect = screens => socle.store.within(ctx.userId, () => screenData(socle.stateOf(ctx)), { screens });
    const first = await inspect('/api/bpm/register');
    assert.equal(first.operations.size, 1);
    assert.equal(first.monthly, undefined);
    assert.equal([...first.operations.values()][0].displayAmountCents, 1234);
    const all = await inspect(true);
    assert.equal(all.operations, first.operations);
    assert.equal([...all.monthly.values()][0].monthlyAverageCents, 10001);
    assert.deepEqual(await inUser(socle, ctx, read), before);
    assert.equal(await engine.readScreens(ctx.userId, -1, '2026-11-03'), null);
    const { rows } = await engine.pool.query(`SELECT table_name,column_name FROM information_schema.columns
      WHERE table_schema=current_schema() AND table_name LIKE 'forecast_%' AND data_type IN ('ARRAY','json','jsonb')`);
    assert.deepEqual(rows, []);
    await op(socle, ctx, { direction: 'income', amount: 50, date: '2026-11-02' });
    const next = await inspect('/api/bpm/register');
    assert.notEqual(next, first);
    assert.equal(next.operations.size, 2);
    const commands = socle.modules.bpm.projects;
    const project = await inUser(socle, ctx, () => commands.createProject(ctx, { requestKey: key(), title: 'Cuisine', description: 'Test SQL', amount: 1200 }));
    const task = await inUser(socle, ctx, () => commands.createTask(ctx, { requestKey: key(), title: 'Pose', projectId: project.coreProjectId, plannedHours: 6.25 }));
    await op(socle, ctx, { budgetId: project.budgetId, taskId: task.task.id, direction: 'charge', label: 'Pose', amount: 450, date: '2026-11-03', fund: true });
    const compare = () => [read(), socle.modules.bpm.projects.overview(ctx), socle.modules.bpm.reads.projectFlows(ctx, { source: 'all' })];
    const reference = await inUser(socle, ctx, compare);
    const rows2 = await inspect(true);
    assert.equal(rows2.projects.get(project.coreProjectId).plannedHundredths, 625);
    assert.equal([...rows2.postings.values()].find((r) => r.budgetId === project.budgetId).projectMoveCents, 45000);
    assert.deepEqual(await inUser(socle, ctx, compare), reference);
  } finally { await socle.close(); }
});

test('sgbd · une garantie que des données anciennes ne respectent pas reste NOT VALID, sans bloquer l’ouverture', { skip }, async () => {
  await freshBase();
  let socle = await open();
  await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
  const { ctx } = await camille(socle);
  await op(socle, ctx, { direction: 'charge', amount: 12, date: '2026-11-01' });
  await socle.close();
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('ALTER TABLE "MQ_operations" DROP CONSTRAINT "g_MQ_operations_direction_liste"');
    await client.query(`UPDATE "MQ_operations" SET direction='ancienne'`);
    socle = await open();
    const { rows } = await client.query(`SELECT validee FROM forecast_garanties WHERE garantie='g_MQ_operations_direction_liste'`);
    assert.deepEqual(rows, [{ validee: false }]);
    // Les écritures suivantes sont contrôlées quand même, et l'erreur remonte comme une validation.
    await assert.rejects(client.query(`INSERT INTO "MQ_operations" (id, user_id, revision, direction) VALUES ('x', 'u', 1, 'autre')`), { code: '23514' });
    await socle.close();
    await client.query(`UPDATE "MQ_operations" SET direction='charge'`);
    socle = await open();
    const after = await client.query(`SELECT validee FROM forecast_garanties WHERE garantie='g_MQ_operations_direction_liste'`);
    assert.deepEqual(after.rows, [{ validee: true }]);
  } finally { await socle.close(); await client.end(); }
});

test('sgbd · aucune conversion silencieuse d’un entier hors plage ou fractionnaire', async () => {
  const { typedRows } = await import('../src/socle/data/engines/pg-screens.mjs');
  const convert = amountCents => typedRows({ fields: [{ name: 'amountCents', dataTypeID: 1700 }], rows: [{ id: 'm', amountCents }] }).get('m').amountCents;
  assert.equal(convert('-1234.00'), -1234);
  assert.equal(convert(null), null);
  assert.throws(() => convert('9007199254740993'), RangeError);
  assert.throws(() => convert('1.00000000000000000001'), RangeError);
});

test('sgbd · lectures nommées : chaque lot SQL rend exactement les lignes de son calcul de secours', { skip, timeout: 600000 }, async () => {
  await freshBase();
  const socle = await open();
  const { screenData } = await import('../src/socle/data/screen-data.mjs');
  const { runBpmFunctionalScenarios } = await import('../scripts/bpm-functional-scenarios.mjs');
  try {
    // Le catalogue et les lots SQL se correspondent un pour un.
    assert.deepEqual([...socle.lectures.keys()].sort(), [...socle.store.engine.screenNames].sort());
    await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
    const report = await runBpmFunctionalScenarios(socle, { until: '2026-11-06', prefix: 'CONCORDANCE' });
    assert.ok(report.profiles.length > 0);
    let compared = 0;
    const sizes = {};
    for (const user of await socle.modules.users.listUsers()) {
      const ctx = { userId: user.id };
      await socle.store.within(user.id, () => {
        const state = socle.stateOf(ctx);
        const prepared = screenData(state);
        for (const [nom, d] of socle.lectures) {
          const enBase = prepared?.[nom];
          assert.ok(enBase, `lot ${nom} non préparé par la base`);
          const secours = new Map();
          for (const cle of d.cles(state, prepared.day)) {
            const ligne = d.ligne(state, cle, prepared.day);
            if (ligne) secours.set(cle, ligne);
          }
          assert.deepEqual([...secours.keys()].sort(), [...enBase.keys()].sort(), `${nom} : mêmes clés (${user.label})`);
          for (const [cle, ligne] of enBase) assert.deepEqual(secours.get(cle), ligne, `${nom} · ${cle} (${user.label})`);
          compared += enBase.size;
          sizes[nom] = (sizes[nom] ?? 0) + enBase.size;
          assert.equal(socle.lecture(state, nom).enBase, true);
        }
      }, { screens: true });
    }
    assert.ok(compared > 100, `trop peu de lignes comparées : ${compared}`);
    for (const nom of socle.lectures.keys()) assert.ok(sizes[nom] > 0, `aucune ligne comparée pour ${nom}`);

    // Règles en base : une fonction par règle, recopiée dans les vues ; liens indexés par utilisateur.
    const { pool } = socle.store.engine;
    const fonctions = (await pool.query(`SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname=current_schema() AND proname LIKE 'forecast\\_%' AND provolatile='i'`)).rows.map((r) => r.proname).sort();
    const filtres = await import('../src/socle/data/filtres.mjs');
    assert.deepEqual(fonctions, [...Object.keys(filtres), 'forecast_cout_projet', 'forecast_cycle_actif', 'forecast_date_imputation', 'forecast_ecart',
      'forecast_id_cycle', 'forecast_periode_cle', 'forecast_periode_debut', 'forecast_periode_fin', 'forecast_periode_rang',
      'forecast_fenetre_debut', 'forecast_fenetre_fin', 'forecast_mois_ecoules', 'forecast_montant_affiche', 'forecast_moyenne_mensuelle', 'forecast_occurrences', 'forecast_ref_poste',
      'forecast_source_financement', 'forecast_tresorerie'].sort());

    // Filtres standard : chaque fonction SQL et son équivalent JS (même nom) répondent pareil, valeurs absentes comprises.
    const valeurs = {
      text: [null, 'cancelled', 'realized', 'planned', 'standard', 'life', 'done', 'todo', 'pending', 'approved', 'billed', 'income', 'charge'],
      date: [null, '2026-02-28', '2026-03-01', '2026-03-31'],
      bigint: [null, 0, 120000],
      boolean: [null, true, false],
    };
    const signatures = (await pool.query(`SELECT proname, pg_get_function_identity_arguments(p.oid) AS args,
      array(SELECT format_type(t, NULL) FROM unnest(p.proargtypes) t) AS types
      FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname=current_schema() AND proname=ANY($1)`,
    [Object.keys(filtres)])).rows;
    assert.equal(signatures.length, Object.keys(filtres).length);
    let cas = 0;
    for (const { proname, types } of signatures) {
      // Toutes les combinaisons pour les filtres courts ; un échantillon régulier pour le filtre à huit arguments.
      let combinaisons = [[]];
      for (const t of types) combinaisons = combinaisons.flatMap((c) => valeurs[t].map((v) => [...c, v]));
      const pas = Math.ceil(combinaisons.length / 3000);
      combinaisons = combinaisons.filter((_, i) => i % pas === 0);
      const appel = `SELECT ${proname}(${types.map((t, i) => `$${i + 1}::${t}`).join(',')}) AS r`;
      for (const args of combinaisons) {
        const { rows: [{ r }] } = await pool.query(appel, args.map((v) => (v === null ? null : String(v))));
        assert.equal(r, filtres[proname](...args), `${proname}(${args.join(', ')})`);
        cas += 1;
      }
    }
    assert.ok(cas > 1000, `trop peu de cas de filtres comparés : ${cas}`);

    // Occurrences des récurrences : la fonction SQL rend les mêmes dates que occurrenceDates, fins de mois,
    // 29 février, fin de récurrence et fenêtres avant la première date compris.
    const { occurrenceDates } = await import('../src/modules/budget/recurrence.mjs');
    const premieres = ['2024-01-31', '2024-02-29', '2026-01-30', '2026-03-15', '2025-12-31', '2026-11-02'];
    const fenetres = [['2024-01-01', '2024-12-31'], ['2026-02-01', '2026-02-28'], ['2025-06-15', '2027-06-14'], ['2023-01-01', '2023-12-31'],
      ['2026-11-01', '2026-11-30'], ['2028-02-01', '2028-03-31']];
    let dates = 0;
    for (const cadence of ['weekly', 'monthly', 'yearly', 'autre']) {
      for (const firstDate of premieres) {
        for (const endDate of [null, '2026-06-30', '2028-02-29']) {
          for (const [from, to] of fenetres) {
            const attendu = occurrenceDates({ cadence, firstDate, endDate }, from, to);
            const { rows } = await pool.query(`SELECT to_char(d,'YYYY-MM-DD') AS d FROM forecast_occurrences($1::date,$2::text,$3::date,$4::date,$5::date) d`,
              [firstDate, cadence, endDate, from, to]);
            assert.deepEqual(rows.map((r) => r.d), attendu, `${cadence} ${firstDate} → ${endDate} sur ${from}..${to}`);
            dates += attendu.length;
          }
        }
      }
    }
    assert.ok(dates > 1000, `trop peu d'occurrences comparées : ${dates}`);

    // Échéances par date prévue : forecast_echeances rend les lignes de budgetLines (mouvements et occurrences attendues).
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
            "categoryId","taskId",depassee FROM forecast_echeances($1::text,$2::date,$3::date,$4::date)`, [user.id, from, to, '2026-11-06']);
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
      const { rows: [f] } = await pool.query(`SELECT to_char(forecast_fenetre_debut($1::date),'YYYY-MM-DD') AS debut,
        to_char(forecast_fenetre_fin($1::date),'YYYY-MM-DD') AS fin`, [jour]);
      assert.deepEqual(f, fenetreEcheances(jour), jour);
    }

    // Périodes des cycles : rang, bornes, clé et identifiant calculés par la base comme par modules/cycle/periods.mjs,
    // pour chaque jour d'ancrage (1 à 28), fins de mois, 29 février et changements d'année compris.
    const { periodContaining, cycleIdOf } = await import('../src/modules/cycle/periods.mjs');
    const jours = ['2024-02-28', '2024-02-29', '2024-03-01', '2025-12-31', '2026-01-01', '2026-01-27', '2026-11-28', '2026-12-17', '2028-02-29', '1999-12-31'];
    const premiers = ['2024-01-15', '2026-11-28', '1999-06-01'];
    let periodes = 0;
    for (let ancrage = 1; ancrage <= 28; ancrage++) {
      const { rows } = await pool.query(`SELECT j, p, to_char(forecast_periode_debut(r,$2::integer),'YYYY-MM-DD') AS debut,
          to_char(forecast_periode_fin(r,$2::integer),'YYYY-MM-DD') AS fin, forecast_periode_cle(r) AS cle,
          array(SELECT forecast_id_cycle(r, forecast_periode_rang(x::date,$2::integer)) FROM unnest($3::text[]) x) AS ids
        FROM unnest($1::text[]) WITH ORDINALITY AS t(j, p), LATERAL (SELECT forecast_periode_rang(j::date,$2::integer) AS r) rr ORDER BY p`,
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
          const { rows: [s] } = await c.query('CALL "CL_periodes"($1::text,$2::date,$3::text,NULL,NULL,NULL)', [profil, jour, mode]);
          const lignes = (await c.query(`FETCH ALL FROM "${s.resultat}"`)).rows;
          await c.query('COMMIT');
          return { issue: s.issue, empreinte: s.empreinte, lignes: lignes.map((l) => JSON.stringify(l)).sort() };
        } catch (error) {
          await c.query('ROLLBACK');
          throw error;
        } finally { c.release(); }
      };
      const { rows: profils } = await pool.query(`SELECT DISTINCT user_id FROM "CL_cycle_links" WHERE state='active' ORDER BY 1 LIMIT 2`);
      assert.ok(profils.length > 0);
      for (const { user_id: profil } of profils) {
        await pool.query('DELETE FROM "PARAM_empreintes" WHERE user_id=$1', [profil]);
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
        const { rows: [n] } = await pool.query('SELECT count(*)::int AS n FROM "CL_ent_periodes" WHERE user_id=$1', [profil]);
        assert.equal(n.n, entrees.lignes.length, 'les entrées sont enregistrées');
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          await client.query(`UPDATE "CL_cycles" SET "idCycle"='XXX99_00001' WHERE user_id=$1 AND "periodKey"=(SELECT min("periodKey") FROM "CL_cycles" WHERE user_id=$1)`, [profil]);
          const { rows: [s] } = await client.query('CALL "CL_periodes"($1::text,$2::date,$3::text,NULL,NULL,NULL)', [profil, '2026-11-06', 'total']);
          assert.equal(s.issue, 'recalcule', 'une entrée changée invalide le résultat enregistré');
          await client.query('ROLLBACK');
        } finally { client.release(); }
      }
      await assert.rejects(appel(profils[0].user_id, '2026-11-06', 'nimporte'), /Mode de lancement inconnu/);

      // Lecture d'écran : la première recalcule et enregistre en arrière-plan, la suivante réutilise.
      const { enArrierePlan } = await import('../src/socle/data/engines/pg-screens.mjs');
      const profil = profils[0].user_id;
      await pool.query('DELETE FROM "PARAM_empreintes" WHERE user_id=$1', [profil]);
      await pool.query('DELETE FROM "PARAM_lancements"');
      const { rows: [{ revision }] } = await pool.query('SELECT revision FROM "PARAM_partitions" WHERE user_id=$1', [profil]);
      const engine = socle.store.engine;
      const premier = await engine.readScreens(profil, Number(revision), '2026-11-06', ['periodes']);
      await Promise.allSettled([...enArrierePlan]);
      const second = await engine.readScreens(profil, Number(revision), '2026-11-06', ['periodes']);
      await Promise.allSettled([...enArrierePlan]);
      assert.deepEqual([...second.periodes], [...premier.periodes]);
      const { rows: journal } = await pool.query('SELECT procedure, issue FROM "PARAM_lancements" ORDER BY id');
      assert.deepEqual(journal, [{ procedure: 'CL_periodes', issue: 'recalcule' }, { procedure: 'CL_periodes', issue: 'reutilise' }]);
      const { rows: lot } = await pool.query('CALL "CL_lot"($1::text,$2::date,$3::text)', [profil, '2026-11-06', 'total']);
      assert.ok(Array.isArray(lot));
    }

    // Les écrans lisent les échéances préparées par la base : budgetLines rend les mêmes lignes, dans le même ordre,
    // que le calcul en JavaScript, dans la fenêtre comme hors fenêtre (où il calcule lui-même).
    let lignesEcrans = 0;
    for (const user of await socle.modules.users.listUsers()) {
      await socle.store.within(user.id, () => {
        const state = socle.stateOf({ userId: user.id });
        assert.equal(socle.lecture(state, 'echeances').enBase, true);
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
    assert.deepEqual((await pool.query('SELECT user_id, collection, champ, id, cible FROM forecast_orphelins')).rows, []);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`UPDATE "MQ_operations" SET "budgetId"='bud_disparu' WHERE id=(SELECT id FROM "MQ_operations" LIMIT 1)`);
      const { rows } = await client.query('SELECT collection, champ, cible FROM forecast_orphelins');
      assert.deepEqual(rows, [{ collection: 'operations', champ: 'budgetId', cible: 'bud_disparu' }]);
    } finally { await client.query('ROLLBACK'); client.release(); }

    // Garanties : toutes posées et validées sur des données produites par l'application ; une valeur hors règle est refusée.
    const garanties = (await pool.query('SELECT "table", garantie, validee, regle FROM forecast_garanties')).rows;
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

test('sgbd · tables techniques : une base aux anciens noms SY_ retrouve ses tables en PARAM_, et les catalogues du SQL installé', { skip }, async () => {
  await freshBase();
  const socle = await open();
  await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests' });
  await camille(socle);
  await socle.close();
  const { RENOMMAGES } = await import('../src/socle/data/engines/tables-techniques.mjs');
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const compte = async (t) => (await client.query(`SELECT count(*)::int AS n FROM "${t}"`)).rows[0].n;
    const avant = { journal: await compte('PARAM_journal'), partitions: await compte('PARAM_partitions'), colonnes: await compte('PARAM_colonnes') };
    // État d'avant le 17/12/2026 : tables, index et séquences sous l'ancien nom, catalogue des colonnes compris.
    await client.query(`UPDATE "PARAM_colonnes" SET table_name = 'SY_journal' WHERE table_name = 'PARAM_journal'`);
    for (const [ancien, nouveau] of Object.entries(RENOMMAGES)) {
      const { rows: lies } = await client.query(`
        SELECT c.relname, c.relkind FROM pg_class c JOIN pg_index i ON i.indexrelid = c.oid WHERE i.indrelid = $1::regclass
        UNION ALL SELECT s.relname, s.relkind FROM pg_class s JOIN pg_depend d ON d.objid = s.oid AND d.deptype = 'a'
        WHERE s.relkind = 'S' AND d.refobjid = $1::regclass`, [`"${nouveau}"`]);
      await client.query(`ALTER TABLE "${nouveau}" RENAME TO "${ancien}"`);
      for (const { relname, relkind } of lies) {
        if (relname.startsWith(nouveau)) await client.query(`ALTER ${relkind === 'S' ? 'SEQUENCE' : 'INDEX'} "${relname}" RENAME TO "${ancien}${relname.slice(nouveau.length)}"`);
      }
    }
    const again = await open();
    try {
      const users = await again.modules.users.listUsers();
      assert.deepEqual(users.map((u) => u.label), ['Camille']);
    } finally { await again.close(); }
    const { rows: restes } = await client.query(`SELECT relname FROM pg_class WHERE relnamespace = current_schema()::regnamespace
      AND relname ~ '^SY_(store|tables|journal|throttle|partitions|payload_columns)'`);
    assert.deepEqual(restes, [], 'plus aucune table, index ou séquence technique sous son ancien nom');
    assert.deepEqual({ journal: await compte('PARAM_journal'), partitions: await compte('PARAM_partitions'), colonnes: await compte('PARAM_colonnes') }, avant);
    assert.equal((await client.query(`SELECT count(*)::int AS n FROM "PARAM_colonnes" WHERE table_name = 'SY_journal'`)).rows[0].n, 0);
    // Catalogues : ce qui est installé, à la version du code.
    const { rows: objets } = await client.query(`SELECT sorte, count(*)::int AS n FROM "PARAM_objets_sql" GROUP BY 1 ORDER BY 1`);
    assert.ok(objets.find((o) => o.sorte === 'vue')?.n >= 24 && objets.find((o) => o.sorte === 'procedure')?.n >= 2, JSON.stringify(objets));
    const { rows: lectures } = await client.query(`SELECT nom, procedure FROM "PARAM_lectures" WHERE nom = 'periodes'`);
    assert.deepEqual(lectures, [{ nom: 'periodes', procedure: 'CL_periodes' }]);
  } finally { await client.end(); }
});
