// MOTEUR 2IAM (2M3) — Hôte natif PostgreSQL 17 (quand aucun `2M_EXT_C_host` externe n'est branché).
// Parité complète avec `f_native_host.mjs` : reprises `need()`, écriture différée + révision optimiste `409 STALE_VERSION`,
// verrou transactionnel par périmètre, idempotence `2M_recus` et journalisation ACID `2M_journal`.
import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { _2m_initialValue } from '../../shared/2m_fields.mjs';
import { _2m_query } from '../2m_storage/2m_database.mjs';

const _2M_MAX_ROUNDS = 200;
const _2M_RECEIPT_DAYS = 30;
const _2M_PIECEMEAL = { id: 8, other: 2 };
const _2M_READ_RETRY = new Set(['40001', '40P01', '23505']);

class _2M_Interruption extends Error {}

function _2m_canonical(value) {
  if (value instanceof Date) return JSON.stringify({ __2m_date__: value.toISOString() });
  if (Array.isArray(value)) return `[${value.map(_2m_canonical).join(',')}]`;
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  return `{${Object.keys(value).filter((k) => value[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${_2m_canonical(value[k])}`).join(',')}}`;
}

const _2m_contentHash = (content) => createHash('sha256').update(_2m_canonical(content)).digest('hex');
const _2m_defined = (fields) => Object.fromEntries(Object.entries(fields ?? {}).filter(([, v]) => v !== undefined));

export function _2m_createNativeHost({ registry: { fail, vocabulary, clock }, storage: { database, names, rows }, kinds, today }) {
  const sql = names.sql;

  const open = (client, scopeId, writable) => ({
    client,
    scopeId,
    writable,
    day: today(),
    now: clock(),
    loaded: new Map(),
    asked: new Map(),
    ids: [],
    originals: new Map(Object.keys(kinds).map((k) => [k, new Map()])),
    stored: new Map(),
  });

  const rewind = (session) => Object.assign(session, {
    missing: null,
    changes: new Map(),
    indexes: new Map(),
    writes: 0,
    created: [],
    updated: new Set(),
  });

  function need(session, key, load, { afterWrites = false } = {}) {
    const name = afterWrites && session.writes ? `${key} @${session.writes}` : key;
    if (!session.loaded.has(name)) {
      session.missing ??= { name, load, afterWrites };
      throw new _2M_Interruption(name);
    }
    return session.loaded.get(name);
  }

  async function run(session, work) {
    for (let round = 0; round < _2M_MAX_ROUNDS; round += 1) {
      rewind(session);
      let value;
      let stopped = null;
      try {
        value = work(session, session.scopeId);
      } catch (cause) {
        stopped = cause;
      }
      if (session.missing) {
        const { name, load, afterWrites } = session.missing;
        if (afterWrites) await flush(session);
        session.loaded.set(name, await load(session));
      } else if (stopped) {
        throw stopped;
      } else if (typeof value?.then === 'function') {
        throw new Error('Un travail synchrone du moteur ne rend pas de promesse : utiliser need() pour les lectures différées.');
      } else {
        return value;
      }
    }
    throw new Error(`Travail repris ${_2M_MAX_ROUNDS} fois sans converger.`);
  }

  function keep(session, object) {
    if (session.stored.has(object.id) || session.ids.includes(object.id)) return;
    session.stored.set(object.id, Object.freeze(object));
    session.originals.get(object.kind).set(object.id, object);
    session.indexes.clear();
  }

  function needObjects(session, kind, field, value) {
    const everything = `${kind} *`;
    const some = `${kind}.${field} = ${JSON.stringify(value)}`;
    if (session.loaded.has(everything) || (field && session.loaded.has(some))) return;
    const asked = session.asked.get(`${kind}.${field}`) ?? 0;
    const whole = !field || asked >= (_2M_PIECEMEAL[field] ?? _2M_PIECEMEAL.other);
    need(session, whole ? everything : some, async () => {
      session.asked.set(`${kind}.${field}`, asked + 1);
      for (const obj of await rows.load(session.client, session.scopeId, kind, whole ? undefined : { field, value })) {
        keep(session, obj);
      }
    });
  }

  function indexOf(session, kind, field) {
    const key = `${kind}.${field}`;
    if (!session.indexes.has(key)) {
      const idx = new Map();
      const add = (obj) => (idx.get(obj[field]) ?? idx.set(obj[field], []).get(obj[field])).push(obj);
      for (const [id, obj] of session.originals.get(kind)) add(session.changes.get(id) ?? obj);
      for (const id of session.created) if (session.changes.get(id).kind === kind) add(session.changes.get(id));
      session.indexes.set(key, idx);
    }
    return session.indexes.get(key);
  }

  function get(session, kind, id) {
    if (typeof id !== 'string') return null;
    const changed = session.changes.get(id);
    if (changed) return changed.kind === kind ? changed : null;
    if (!session.originals.get(kind).has(id)) needObjects(session, kind, 'id', id);
    return session.originals.get(kind).get(id) ?? null;
  }

  function by(session, kind, field, value) {
    needObjects(session, kind, field, value);
    return [...(indexOf(session, kind, field).get(value) ?? [])];
  }

  function list(session, kind, predicate = () => true) {
    needObjects(session, kind);
    return [...indexOf(session, kind, 'kind').values()].flat().filter(predicate);
  }

  function change(session, object) {
    if (!session.writable) throw new Error('Écriture pendant une lecture : passer par command() / mutate().');
    session.changes.set(object.id, Object.freeze(object));
    session.indexes.clear();
    session.writes += 1;
    return object;
  }

  function complete(kind, given) {
    const valuesOf = (fields, vals) => Object.fromEntries(fields.map((f) => [f.name, vals[f.name] ?? _2m_initialValue(f, vocabulary)]));
    const details = Object.entries(kinds[kind].details).map(([name, detail]) => [
      name,
      detail.shape === 'map' ? { ...given[name] } : given[name] ? valuesOf(detail.fields, given[name]) : null,
    ]);
    return { ...valuesOf(kinds[kind].fields, given), ...Object.fromEntries(details) };
  }

  function create(session, kind, fields) {
    const id = session.ids[session.created.length] ??= `${kinds[kind].prefix ?? kind}_${randomUUID()}`;
    session.created.push(id);
    return change(session, {
      id,
      kind,
      scopeId: session.scopeId,
      revision: 1,
      createdAt: session.now,
      updatedAt: session.now,
      ...complete(kind, fields),
    });
  }

  function update(session, { kind, id }, patch, { keepRevision = false } = {}) {
    const object = get(session, kind, id);
    if (!session.created.includes(id)) session.updated.add(id);
    return change(session, {
      ...object,
      ..._2m_defined(patch),
      revision: object.revision + (keepRevision ? 0 : 1),
      updatedAt: session.now,
    });
  }

  async function flush(session) {
    const changes = [...session.changes.values()]
      .map((object) => ({ object, previous: session.stored.get(object.id) ?? null }))
      .filter(({ object, previous }) => !isDeepStrictEqual(object, previous));
    const conflict = await rows.save(session.client, changes);
    if (conflict) fail('STALE_VERSION', 'object.stale', { id: conflict });
    for (const { object } of changes) session.stored.set(object.id, object);
  }

  function scopeIdOf(ctx) {
    const scope = ctx?.scopeId ?? ctx?.userId ?? ctx?.actorId;
    if (typeof scope !== 'string' || !scope) fail('CONTEXT_REQUIRED', 'context.missing');
    return scope;
  }

  const read = async (ctx, work) => {
    const scopeId = scopeIdOf(ctx);
    return database.transaction((client) => run(open(client, scopeId, false), work), {
      isolation: 'REPEATABLE READ',
      retries: 3,
      retryOn: _2M_READ_RETRY,
    });
  };

  async function replay(client, scopeId, action, { requestKey, contentHash }) {
    const { rows: [receipt] } = await _2m_query(
      client,
      sql('SELECT r.action, r.content_hash, r.result FROM "2M_recus" r WHERE (r.scope_id, r.request_key) = ($1::text, $2::text)'),
      [scopeId, requestKey],
    );
    if (!receipt) return null;
    if (receipt.action !== action || receipt.content_hash !== contentHash) {
      fail('IDEMPOTENCY_CONFLICT', 'object.requestKeyReused', { requestKey, action: receipt.action });
    }
    return { ...receipt.result, replayed: true };
  }

  const _2M_SIGN_SQL = sql(`WITH receipt AS (
  INSERT INTO "2M_recus" (scope_id, request_key, action, content_hash, result) SELECT $1::text, $3::text, $2::text, $4::text, $5::jsonb WHERE $3::text IS NOT NULL
), expired AS (
  DELETE FROM "2M_recus" r WHERE r.scope_id = $1::text AND r.created_at < now() - make_interval(days => ${_2M_RECEIPT_DAYS})
)
INSERT INTO "2M_journal" (scope_id, action, request_key, created, updated) VALUES ($1::text, $2::text, $3::text, $6::text[], $7::text[])`);

  async function command(action, ctx, input, work, { creation = false } = {}) {
    const scopeId = scopeIdOf(ctx);
    const { requestKey, ...content } = input ?? {};
    if (creation && (typeof requestKey !== 'string' || requestKey.length < 8 || requestKey.length > 200)) {
      fail('VALIDATION', 'object.requestKey', { field: 'requestKey' });
    }
    const request = creation ? { requestKey, contentHash: _2m_contentHash(content) } : null;
    return database.transaction(async (client, abandon) => {
      await _2m_query(client, 'SELECT pg_advisory_xact_lock(hashtext($1))', [`2M_HOST:${names.schema}:${scopeId}`]);
      const replayed = request && await replay(client, scopeId, action, request);
      if (replayed) return replayed;
      const session = open(client, scopeId, true);
      const value = await run(session, work);
      if (value === null) {
        abandon();
        return { written: false };
      }
      await flush(session);
      await _2m_query(client, _2M_SIGN_SQL, [
        scopeId,
        action,
        request?.requestKey ?? null,
        request?.contentHash ?? null,
        JSON.stringify(value),
        session.created,
        [...session.updated],
      ]);
      return creation ? { ...value, replayed: false } : { ...value, written: true };
    }, { retries: 2 });
  }

  return Object.freeze({
    read,
    command,
    need,
    get,
    by,
    list,
    create,
    update,
    today,
    viewOf: (session) => session,
    scopeOf: (session) => session.scopeId,
  });
}
