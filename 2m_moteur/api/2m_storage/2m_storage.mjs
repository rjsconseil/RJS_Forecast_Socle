// MOTEUR 2IAM (2M2) — Stockage runtime (Partie I · Général) : versions O(1), reçus, journal ACID, lignes `kinds`, intake et cache LRU.
import { createHash } from 'node:crypto';
import { _2m_createNames } from '../../base-de-donnees/2m_names.mjs';
import { _2m_createScript } from '../../base-de-donnees/2m_script.mjs';
import { _2m_createDatabase, _2m_query } from './2m_database.mjs';
import { _2m_createIntake } from './2m_intake.mjs';
import { _2m_createRows } from './2m_rows.mjs';

function _2m_createLruCache(maxEntries = 256) {
  const store = new Map();
  return Object.freeze({
    get(key) {
      if (!store.has(key)) return undefined;
      const val = store.get(key);
      store.delete(key);
      store.set(key, val);
      return val;
    },
    set(key, value) {
      if (store.has(key)) store.delete(key);
      store.set(key, value);
      if (store.size > maxEntries) store.delete(store.keys().next().value);
    },
    deletePrefix(prefix) {
      for (const k of [...store.keys()]) {
        if (k.startsWith(prefix)) store.delete(k);
      }
    },
    clear() {
      store.clear();
    },
    size: () => store.size,
  });
}

function _2m_canonicalHash(payload) {
  const seen = new WeakSet();
  const stable = (value) => {
    if (value instanceof Date) return { __2m_date__: value.toISOString() };
    if (typeof value === 'bigint') return { __2m_bigint__: value.toString() };
    if (value && typeof value === 'object') {
      if (seen.has(value)) throw new TypeError('Payload circulaire non sérialisable pour un reçu d’idempotence.');
      seen.add(value);
      try {
        if (Array.isArray(value)) return value.map(stable);
        return Object.fromEntries(
          Object.keys(value)
            .filter((k) => value[k] !== undefined)
            .sort()
            .map((k) => [k, stable(value[k])]),
        );
      } finally {
        seen.delete(value);
      }
    }
    return value;
  };
  return createHash('sha256').update(JSON.stringify(stable(payload ?? null))).digest('hex');
}

export function _2m_mount({ registry }, { assembly, pool, schema, sensors = true }) {
  const names = _2m_createNames(schema);
  let cachedVersion = null;
  const expectedVersion = () => (cachedVersion ??= _2m_createScript({ assembly, schema, sensors }).version);
  const database = _2m_createDatabase({ pool, schema, expectedVersion, registry });
  const rows = _2m_createRows({ assembly, names });
  const { feed } = _2m_createIntake({ assembly, names, database, registry });
  const cache = _2m_createLruCache(256);

  async function bumpVersion(client, tableName, scopeId = '*') {
    const scope = scopeId || '*';
    const { rows: [row] } = await _2m_query(
      client,
      names.sql('SELECT "2M_FUNC_incrementer_version"($1::text, $2::text) AS ver'),
      [scope, tableName],
    );
    cache.deletePrefix(`${scope}:${tableName}:`);
    return Number(row.ver);
  }

  async function readVersion(client, tableName, scopeId = '*') {
    const scope = scopeId || '*';
    const { rows: [row] } = await _2m_query(
      client,
      names.sql('SELECT ver FROM "2M_versions" WHERE scope_id = $1::text AND table_name = $2::text'),
      [scope, tableName],
    );
    return row ? Number(row.ver) : 0;
  }

  async function writeJournal(client, { scopeId = '*', action, requestKey = null, created = [], updated = [] }) {
    const { rows: [row] } = await _2m_query(
      client,
      names.sql('INSERT INTO "2M_journal" (scope_id, action, request_key, created, updated) VALUES ($1::text, $2::text, $3::text, $4::text[], $5::text[]) RETURNING id, at'),
      [scopeId || '*', action, requestKey, created, updated],
    );
    return { id: Number(row.id), at: row.at };
  }

  /**
   * Exécute un travail transactionnel protégé par un reçu d'idempotence (`2M_recus`) et verrou 64 bits.
   */
  async function withReceipt(ctx, { requestKey, action, payload = null }, work) {
    const scopeId = ctx?.scopeId ?? ctx?.userId ?? ctx?.actorId ?? '*';
    const key = registry.checks.nonEmptyText('requestKey', requestKey);
    const act = registry.checks.nonEmptyText('action', action);
    const contentHash = _2m_canonicalHash(payload);

    return database.transaction(async (client) => {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))', [`2M_RECEIPT:${names.schema}:${scopeId}`, key]);
      const { rows: [existing] } = await _2m_query(
        client,
        names.sql('SELECT content_hash, result FROM "2M_recus" WHERE scope_id = $1::text AND request_key = $2::text'),
        [scopeId, key],
      );
      if (existing) {
        if (existing.content_hash !== contentHash) {
          registry.fail('IDEMPOTENCY_CONFLICT', 'idempotency.conflict', { requestKey: key });
        }
        return { result: existing.result, replayed: true };
      }
      const rawResult = await work(client);
      const result = rawResult === undefined ? null : rawResult;
      await _2m_query(
        client,
        names.sql('INSERT INTO "2M_recus" (scope_id, request_key, action, content_hash, result) VALUES ($1::text, $2::text, $3::text, $4::text, $5::jsonb)'),
        [scopeId, key, act, contentHash, JSON.stringify(result)],
      );
      return { result, replayed: false };
    });
  }

  /** 2M_EXT_L_purgeJournal — Purge les anciennes lignes du journal ACID. */
  async function purgeJournal(_ctx, { retentionDays = 30 } = {}) {
    const days = registry.checks.integer('retentionDays', retentionDays, { min: 1, max: 36500 });
    const { rows: [row] } = await database.transaction((client) => _2m_query(
      client,
      names.sql('CALL "2M_PROC_purger_journal"($1::integer, NULL)'),
      [days],
    ));
    return { deleted: Number(row?.p_deleted ?? 0), retentionDays: days };
  }

  return {
    names,
    database,
    query: _2m_query,
    rows,
    feed,
    cache,
    bumpVersion,
    readVersion,
    writeJournal,
    withReceipt,
    purgeJournal,
  };
}
