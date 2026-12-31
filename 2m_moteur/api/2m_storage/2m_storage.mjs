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

function _2m_escapeLikePrefix(prefix) {
  return String(prefix).replace(/[\\%_]/g, '\\$&');
}

function _2m_scopeMatchesStatsFilter(scope, filter) {
  if (filter.scope && scope !== filter.scope) return false;
  if (filter.prefix && !scope.startsWith(filter.prefix)) return false;
  if (filter.excludeDelim && scope.includes(filter.excludeDelim)) return false;
  return true;
}

export function _2m_mount({ registry }, { assembly, pool, schema, sensors = true }) {
  const names = _2m_createNames(schema);
  let cachedVersion = null;
  const expectedVersion = () => (cachedVersion ??= _2m_createScript({ assembly, schema, sensors }).version);
  const cache = _2m_createLruCache(256);
  // Surface en mémoire : vidée à l'écriture (la transaction relit ce qu'elle vient d'écrire), puis une seconde fois après
  // sa validation. Sans ce second passage, une lecture parallèle remettrait en mémoire l'état d'avant la validation.
  // `surfaceGeneration` avance à chaque vidage : une lecture commencée avant ne peut plus déposer son résultat.
  let surfaceGeneration = 0;
  const dirtyClients = new WeakSet();
  function _2m_dropSurfaces() {
    surfaceGeneration += 1;
    cache.deletePrefix('surface:');
  }
  function _2m_markSurfaceDirty(client) {
    dirtyClients.add(client);
    _2m_dropSurfaces();
  }
  const statsCache = new Map(); // cacheKey -> { at: number, filter: { scope, prefix, excludeDelim }, byAction: Map<string, { action, total, firstAt, lastAt }> }
  const statsInFlight = new Map();
  const STATS_TTL_MS = 30000;
  const STATS_CACHE_MAX = 128;
  let statsGeneration = 0;
  const activeTxClients = new WeakSet();
  const pendingStatsByClient = new WeakMap();

  function _2m_setStatsCache(cacheKey, entry) {
    if (statsCache.has(cacheKey)) statsCache.delete(cacheKey);
    statsCache.set(cacheKey, entry);
    while (statsCache.size > STATS_CACHE_MAX) {
      const oldestKey = statsCache.keys().next().value;
      if (oldestKey === undefined) break;
      statsCache.delete(oldestKey);
    }
  }

  function _2m_bumpStatsEntry(entry, action, at) {
    const prev = entry.byAction.get(action);
    if (prev) {
      prev.total += 1;
      if (at && (!prev.lastAt || at > prev.lastAt)) prev.lastAt = at;
      if (at && (!prev.firstAt || at < prev.firstAt)) prev.firstAt = at;
    } else {
      entry.byAction.set(action, { action, total: 1, firstAt: at, lastAt: at });
    }
  }

  function _2m_bumpStatsCachesForScope(scope, action, at) {
    const now = Date.now();
    for (const [key, entry] of statsCache.entries()) {
      if (now - entry.at >= STATS_TTL_MS) {
        statsCache.delete(key);
        continue;
      }
      if (_2m_scopeMatchesStatsFilter(scope, entry.filter)) {
        _2m_bumpStatsEntry(entry, action, at);
      }
    }
  }

  function _2m_applyCommittedJournalStats(events) {
    if (!events?.length) return;
    statsGeneration += 1;
    statsInFlight.clear();
    for (const item of events) {
      _2m_bumpStatsCachesForScope(item.scope, item.action, item.at);
    }
  }

  const rawDatabase = _2m_createDatabase({ pool, schema, expectedVersion, registry });
  const database = Object.freeze({
    ...rawDatabase,
    async transaction(work, options) {
      let used = null;
      let abandoned = false;
      let committed = false;
      try {
        const result = await rawDatabase.transaction((client, abandon) => {
          used = client;
          abandoned = false;
          activeTxClients.add(client);
          pendingStatsByClient.set(client, []);
          return work(client, () => {
            abandoned = true;
            return abandon();
          });
        }, options);
        committed = !abandoned;
        return result;
      } finally {
        if (used) {
          activeTxClients.delete(used);
          const pending = pendingStatsByClient.get(used);
          pendingStatsByClient.delete(used);
          if (committed && pending?.length) _2m_applyCommittedJournalStats(pending);
          if (dirtyClients.delete(used)) _2m_dropSurfaces();
        }
      }
    },
  });
  const rows = _2m_createRows({ assembly, names });
  const { feed } = _2m_createIntake({ assembly, names, database, registry });
  // Une écriture du catalogue passe par une table `2M_*` ou par une fonction qui écrit (`2M_FUNC_archiver_seq`…).
  const RE_CATALOG_WRITE_SQL = /\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM|TRUNCATE(?:\s+TABLE)?)\s+(?:"[^"]+"\.)?"2M_(?!journal"|journal_stats"|recus"|empreintes"|res_)|"2M_FUNC_(?:creer_projet|allouer_seq|archiver_seq)"/i;
  async function _2m_trackedQuery(client, text, values) {
    const res = await _2m_query(client, text, values);
    if (typeof text === 'string' && RE_CATALOG_WRITE_SQL.test(text)) _2m_markSurfaceDirty(client);
    return res;
  }

  async function bumpVersion(client, tableName, scopeId = '*') {
    const scope = scopeId || '*';
    const { rows: [row] } = await _2m_query(
      client,
      names.sql('SELECT "2M_FUNC_incrementer_version"($1::text, $2::text) AS ver'),
      [scope, tableName],
    );
    cache.deletePrefix(`${scope}:${tableName}:`);
    _2m_markSurfaceDirty(client);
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
    const scope = scopeId || '*';
    const { rows: [row] } = await _2m_query(
      client,
      names.sql('INSERT INTO "2M_journal" (scope_id, action, request_key, created, updated) VALUES ($1::text, $2::text, $3::text, $4::text[], $5::text[]) RETURNING id, at'),
      [scope, action, requestKey, created, updated],
    );
    if (activeTxClients.has(client)) {
      const pending = pendingStatsByClient.get(client);
      if (pending) pending.push({ scope, action, at: row.at });
    } else {
      _2m_applyCommittedJournalStats([{ scope, action, at: row.at }]);
    }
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
    statsGeneration += 1;
    statsInFlight.clear();
    statsCache.clear();
    return { deleted: Number(row?.p_deleted ?? 0), retentionDays: days };
  }

  /** Lecture paginée du journal ACID `2M_journal` (tri décroissant sur clé primaire `id`). */
  async function readJournal(_ctx, {
    scopeId = null,
    scopePrefix = null,
    scopeExcludeDelimiter = null,
    action = null,
    requestKey = null,
    id = null,
    limit = 50,
  } = {}) {
    const cap = Math.min(Math.max(Number.parseInt(String(limit ?? 50), 10) || 50, 1), 200);
    const idNum = id !== null && id !== undefined && /^\d+$/.test(String(id).trim()) ? Number(String(id).trim()) : null;
    const prefix = scopePrefix !== null && scopePrefix !== undefined && String(scopePrefix) !== '' ? String(scopePrefix) : null;
    const excludeDelim = scopeExcludeDelimiter !== null && scopeExcludeDelimiter !== undefined && String(scopeExcludeDelimiter) !== ''
      ? String(scopeExcludeDelimiter)
      : null;
    return database.transaction(async (client) => {
      const clauses = [];
      const values = [];
      const push = (expr, val) => {
        values.push(val);
        clauses.push(expr.replace('?', `$${values.length}`));
      };
      if (idNum !== null) push('id = ?::bigint', idNum);
      if (scopeId) push('scope_id = ?::text', String(scopeId).trim());
      if (prefix) push("scope_id LIKE ?::text || '%' ESCAPE '\\'", _2m_escapeLikePrefix(prefix));
      if (excludeDelim) push('position(?::text in scope_id) = 0', excludeDelim);
      if (action) push('action = ?::text', String(action).trim());
      if (requestKey) push('request_key = ?::text', String(requestKey).trim());
      values.push(cap);
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const { rows: found } = await _2m_query(
        client,
        names.sql(`SELECT id, scope_id, at, action, request_key, created, updated FROM "2M_journal" ${where} ORDER BY id DESC LIMIT $${values.length}::integer`),
        values,
      );
      return found.map((r) => ({
        id: Number(r.id),
        scopeId: r.scope_id,
        at: r.at,
        action: r.action,
        requestKey: r.request_key,
        created: r.created ?? [],
        updated: r.updated ?? [],
      }));
    });
  }

  /** Agrégation statistique O(1) du journal ACID via la table de compteurs sharded `2M_journal_stats` (0 seq_scan sur `2M_journal`). */
  async function statsJournal(_ctx, { scopeId = null, scopePrefix = null, scopeExcludeDelimiter = null } = {}) {
    const scope = scopeId ? String(scopeId).trim() : null;
    const prefix = scopePrefix !== null && scopePrefix !== undefined && String(scopePrefix) !== '' ? String(scopePrefix) : null;
    const excludeDelim = scopeExcludeDelimiter !== null && scopeExcludeDelimiter !== undefined && String(scopeExcludeDelimiter) !== ''
      ? String(scopeExcludeDelimiter)
      : null;
    const filter = { scope, prefix, excludeDelim };
    const cacheKey = (!scope && !prefix && !excludeDelim)
      ? '__ALL__'
      : JSON.stringify([scope, prefix, excludeDelim]);
    const now = Date.now();
    const cached = statsCache.get(cacheKey);
    if (cached) {
      if (now - cached.at < STATS_TTL_MS) {
        statsCache.delete(cacheKey);
        statsCache.set(cacheKey, cached);
        return [...cached.byAction.values()]
          .map((r) => ({ ...r }))
          .sort((a, b) => (b.total - a.total) || a.action.localeCompare(b.action));
      }
      statsCache.delete(cacheKey);
    }
    const existing = statsInFlight.get(cacheKey);
    if (existing) return existing.then((rows) => rows.map((r) => ({ ...r })));
    const gen = statsGeneration;
    const load = (async () => {
      const { out, byAction } = await database.transaction(async (client) => {
        const clauses = [];
        const values = [];
        const push = (expr, val) => {
          values.push(val);
          clauses.push(expr.replace('?', `$${values.length}`));
        };
        if (scope) push('scope_id = ?::text', scope);
        if (prefix) push("scope_id LIKE ?::text || '%' ESCAPE '\\'", _2m_escapeLikePrefix(prefix));
        if (excludeDelim) push('position(?::text in scope_id) = 0', excludeDelim);
        const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
        const sql = names.sql(`
          SELECT action, sum(total)::bigint AS total, min(first_at) AS first_at, max(last_at) AS last_at
          FROM "2M_journal_stats"
          ${where}
          GROUP BY action
          ORDER BY total DESC, action ASC
        `);
        const { rows: found } = await _2m_query(client, sql, values);
        const mapByAction = new Map();
        const list = found.map((r) => {
          const rec = { action: r.action, total: Number(r.total), firstAt: r.first_at, lastAt: r.last_at };
          mapByAction.set(rec.action, rec);
          return { ...rec };
        });
        return { out: list, byAction: mapByAction };
      });
      if (statsGeneration === gen) {
        _2m_setStatsCache(cacheKey, { at: Date.now(), filter, byAction });
      }
      return out;
    })();
    statsInFlight.set(cacheKey, load);
    try {
      return await load;
    } finally {
      if (statsInFlight.get(cacheKey) === load) statsInFlight.delete(cacheKey);
    }
  }

  return {
    names,
    database,
    query: _2m_trackedQuery,
    rows,
    feed,
    cache,
    surfaceGeneration: () => surfaceGeneration,
    statsCacheSize: () => statsCache.size,
    bumpVersion,
    readVersion,
    writeJournal,
    readJournal,
    statsJournal,
    withReceipt,
    purgeJournal,
  };
}
