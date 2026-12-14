// Moteur PostgreSQL (« sgbd ») : mêmes garanties que SQLite sur une vraie base. Lancé seulement si SOCLE_PG_URL
// désigne une base de test (elle est vidée) :
//   SOCLE_PG_URL=postgres://rjs@localhost:5544/socle_test node --test api/test/sgbd.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSocle } from '../src/socle/index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { camille, key, operation, rejects } from './helpers.mjs';

const url = process.env.SOCLE_PG_URL;
const skip = url ? false : 'SOCLE_PG_URL absente : base PostgreSQL de test non fournie';

async function freshBase() {
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await client.end();
}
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

test('sgbd · limitation des essais de connexion commune à tous les serveurs (table SY_throttle)', { skip }, async () => {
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
    UPDATE "SY_tables" SET table_name = 'SY_parameters', section = 'SY' WHERE collection = 'parameters'`);
  // Deux serveurs ouvrent la base en même temps : un seul déplace, l'autre ne trouve plus rien à faire.
  const [one, two] = await Promise.all([open(), open()]);
  try {
    for (const s of [one, two]) {
      assert.equal(await s.store.within('', () => s.parameters.value(s.stateOf(null), 'format.pourcentage.decimales')), 0);
    }
    const { rows } = await client.query(`SELECT table_name, section FROM "SY_tables" WHERE collection = 'parameters'`);
    assert.deepEqual(rows.map((r) => ({ ...r })), [{ table_name: 'REG_parameters', section: 'REG' }]);
    const { rows: names } = await client.query(`SELECT to_regclass('"SY_parameters"')::text AS old, to_regclass('"REG_parameters"')::text AS new, to_regclass('"REG_parameters_user"')::text AS idx`);
    assert.deepEqual({ ...names[0] }, { old: null, new: '"REG_parameters"', idx: '"REG_parameters_user"' });
  } finally {
    await client.end();
    await one.close();
    await two.close();
  }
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

test('sgbd · limitation des essais de connexion commune à tous les serveurs (table SY_throttle)', { skip }, async () => {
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
      CREATE TABLE "SY_tables" (collection TEXT PRIMARY KEY, table_name TEXT NOT NULL UNIQUE, section TEXT NOT NULL, space TEXT, ord BIGSERIAL);
      CREATE TABLE "SY_payload_samples" (id TEXT PRIMARY KEY, user_id TEXT, revision BIGINT NOT NULL, data TEXT NOT NULL, ord BIGSERIAL);
      CREATE TABLE "SY_journal" (seq BIGSERIAL PRIMARY KEY, at TEXT, command TEXT, user_id TEXT, outcome TEXT, data TEXT NOT NULL);
      INSERT INTO "SY_tables" (collection, table_name, section) VALUES ('payloadSamples', 'SY_payload_samples', 'SY')`);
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
    await client.query('UPDATE "SY_payload_samples" SET data_obsolete = $1 WHERE id = $2', ['archive inutilisable par le moteur', 'source']);
    assert.deepEqual(await engine.findObject('payloadSamples', 'source'), record);
    const updated = { id: 'source', revision: 3, amount: 'indéterminé', nested: { note: null } };
    const created = { id: 'new', revision: 1, amount: 9, optional: null, freshField: false };
    const entry = { at: '2026-01-01', command: 'sample', outcome: 'applied', userId: null };
    await engine.commit([{
      key: '', expected: null, revision: 6, updatedAt: entry.at,
      upserts: [['payloadSamples', 'source', updated, false], ['payloadSamples', 'new', created, true]],
      journal: [entry],
    }]);
    const snapshot = await engine.readPartition('');
    assert.deepEqual(snapshot.collections.payloadSamples, { source: updated, new: created });
    assert.deepEqual(snapshot.journal, [entry]);
    const written = await client.query('SELECT amount, "freshField", data_obsolete FROM "SY_payload_samples" WHERE id = $1', ['new']);
    assert.deepEqual(written.rows[0], { amount: 9, freshField: false, data_obsolete: null });
  } finally {
    await engine.close();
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
