// P5 · Données gérées — couche de STOCKAGE, moteur « sgbd » : PostgreSQL, données PARTITIONNÉES PAR USER.
// Le moteur d'un site en ligne : plusieurs serveurs sur une même base, une connexion partagée par requête (pool).
// Le seul moteur du socle. Ses garanties :
// - une table par collection, rangée par section du site (tables.mjs) : `id`, `user_id` (sa partition), `revision`,
//   `ord` (ordre d’écriture) et une colonne SQL par champ métier ;
// - M_partitions : révision de chaque partition ; une écriture vérifie la révision attendue de chaque partition
//   qu'elle touche, dans une transaction (UPDATE … WHERE revision = attendue) : écrite ailleurs entre-temps →
//   PERSISTENCE_CONFLICT, la couche de gestion relit et rejoue ; rien n'est jamais écrasé ;
// - une partition se lit en un seul aller-retour (UNION ALL de ses tables).
// - le site ne fait AUCUNE DDL : la base est mise en place par son installateur (base-de-donnees/, npm run
//   base:installer / base:mettre-a-jour). À l'ouverture, le moteur vérifie que la base a été installée par les scripts
//   du dépôt (version de l'installation), puis lit les catalogues installés (tables, colonnes, lectures nommées) ;
//   une collection ou un champ absent de ces catalogues est une erreur, jamais une table ou une colonne créée à la volée.
// Connexion : `SOCLE_PG_URL` (ex. postgres://user@host:5432/base), ou l'adresse d'une base d'essai (m_moteur/base-de-donnees/m_test_database.mjs).
import { CLE_VERSION, versionInstallation } from '../../base-de-donnees/m_version.mjs';
import { apresLecture, enArrierePlan, lireLots, readScreens } from './m_screens.mjs';
import { DomainError, fail } from '../m_errors.mjs';
import { today } from '../m_clock.mjs';
import { pgApplicationName } from '../m_services/m_correlation.mjs';
import { logEvent } from '../m_services/m_journal_log.mjs';
import { JOURNAL_WINDOW, q, SECTIONS, SYSTEM_PARTITION } from './m_table_names.mjs';
import { decodePayload, loadCatalogSchemas, lookupExpression, missingColumns, payloadProjection, payloadWrite, requiredFields } from './m_payload.mjs';
import { chargerCataloguesBase } from './m_catalogs.mjs';

// ---------- Séquence de journal & Unité SQL (absorbés de journal.mjs et unite-sql.mjs) ----------

const m_journalSequences = new WeakMap();

export function journalEntry(entry, seq) {
  if (entry && typeof entry === 'object') m_journalSequences.set(entry, BigInt(seq));
  return entry;
}

export function compareJournalEntries(a, b) {
  const byDate = String(a?.at ?? '').localeCompare(String(b?.at ?? ''));
  if (byDate) return byDate;
  const left = m_journalSequences.get(a) ?? 0n;
  const right = m_journalSequences.get(b) ?? 0n;
  return left === right ? 0 : left < right ? -1 : 1;
}

/** Propage `x-request-id` dans `application_name` de la transaction PostgreSQL courante (corrélation `pg_stat_activity`). */
async function marquerCorrelationPg(client) {
  const appName = pgApplicationName();
  if (appName) await client.query("SELECT set_config('application_name', $1, true)", [appName]);
}

/** Une tentative de commande possède au plus une connexion et une photo PostgreSQL (REPEATABLE READ + SAVEPOINT). */
export class UniteSql {
  #pool;
  /** @type {import('pg').PoolClient | null} */
  #client = null;
  #terminee = false;
  #apercu = false;

  constructor(pool) { this.#pool = pool; }

  async ouvrir(apercu) {
    if (this.#terminee || this.#apercu) throw new Error('Unité SQL fermée ou aperçu déjà en cours.');
    if (!this.#client) {
      this.#client = await this.#pool.connect();
      await this.#client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
      await marquerCorrelationPg(this.#client);
    }
    if (apercu) {
      await this.#client.query('SAVEPOINT rjs_apercu');
      this.#apercu = true;
    }
    return this.#client;
  }

  async annulerApercu() {
    if (!this.#apercu) throw new Error('Aucun aperçu à annuler.');
    await this.#client.query('ROLLBACK TO SAVEPOINT rjs_apercu');
    await this.#client.query('RELEASE SAVEPOINT rjs_apercu');
    this.#apercu = false;
  }

  async valider() {
    if (!this.#client || this.#terminee || this.#apercu) throw new Error('Validation sans écriture définitive.');
    await this.#client.query('COMMIT');
    this.#terminee = true;
  }

  async fermer() {
    const client = this.#client;
    if (!client) return;
    this.#client = null;
    let erreur;
    if (!this.#terminee) {
      try { await client.query('ROLLBACK'); } catch (e) { erreur = e; }
    }
    this.#terminee = true;
    client.release(erreur);
  }
}

const PARTITION_SCALARS = new Set(['revision', 'updatedAt']);
const DEFAULT_RECEIPT_WINDOW = 20;
/** Fenêtre bornée des reçus d'idempotence (`SY_creation_requests`) chargés en RAM par partition utilisateur (F2). */
export function receiptWindow() {
  const raw = process.env.SOCLE_RECEIPT_WINDOW;
  if (raw === undefined || raw === '') return DEFAULT_RECEIPT_WINDOW;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : DEFAULT_RECEIPT_WINDOW;
}
let nextStmtSeq = 0;
const conflict = (message, details) => new DomainError('PERSISTENCE_CONFLICT', message, details);
const userParam = (key) => (key === SYSTEM_PARTITION ? null : key);
const nonInstallee = (message, details) => new DomainError('BASE_NON_INSTALLEE', message, { principle: 'P5', ...details });

/** Erreurs PostgreSQL dues à un autre écrivain au même instant : la commande se rejoue, rien n'est écrit. */
const CONFLITS_DE_CONCURRENCE = new Set(['23505', '40001', '40P01']);
const TYPE_ERRORS = new Set(['22007', '22008', '22P02', '22003']);

/**
 * Lecture des types métier : un jour (date) reste la chaîne « AAAA-MM-JJ » (jamais un objet Date, sans décalage de
 * fuseau) ; un horodatage (timestamptz) revient au format ISO de JavaScript. Les autres types gardent l'analyse du pilote.
 */
function typeParsers(pg) {
  const horodatage = pg.types.getTypeParser(1184);
  return {
    getTypeParser(oid, format) {
      if (oid === 1082) return (value) => value;
      if (oid === 1184) return (value) => horodatage(value).toISOString();
      return pg.types.getTypeParser(oid, format);
    },
  };
}

export class SgbdEngine {
  static id = 'sgbd';
  static label = 'PostgreSQL (serveur de base de données, plusieurs serveurs, partitions par user)';
  static coded = true;

  /** @type {typeof import('pg') | null} */
  #pg = null;
  /** @type {import('pg').Client | null} */
  #listener = null;
  #listenerTimer = null;
  #closing = false;
  #changeHandler = null;
  #notifyChannel = 'rjs_changes';
  #defaultSchema = 'public';
  #tableSchemas = new Map();
  #schemas = new Map();
  #systeme = new Set();
  #lectures = [];
  #poolErrors = 0;
  #listenConnected = false;
  #listenAttempt = 0;
  #stmtTag = '';
  /** @type {import('pg').Pool | null} */
  #fastPool = null;
  #userTables = new Map();
  #sqlReadUserObjects = '';
  #sqlReadUserReceipts = '';
  #sqlReadUserMeta = '';
  #sqlReadUserJournal = '';
  #sqlReadUserSnaps = '';
  #sqlReadSysObjects = '';
  #sqlReadSysJournal = '';

  get defaultSchema() { return this.#defaultSchema; }
  get notifyChannel() { return this.#notifyChannel; }
  /** Pool O(1) dédié au plan de contrôle (révisions, reçus, annuaire d'identité, santé, limites) — anti Head-of-Line Blocking. */
  get fastPool() { return this.#fastPool ?? this.pool; }

  poolStats() {
    return {
      total: this.pool?.totalCount ?? 0,
      idle: this.pool?.idleCount ?? 0,
      waiting: this.pool?.waitingCount ?? 0,
      errors: this.#poolErrors,
      listenConnected: this.#listenConnected,
      enArrierePlan: enArrierePlan.size,
    };
  }

  /** Compteurs d'exploitation du cache des procédures SQL (M_fingerprints, M_runs, M_versions, MVCC et taille). */
  async cacheStats() {
    if (!this.pool) return null;
    try {
      const { rows: [r] } = await this.pool.query(`
        SELECT
          (SELECT count(*)::int FROM "M_fingerprints") AS empreintes,
          (SELECT count(*)::int FROM "M_runs") AS lancements,
          coalesce((SELECT sum(n_dead_tup)::bigint FROM pg_stat_user_tables
            WHERE schemaname = current_schema() AND (relname ~ '^[A-Z]+_(ent|res)_' OR relname IN ('M_fingerprints', 'M_runs', 'M_versions'))), 0) AS "tuplesMorts",
          coalesce((SELECT sum(pg_total_relation_size(relid))::bigint FROM pg_stat_user_tables
            WHERE schemaname = current_schema() AND (relname ~ '^[A-Z]+_(ent|res)_' OR relname IN ('M_fingerprints', 'M_runs', 'M_versions'))), 0) AS "tailleOctets"`);
      return {
        empreintes: r.empreintes,
        lancements: r.lancements,
        tuplesMorts: Number(r.tuplesMorts),
        tailleOctets: Number(r.tailleOctets),
      };
    } catch {
      return null;
    }
  }

  /** Appelle en transaction READ ONLY une fonction SQL pure nommée `FUNC_<SEC>_*` dans le schéma actif. */
  async callReadOnlyFunction(fnName, params = []) {
    if (!this.pool) throw new DomainError('DATA_ENGINE_UNAVAILABLE', 'Pool PostgreSQL indisponible.');
    if (!/^FUNC_[A-Z]+_[a-zA-Z0-9_]+$/.test(String(fnName ?? ''))) {
      throw new DomainError('VALIDATION', `Nom de fonction SQL lecture seule invalide : ${fnName}`);
    }
    const placeholders = params.map((_, i) => `$${i + 1}`).join(', ');
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN TRANSACTION READ ONLY');
      await marquerCorrelationPg(client);
      const { rows } = await client.query(`SELECT * FROM ${q(fnName)}(${placeholders})`, params);
      await client.query('COMMIT');
      return rows;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  /** Relevé PostgreSQL 17 strictement lecture seule (`pg_stat_database`, `pg_stat_user_tables`, `pg_stat_activity`, `pg_stat_statements`). */
  /** Version de PostgreSQL et nombre de tables de chaque schéma demandé ; un schéma absent n'est pas rendu. */
  async schemaTables(noms) {
    const { rows } = await this.fastPool.query(`
      SELECT n.nspname AS nom, count(c.oid)::integer AS "tablesCount", current_setting('server_version') AS "pgVersion"
      FROM pg_namespace n
      LEFT JOIN pg_class c ON c.relnamespace = n.oid AND c.relkind IN ('r', 'p')
      WHERE n.nspname = ANY($1::text[])
      GROUP BY n.nspname`, [noms]);
    return { pgVersion: rows[0]?.pgVersion ?? null, schemas: rows.map(({ nom, tablesCount }) => ({ nom, tablesCount })) };
  }

  async pgHealthStats() {
    if (!this.pool) return null;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN TRANSACTION READ ONLY');
      await marquerCorrelationPg(client);
      const { rows: [summary] } = await client.query(`
        SELECT
          coalesce(round((d.blks_hit::numeric / NULLIF(d.blks_hit + d.blks_read, 0)) * 10000)::integer, 10000) AS "cacheHitPctX100",
          coalesce(round((d.blks_hit::numeric / NULLIF(d.blks_hit + d.blks_read, 0)) * 100.0, 2)::double precision, 100.0) AS "cacheHitPct",
          GREATEST(0, round(pg_database_size(current_database())::numeric / 1048576.0)::integer) AS "dbSizeMb",
          coalesce((SELECT count(*)::integer FROM pg_stat_activity WHERE datname = current_database()), 0) AS "activeConns",
          coalesce((SELECT setting::integer FROM pg_settings WHERE name = 'max_connections'), 100) AS "maxConns",
          coalesce((SELECT sum(n_dead_tup)::integer FROM pg_stat_user_tables), 0) AS "deadTuplesTotal",
          EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_stat_statements') AS "hasStatStatements"
        FROM pg_stat_database d
        WHERE d.datname = current_database()
      `);
      const { rows: topBloat } = await client.query(`
        SELECT
          schemaname,
          relname,
          coalesce(n_live_tup, 0)::integer AS "liveTuples",
          coalesce(n_dead_tup, 0)::integer AS "deadTuples",
          coalesce(round((n_dead_tup::numeric / NULLIF(n_live_tup + n_dead_tup, 0)) * 10000)::integer, 0) AS "deadPctX100",
          GREATEST(0, round(pg_total_relation_size(relid)::numeric / 1048576.0)::integer) AS "totalSizeMb",
          to_char(last_autovacuum AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "lastAutovacuum",
          to_char(last_autoanalyze AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "lastAutoanalyze"
        FROM pg_stat_user_tables
        ORDER BY n_dead_tup DESC, pg_total_relation_size(relid) DESC, relname ASC
        LIMIT 15
      `);
      let topQueries = [];
      if (summary?.hasStatStatements) {
        await client.query('SAVEPOINT sp_pgss');
        try {
          const { rows } = await client.query(`
            SELECT
              calls::integer AS calls,
              round(mean_exec_time::numeric, 2)::double precision AS "meanMs",
              round(max_exec_time::numeric, 2)::double precision AS "maxMs",
              left(regexp_replace(query, '\\s+', ' ', 'g'), 180) AS "queryPreview"
            FROM pg_stat_statements
            ORDER BY mean_exec_time DESC
            LIMIT 10
          `);
          await client.query('RELEASE SAVEPOINT sp_pgss');
          topQueries = rows;
        } catch {
          await client.query('ROLLBACK TO SAVEPOINT sp_pgss');
          await client.query('RELEASE SAVEPOINT sp_pgss');
          topQueries = [];
        }
      }
      if (!topQueries.length) {
        const { rows } = await client.query(`
          SELECT
            1::integer AS calls,
            GREATEST(0, round((EXTRACT(EPOCH FROM (clock_timestamp() - query_start)) * 1000)::numeric, 2))::double precision AS "meanMs",
            GREATEST(0, round((EXTRACT(EPOCH FROM (clock_timestamp() - query_start)) * 1000)::numeric, 2))::double precision AS "maxMs",
            left(regexp_replace(coalesce(query, ''), '\\s+', ' ', 'g'), 180) AS "queryPreview"
          FROM pg_stat_activity
          WHERE datname = current_database() AND query IS NOT NULL AND state <> 'idle'
          ORDER BY query_start ASC
          LIMIT 10
        `);
        topQueries = rows;
      }
      await client.query('COMMIT');
      return {
        cacheHitPctX100: summary?.cacheHitPctX100 ?? 10000,
        cacheHitPct: summary?.cacheHitPct ?? 100,
        dbSizeMb: summary?.dbSizeMb ?? 0,
        activeConns: summary?.activeConns ?? 0,
        maxConns: summary?.maxConns ?? 100,
        deadTuplesTotal: summary?.deadTuplesTotal ?? 0,
        topBloat,
        topQueries,
        poolStats: this.poolStats(),
      };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  /** Recherche lecture seule dans `pg_stat_activity` par identifiant de corrélation (`application_name = rjs:<reqId>`). */
  async pgActivitySearch(reqId = '') {
    if (!this.pool) return [];
    const propre = String(reqId ?? '').trim().replace(/^rjs:/i, '');
    const pattern = propre ? `%${propre}%` : 'rjs:%';
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN TRANSACTION READ ONLY');
      await marquerCorrelationPg(client);
      const { rows } = await client.query(`
        SELECT
          pid::integer AS pid,
          coalesce(application_name, '') AS "applicationName",
          coalesce(state, 'unknown') AS state,
          wait_event_type AS "waitEventType",
          wait_event AS "waitEvent",
          GREATEST(0, coalesce(round((EXTRACT(EPOCH FROM (clock_timestamp() - query_start)) * 1000)::numeric)::integer, 0)) AS "durationMs",
          to_char(query_start AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "queryStart",
          left(regexp_replace(coalesce(query, ''), '\\s+', ' ', 'g'), 240) AS "queryPreview"
        FROM pg_stat_activity
        WHERE datname = current_database()
          AND (application_name ILIKE $1 OR ($2 = '' AND state <> 'idle'))
        ORDER BY query_start DESC NULLS LAST
        LIMIT 25
      `, [pattern, propre]);
      await client.query('COMMIT');
      return rows;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  constructor({ url = process.env.SOCLE_PG_URL, schema = null, onDemand = [] } = {}) {
    if (schema !== null && schema !== undefined && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(schema)) {
      throw new DomainError('VALIDATION', `Schéma PostgreSQL invalide : « ${schema} ».`, { schema });
    }
    this.url = url;
    this.schema = schema || null;
    /** Collections lues à la demande : absentes du chargement des partitions (m_on_demand.mjs). */
    this.onDemand = new Set(onDemand);
    this.pool = null;
    this.tables = new Map();
    /** Catalogues `M_*` chargés en une passe lecture seule à l'ouverture (`chargerCataloguesBase`). */
    this.catalogues = null;
    /** Tests seulement : appelé entre la lecture de la révision et celle des objets d'une partition. */
    this.afterRevisionRead = /** @type {null | ((key: string) => Promise<void>)} */ (null);
    /**
     * Écritures dérivées : pour chaque partition écrite, une fonction rend des requêtes à jouer DANS la même
     * transaction, après ses écritures (ex. la traduction SQL d'une formule de Réglages, voir calculs-serveur.mjs).
     * @type {Array<(change: object) => Array<{ text: string, values: unknown[] }>>}
     */
    this.ecrituresDerivees = [];
    this.avantLectures = [];
  }

  /** Requêtes jouées ensemble, tout ou rien (catalogues que le site tient à jour à l'ouverture). */
  async enUneTransaction(requetes) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      for (const { text, values } of requetes) await client.query(text, values);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally { client.release(); }
  }

  /** Compteurs d'échecs de connexion partagés par tous les serveurs (voir createThrottle, socle/auth.mjs). */
  throttleStore() {
    return {
      count: async (key, since) => Number((await this.fastPool.query('SELECT COUNT(*) AS n FROM "M_limits" WHERE key = $1 AND at > $2', [key, since])).rows[0].n),
      add: async (keys, now, since) => {
        await this.fastPool.query('INSERT INTO "M_limits" (key, at) SELECT k, $2 FROM unnest($1::text[]) AS k', [keys, now]);
        await this.fastPool.query('DELETE FROM "M_limits" WHERE at <= $1', [since]);
      },
      clear: async (keys) => { await this.fastPool.query('DELETE FROM "M_limits" WHERE key = ANY($1::text[])', [keys]); },
    };
  }

  /** Base joignable ? (point de santé sur la voie rapide anti Head-of-Line Blocking). */
  async ping() { await this.fastPool.query('SELECT 1'); }

  /** URL de connexion effective, avec `search_path` forcé sur `this.schema` si précisé. */
  #effectiveUrl() {
    if (!this.schema || !this.url) return this.url;
    const u = new URL(this.url);
    u.searchParams.set('options', `-c search_path=${q(this.schema)}`);
    return u.href;
  }

  /** Référence SQL qualifiée d'une table gérée (`"Schema"."Table"` si schéma secondaire, sinon `"Table"`). */
  #tableRef(table) {
    const sch = this.#tableSchemas.get(table);
    return sch && sch !== this.#defaultSchema ? `${q(sch)}.${q(table)}` : q(table);
  }

  async open() {
    if (!this.url) throw new DomainError('DATA_ENGINE_UNAVAILABLE', 'Moteur PostgreSQL : SOCLE_PG_URL manquante (adresse de la base).', { principle: 'P5', engine: SgbdEngine.id });
    let pg;
    try {
      pg = (await import('pg')).default;
    } catch {
      throw new DomainError('DATA_ENGINE_UNAVAILABLE', 'Moteur PostgreSQL : le pilote « pg » n’est pas installé (npm install pg).', { principle: 'P5', engine: SgbdEngine.id });
    }
    this.#pg = pg;
    this.#closing = false;
    const mainMax = Number(process.env.SOCLE_PG_POOL) || 10;
    const stmtTimeout = Number(process.env.SOCLE_PG_STATEMENT_TIMEOUT_MS) || 30000;
    const idleTxTimeout = Number(process.env.SOCLE_PG_IDLE_IN_TX_TIMEOUT_MS) || 30000;
    const lockTimeout = Number(process.env.SOCLE_PG_LOCK_TIMEOUT_MS) || 15000;
    this.pool = new pg.Pool({
      connectionString: this.#effectiveUrl(),
      types: typeParsers(pg),
      max: mainMax,
      connectionTimeoutMillis: Number(process.env.SOCLE_PG_CONNECT_TIMEOUT_MS) || 10000,
      idleTimeoutMillis: Number(process.env.SOCLE_PG_IDLE_TIMEOUT_MS) || 30000,
      statement_timeout: stmtTimeout,
      idle_in_transaction_session_timeout: idleTxTimeout,
      lock_timeout: lockTimeout,
    });
    // Voie rapide dédiée (anti Head-of-Line Blocking) pour les requêtes O(1) du plan de contrôle
    // (`revisions`, `receipt`, `pg_notify`, `ping`, `throttleStore`, annuaire d'identité) :
    // jamais en file derrière les chargements froids ou les écritures/simulations lourdes.
    const fastMax = Math.max(2, Number(process.env.SOCLE_PG_FAST_POOL) || Math.min(8, Math.max(4, Math.ceil(mainMax / 3))));
    this.#fastPool = new pg.Pool({
      connectionString: this.#effectiveUrl(),
      types: typeParsers(pg),
      max: fastMax,
      connectionTimeoutMillis: Number(process.env.SOCLE_PG_CONNECT_TIMEOUT_MS) || 10000,
      idleTimeoutMillis: 15000,
      statement_timeout: stmtTimeout,
      idle_in_transaction_session_timeout: idleTxTimeout,
      lock_timeout: lockTimeout,
    });
    this.#fastPool.on('error', (err) => {
      this.#poolErrors += 1;
      if (!this.#closing) logEvent('error', 'pg.fast_pool.error', { message: err instanceof Error ? err.message : String(err) });
    });
    // Empêche tout crash non géré du processus Node lorsqu'une connexion inactive du pool est coupée par PG/réseau.
    this.pool.on('error', (err) => {
      this.#poolErrors += 1;
      if (!this.#closing) logEvent('error', 'pg.pool.error', { message: err instanceof Error ? err.message : String(err) });
    });
    try {
      await this.#verifierInstallation();
      const schema = (await this.pool.query('SELECT current_schema() AS schema')).rows[0]?.schema || 'public';
      this.#defaultSchema = schema;
      this.#notifyChannel = `rjs_changes_${schema.replace(/[^a-zA-Z0-9_]/g, '_')}`.slice(0, 63);
      const { rows } = await this.pool.query('SELECT collection, table_name, systeme, schema_name FROM "M_tables" ORDER BY ord');
      this.tables = new Map(rows.map((r) => [r.collection, r.table_name]));
      this.#tableSchemas = new Map(rows.map((r) => [r.table_name, r.schema_name || null]));
      this.#systeme = new Set(rows.filter((r) => r.systeme).map((r) => r.collection));
      this.#schemas = await loadCatalogSchemas(this.pool);
      this.#lectures = (await this.pool.query('SELECT nom, texte FROM "M_readings" ORDER BY nom')).rows.map((r) => [r.nom, r.texte]);
      this.catalogues = await chargerCataloguesBase(this.pool);
      // Pré-calcul unique des requêtes de chargement de partition (Prepared Statements PG 17 : élimine le re-planning 50 tables).
      // F2 : `creationRequests` (`SY_creation_requests`) est exclu du UNION ALL utilisateur et lu via `#sqlReadUserReceipts`
      // sur l'index `(user_id, ord)` avec fenêtre bornée (`SOCLE_RECEIPT_WINDOW`, défaut 20). `this.tables` le conserve
      // intégralement pour `findObject` (idempotence O(1) sur `#fastPool`), `findAll`, `readPartition(SYSTEM_PARTITION)`, `commit`.
      this.#stmtTag = `rjs_${++nextStmtSeq}_${schema.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 's'}`;
      this.#userTables = new Map([...this.tables].filter(([c]) => !this.#systeme.has(c) && c !== 'creationRequests' && !this.onDemand.has(c)));
      const buildUnionWithMeta = (tbls, whereClause) => [...tbls].map(([c, t]) =>
        `SELECT ${pgText(c)} AS c, t.id, t.ord, ${payloadProjection(this.#schemas.get(t))} FROM ${this.#tableRef(t)} t LEFT JOIN "M_object_meta" m ON m.table_name = ${pgText(t)} AND m.object_id = t.id WHERE ${whereClause}`).join(' UNION ALL ');
      // Partition utilisateur : zéro LEFT JOIN M_object_meta dans les branches (remplacé par 1 seul scan indexé M_object_meta_user).
      const buildUserUnionSansMeta = (tbls) => [...tbls].map(([c, t]) =>
        `SELECT ${pgText(c)} AS c, t.id, t.ord, ${payloadProjection(this.#schemas.get(t), 't', '')} FROM ${this.#tableRef(t)} t WHERE t.user_id = $1`).join(' UNION ALL ');
      const userUnion = buildUserUnionSansMeta(this.#userTables);
      const sysUnion = buildUnionWithMeta([...this.tables].filter(([c]) => !this.onDemand.has(c)), 't.user_id IS NULL');
      this.#sqlReadUserObjects = userUnion ? `SELECT c, id, fields FROM (${userUnion}) x ORDER BY c, ord` : '';
      const rcpTable = this.tables.get('creationRequests');
      this.#sqlReadUserReceipts = rcpTable
        ? `SELECT t.id, ${payloadProjection(this.#schemas.get(rcpTable), 't', '')} FROM ${this.#tableRef(rcpTable)} t WHERE t.user_id = $1 ORDER BY t.ord DESC LIMIT $2`
        : '';
      // Provenance des objets chargés, servie par l'index (user_id, table_name) : celle des collections lues à la demande
      // n'est pas lue, sinon leur nombre pèserait encore sur chaque ouverture de profil.
      const sansMeta = [...this.onDemand].map((c) => this.tables.get(c)).filter(Boolean);
      const tablesLues = [...this.tables.values()].filter((t) => !sansMeta.includes(t));
      this.#sqlReadUserMeta = `SELECT table_name, object_id, provenance, "lastChange", null_fields FROM "M_object_meta" WHERE user_id = $1${
        sansMeta.length ? ` AND table_name IN (${tablesLues.map(pgText).join(', ')})` : ''}`;
      this.#sqlReadSysObjects = sysUnion ? `SELECT c, id, fields, null_fields FROM (${sysUnion}) x ORDER BY c, ord` : '';
      const jrnProj = payloadProjection(this.#schemas.get('M_journal'));
      this.#sqlReadUserJournal = `SELECT seq, fields, null_fields FROM (
        SELECT t.seq, ${jrnProj} FROM "M_journal" t WHERE t.user_id = $1
        AND seq > (SELECT COALESCE((SELECT journal_from FROM "M_partitions" WHERE user_id = $1), 0))
        ORDER BY seq DESC LIMIT ${JOURNAL_WINDOW}) j ORDER BY seq`;
      this.#sqlReadSysJournal = `SELECT seq, fields, null_fields FROM (
        SELECT t.seq, ${jrnProj} FROM "M_journal" t WHERE t.user_id IS NULL
        AND seq > (SELECT COALESCE((SELECT journal_from FROM "M_partitions" WHERE user_id = ''), 0))
        ORDER BY seq DESC LIMIT ${JOURNAL_WINDOW}) j ORDER BY seq`;
      this.#sqlReadUserSnaps = `
        SELECT s.id, s.user_id, s.scope, s.entity_id, s.frozen_at, s.payload,
               coalesce((SELECT jsonb_agg(jsonb_build_object('kind', i.kind, 'item_key', i.item_key, 'rang', i.rang, 'payload', i.payload) ORDER BY i.rang, i.item_key)
                         FROM "M_snapshot_items" i WHERE i.snapshot_id = s.id AND i.user_id = s.user_id), '[]'::jsonb) AS items
        FROM "M_snapshots" s WHERE s.user_id = $1 ORDER BY s.id`;
    } catch (err) {
      if (err instanceof DomainError) { await this.close(); throw err; }
      await this.close();
      throw new DomainError('DATA_ENGINE_UNAVAILABLE', `Moteur PostgreSQL injoignable : ${err.message}`, { principle: 'P5', engine: SgbdEngine.id });
    }
  }

  /**
   * La base a-t-elle été installée par les scripts du dépôt ? Sinon, rien n'est lu ni écrit : message qui dit quoi
   * lancer (installer une base vide, ou mettre à jour une base existante en la réinstallant puis en la rechargeant).
   */
  async #verifierInstallation() {
    const { rows: [base] } = await this.pool.query(`SELECT to_regclass('"M_store"') IS NOT NULL AS installee`);
    if (!base.installee) {
      throw nonInstallee('Base non installée : lancer « npm run base:installer » (base vide), ou « npm run base:mettre-a-jour » pour une base d’avant l’installateur.');
    }
    const { rows: [v] } = await this.pool.query('SELECT value FROM "M_store" WHERE key = $1', [CLE_VERSION]);
    const installee = v ? JSON.parse(v.value) : null;
    if (installee !== versionInstallation()) {
      throw nonInstallee('Base installée par d’autres scripts que ceux du dépôt : lancer « npm run base:mettre-a-jour » (sauvegarde, réinstallation, rechargement des données).',
        { installee, attendue: versionInstallation() });
    }
  }

  /** Table installée d'une collection ; une collection que l'installateur n'a pas créée est une erreur. */
  #tableDe(collection) {
    const table = this.tables.get(collection);
    if (!table) throw nonInstallee(`La collection « ${collection} » n’a pas de table dans la base installée : la déclarer dans le schéma (base-de-donnees/schema) et mettre la base à jour.`, { collection });
    return table;
  }

  /** Vérifie que chaque collection du site a sa table ; active les lectures nommées installées. */
  async ensureTables(collections) {
    const manquantes = collections.filter((c) => !this.tables.has(c));
    if (manquantes.length) {
      throw nonInstallee(`Collections sans table dans la base installée : ${manquantes.join(', ')}. Mettre la base à jour (npm run base:mettre-a-jour).`, { collections: manquantes });
    }
    if (this.#lectures.length) {
      this.screenNames = this.#lectures.map(([nom]) => nom);
      this.readScreens = (userId, revision, day, names) => readScreens(this.pool, this.#lectures, userId, revision, day, names, this.avantLectures);
    }
  }

  async meta() {
    const { rows } = await this.pool.query(`
      SELECT
        (SELECT value FROM "M_store" WHERE key = 'schemaVersion') AS version,
        NOT EXISTS (SELECT 1 FROM "M_partitions" LIMIT 1) AS empty
    `);
    const row = rows[0] ?? { version: null, empty: true };
    return { schemaVersion: row.version ? JSON.parse(row.version) : null, empty: Boolean(row.empty) };
  }

  async revisions(keys) {
    const { rows } = await (this.#fastPool ?? this.pool).query({
      name: `${this.#stmtTag}_revs`,
      text: 'SELECT user_id, revision, updated_at FROM "M_partitions" WHERE user_id = ANY($1)',
      values: [keys],
    });
    const found = new Map(rows.map((r) => [r.user_id, { revision: Number(r.revision), updatedAt: r.updated_at }]));
    return new Map(keys.map((k) => [k, found.get(k) ?? null]));
  }

  async allRevisions() {
    const { rows } = await this.pool.query('SELECT user_id, revision, updated_at FROM "M_partitions" ORDER BY ord');
    return new Map(rows.map((r) => [r.user_id, { revision: Number(r.revision), updatedAt: r.updated_at }]));
  }

  /**
   * Une partition lue d'un seul instantané : objets, révision et fin du journal dans UNE transaction en lecture seule
   * (REPEATABLE READ) sur UNE connexion. Sans cela, une écriture d'un autre serveur entre deux requêtes donnerait des
   * objets anciens sous une révision nouvelle : une écriture calculée dessus passerait le contrôle de révision et
   * écraserait l'autre sans erreur (faiblesse n° 2 du rapport « architecture et faiblesses »).
   */
  async readPartition(key, { allReceipts = false } = {}) {
    const user = userParam(key);
    const client = await this.pool.connect();
    const schemas = this.#schemas;
    const tag = this.#stmtTag;
    const tables = user === null ? this.tables : this.#userTables;
    let rev, objects, receiptRows, metaRows, journal, snaps, scalars, collections;
    try {
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      await marquerCorrelationPg(client);
      const revQuery = {
        name: `${tag}_rp_rev`,
        text: 'SELECT revision, updated_at, journal_from FROM "M_partitions" WHERE user_id = $1',
        values: [key],
      };
      collections = Object.fromEntries([...this.tables.keys()].map((c) => [c, {}]));
      if (user === null) {
        // La révision d'abord : l'instantané est pris à la première requête, toutes les suivantes le voient.
        rev = await client.query(revQuery);
        if (this.afterRevisionRead) await this.afterRevisionRead(key);
        objects = this.#sqlReadSysObjects
          ? await client.query({ name: `${tag}_rp_sobj`, text: this.#sqlReadSysObjects })
          : { rows: [] };
        receiptRows = null;
        metaRows = null;
        journal = await client.query({ name: `${tag}_rp_sjrn`, text: this.#sqlReadSysJournal });
        snaps = { rows: [] };
        scalars = key === SYSTEM_PARTITION ? await client.query('SELECT key, value FROM "M_store"') : { rows: [] };
      } else {
        // Une requête à la fois : `pg` met de toute façon en file celles d'une même connexion (interdit dès pg 9).
        rev = await client.query(revQuery);
        if (this.afterRevisionRead) await this.afterRevisionRead(key);
        objects = this.#sqlReadUserObjects
          ? await client.query({ name: `${tag}_rp_uobj`, text: this.#sqlReadUserObjects, values: [user] })
          : { rows: [] };
        const rWin = receiptWindow();
        receiptRows = (this.#sqlReadUserReceipts && (allReceipts || rWin > 0))
          ? await client.query({ name: `${tag}_rp_urcp`, text: this.#sqlReadUserReceipts, values: [user, allReceipts ? null : rWin] })
          : { rows: [] };
        metaRows = await client.query({ name: `${tag}_rp_umeta`, text: this.#sqlReadUserMeta, values: [user] });
        journal = await client.query({ name: `${tag}_rp_ujrn`, text: this.#sqlReadUserJournal, values: [user] });
        snaps = await client.query({ name: `${tag}_rp_usnp`, text: this.#sqlReadUserSnaps, values: [user] });
        scalars = { rows: [] };
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
    const metaMap = metaRows?.rows?.length
      ? new Map(metaRows.rows.map((m) => [`${m.table_name}\0${m.object_id}`, m]))
      : null;
    if (metaMap) {
      for (const r of objects.rows) {
        const tbl = tables.get(r.c);
        const m = metaMap.get(`${tbl}\0${r.id}`);
        if (m) {
          r.null_fields = m.null_fields ?? [];
          if (m.provenance !== null && m.provenance !== undefined) r.fields.provenance = m.provenance;
          if (m.lastChange !== null && m.lastChange !== undefined) r.fields.lastChange = m.lastChange;
        } else {
          r.null_fields = [];
        }
        (collections[r.c] ??= {})[r.id] = decodePayload(r, schemas.get(tbl));
      }
    } else {
      for (const r of objects.rows) {
        if (r.null_fields === undefined) r.null_fields = [];
        (collections[r.c] ??= {})[r.id] = decodePayload(r, schemas.get(tables.get(r.c)));
      }
    }
    if (receiptRows?.rows?.length) {
      const rcpTable = this.tables.get('creationRequests');
      const rcpSchema = schemas.get(rcpTable);
      // Restaure l'ordre chronologique ascendant (`ord` croissant) sur la fenêtre récente.
      for (let i = receiptRows.rows.length - 1; i >= 0; i -= 1) {
        const r = receiptRows.rows[i];
        const m = metaMap?.get(`${rcpTable}\0${r.id}`);
        if (m) {
          r.null_fields = m.null_fields ?? [];
          if (m.provenance !== null && m.provenance !== undefined) r.fields.provenance = m.provenance;
          if (m.lastChange !== null && m.lastChange !== undefined) r.fields.lastChange = m.lastChange;
        } else {
          r.null_fields = [];
        }
        (collections.creationRequests ??= {})[r.id] = decodePayload(r, rcpSchema);
      }
    }
    const snapshots = Object.fromEntries((snaps?.rows ?? []).map((r) => [r.id, {
      id: r.id, userId: r.user_id, scope: r.scope, entityId: r.entity_id,
      frozenAt: r.frozen_at, payload: r.payload ?? {}, items: r.items ?? [],
    }]));
    const sc = {};
    for (const r of scalars.rows) if (!r.key.startsWith('@') && !PARTITION_SCALARS.has(r.key)) sc[r.key] = JSON.parse(r.value);
    const p = rev.rows[0];
    return { key, revision: p ? Number(p.revision) : null, updatedAt: p?.updated_at ?? null, scalars: sc, collections, snapshots, journal: journal.rows.map((r) => journalEntry(decodePayload(r, schemas.get('M_journal')), r.seq)) };
  }

  #fromAvecMeta(table) {
    return `${this.#tableRef(table)} t LEFT JOIN "M_object_meta" m ON m.table_name = ${pgText(table)} AND m.object_id = t.id`;
  }

  async #ecrireMetaEtDetails(client, table, user, fields) {
    if (fields.metaUpserts.length) {
      await client.query(`INSERT INTO "M_object_meta" (table_name, object_id, user_id, provenance, "lastChange", null_fields)
        SELECT $1, m.id, $2, m.provenance, m."lastChange", m.null_fields
        FROM jsonb_to_recordset($3::jsonb) AS m(id text, provenance jsonb, "lastChange" jsonb, null_fields text[])
        ON CONFLICT (table_name, object_id) DO UPDATE
          SET user_id = excluded.user_id, provenance = excluded.provenance, "lastChange" = excluded."lastChange", null_fields = excluded.null_fields
          WHERE "M_object_meta".user_id IS DISTINCT FROM excluded.user_id
             OR "M_object_meta".provenance IS DISTINCT FROM excluded.provenance
             OR "M_object_meta"."lastChange" IS DISTINCT FROM excluded."lastChange"
             OR "M_object_meta".null_fields IS DISTINCT FROM excluded.null_fields`,
      [table, user, JSON.stringify(fields.metaUpserts)]);
    }
    if (fields.metaDeleteIds?.length) {
      await client.query('DELETE FROM "M_object_meta" WHERE table_name = $1 AND object_id = ANY($2::text[]) AND user_id IS NOT DISTINCT FROM $3', [table, fields.metaDeleteIds, user]);
    }
    for (const batch of fields.detailBatches) {
      await client.query(`CALL ${q(batch.writeProc)}($1::text[], $2::jsonb)`, [batch.ids, JSON.stringify(batch.values)]);
    }
  }

  async #fermerListener() {
    this.#listenConnected = false;
    if (this.#listenerTimer) { clearTimeout(this.#listenerTimer); this.#listenerTimer = null; }
    if (this.#listener) {
      const l = this.#listener;
      this.#listener = null;
      await l.end().catch(() => {});
    }
  }

  async #withPayload(table, fn) {
    const client = await this.pool.connect();
    try {
      return await fn(client, this.#schemas.get(table));
    } finally {
      client.release();
    }
  }

  async findObject(collection, id) {
    const table = this.#tableDe(collection);
    const client = await (this.#fastPool ?? this.pool).connect();
    try {
      const schema = this.#schemas.get(table);
      const { rows } = await client.query(`SELECT ${payloadProjection(schema)} FROM ${this.#fromAvecMeta(table)} WHERE t.id = $1`, [id]);
      return rows[0] ? decodePayload(rows[0], schema) : null;
    } finally {
      client.release();
    }
  }

  async findBy(collection, field, value) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(field)) throw new Error(`Champ de recherche invalide : ${field}`);
    const table = this.#tableDe(collection);
    return this.#withPayload(table, async (client, schema) => {
      const column = schema.fields.get(field);
      if (!column) return [];
      const from = this.#fromAvecMeta(table);
      if (column.stockage === 'constante') {
        if (value !== schema.kind) return [];
        const { rows } = await client.query(
          `SELECT ${payloadProjection(schema)} FROM ${from} WHERE NOT ('kind' = ANY(coalesce(m.null_fields, '{}'::text[]))) AND NOT ('!kind' = ANY(coalesce(m.null_fields, '{}'::text[]))) ORDER BY t.ord`,
        );
        return rows.map((r) => decodePayload(r, schema));
      }
      const expression = column.stockage === 'meta'
        ? lookupExpression(column, 'm')
        : (column.stockage === 'detail' && column.detail ? `(${q(column.detail.readFn)}(t.id) #>> '{}')` : lookupExpression(column, 't'));
      const { rows } = await client.query(`SELECT ${payloadProjection(schema)} FROM ${from} WHERE ${expression} = $1 ORDER BY t.ord`, [value]);
      return rows.map((r) => decodePayload(r, schema));
    });
  }

  /** Lit tous les objets d'une seule collection (évite les boucles N+1 de partitions complètes). */
  async findAll(collection) {
    const table = this.#tableDe(collection);
    return this.#withPayload(table, async (client, schema) => {
      const { rows } = await client.query(`SELECT ${payloadProjection(schema)} FROM ${this.#fromAvecMeta(table)} ORDER BY t.ord`);
      return rows.map((r) => decodePayload(r, schema));
    });
  }

  /**
   * Objets d'une collection lue à la demande, pour un user (`undefined` : tous), dans l'ordre de leur création.
   * `where` : champs dont la valeur est imposée ; `fields` : seuls champs rendus (avec l'identité de l'objet), pour ne
   * pas transporter un long contenu quand on n'en a pas besoin ; `limit` : nombre de lignes au plus.
   * @param {string} collection
   * @param {{ userId?: string, where?: Record<string, string>, fields?: string[] | null, limit?: number | null }} [options]
   */
  async findOnDemand(collection, { userId, where = {}, fields = null, limit = null } = {}) {
    const table = this.#tableDe(collection);
    return this.#withPayload(table, async (client, schema) => {
      const conditions = [];
      const values = [];
      if (userId !== undefined) { values.push(userId); conditions.push(`t.user_id = $${values.length}::text`); }
      for (const [field, value] of Object.entries(where)) {
        const column = schema.fields.get(field);
        if (field !== 'id' && (!column || ['constante', 'meta', 'detail'].includes(column.stockage))) throw new Error(`Champ de recherche invalide : ${collection}.${field}`);
        values.push(value);
        conditions.push(`${field === 'id' ? 't.id' : lookupExpression(column, 't')} = $${values.length}::text`);
      }
      const kept = fields && new Set(['id', 'kind', 'userId', 'revision', ...fields]);
      const read = kept ? { ...schema, fields: new Map([...schema.fields].filter(([key]) => kept.has(key))) } : schema;
      if (limit !== null) values.push(limit);
      const { rows } = await client.query(`SELECT ${payloadProjection(read)} FROM ${this.#fromAvecMeta(table)}
        ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''} ORDER BY t.ord${limit !== null ? ` LIMIT $${values.length}::integer` : ''}`, values);
      return rows.map((r) => decodePayload(r, read));
    });
  }

  async directory() {
    return this.findAll('users');
  }

  async counts() {
    const entries = [...this.tables.entries()];
    if (!entries.length) return {};
    const sql = entries
      .map(([c, t]) => `SELECT '${c.replaceAll("'", "''")}'::text AS c, COUNT(*)::bigint AS n FROM ${this.#tableRef(t)}`)
      .join(' UNION ALL ');
    const { rows } = await this.pool.query(sql);
    return Object.fromEntries(rows.map((r) => [r.c, Number(r.n)]));
  }

  /**
   * Chaque champ écrit doit avoir sa colonne installée (catalogue M_columns) :
   * sinon l'écriture est refusée avant d'avoir rien touché (le site ne crée jamais de colonne).
   */
  #verifierColonnes(changes) {
    const objectsByTable = new Map();
    const add = (table, object) => {
      if (!objectsByTable.has(table)) objectsByTable.set(table, []);
      objectsByTable.get(table).push(object);
    };
    for (const change of changes) {
      for (const [collection, , object] of change.upserts ?? []) add(this.#tableDe(collection), object);
      for (const entry of change.journal ?? []) add('M_journal', entry);
    }
    for (const [table, objects] of objectsByTable) {
      const manquants = missingColumns(this.#schemas.get(table), requiredFields(objects));
      if (manquants.length) {
        throw nonInstallee(`Champs sans colonne dans la base installée (${table}) : ${manquants.map((m) => m.champ).join(', ')}. Les déclarer dans le schéma (base-de-donnees/schema) et mettre la base à jour.`, { table, champs: manquants });
      }
    }
    return this.#schemas;
  }

  /** Les aperçus intermédiaires et l'écriture finale utilisent la même transaction. */
  async avecUniteSql(fn) {
    const travail = new UniteSql(this.pool);
    try {
      return await fn(travail);
    } finally {
      await travail.fermer();
    }
  }

  /** Lecture ciblée de lots sur la transaction REPEATABLE READ déjà ouverte (aucune écriture, aucun SAVEPOINT). */
  async lireLotsDansUnite(travail, userId, day, names) {
    if (!this.readScreens || !userId || userId === SYSTEM_PARTITION || !names?.length) return {};
    try {
      const client = await travail.ouvrir(false);
      for (const preparer of this.avantLectures) await preparer(client, userId, day, { noms: names, aLire: names, phase: 'read' });
      const lu = await lireLots(client, this.#lectures, userId, day, names, { mode: 'total' });
      return lu.lots;
    } catch (err) {
      // Un résultat du même profil se gardait au même instant (`apresLecture`, autre serveur) : la tentative se refait.
      if (CONFLITS_DE_CONCURRENCE.has(err.code)) throw conflict('Lecture refusée par la base (concurrence) : à refaire.', { cause: String(err.message) });
      throw err;
    }
  }

  /**
   * Changements de partitions en une transaction, tout ou rien, révisions attendues vérifiées.
   * `lots` (un jour) : APRÈS les écritures et AVANT le COMMIT, la base relit dans la même transaction les lots de
   * chaque profil écrit (lectures nommées : vues et procédures de calcul). Ce sont les chiffres de l'état écrit,
   * calculés par la base : la vue publiée après l'écriture les reçoit, sans calcul en JavaScript.
   * `apercu: true` : même écriture, mêmes lots relus, puis ROLLBACK — rien n'est enregistré (aperçu d'une saisie,
   * chiffres d'un brouillon de commande). `noms` restreint les lectures exécutées (ex. un seul lot demandé pendant
   * un brouillon au lieu des 39). Rend `{ lots: Map<profil, lots> }`.
   * @param {any[]} changes
   * @param {any} catalog
   * @param {{ lots?: string, apercu?: boolean, noms?: string[] | null, travail?: UniteSql, revisionSysteme?: number | null }} [options]
   */
  async commit(changes, catalog, { lots, apercu = false, noms = null, travail, revisionSysteme } = {}) {
    // Ordre déterministe des partitions : évite les interblocages (deadlocks) lors de commits multi-partitions.
    const ordered = [...changes].sort((a, b) => a.key.localeCompare(b.key));
    const unite = travail ?? new UniteSql(this.pool);
    try {
      const schemas = this.#verifierColonnes(ordered);
      const client = await unite.ouvrir(apercu);
      // L'écriture de la partition système contrôle déjà sa propre révision.
      // Sinon le verrou partagé interdit le changement des réglages en cours de publication.
      if (revisionSysteme != null && !ordered.some(c => c.key === SYSTEM_PARTITION)) {
        const systeme = await client.query('SELECT 1 FROM "M_partitions" WHERE user_id=$1 AND revision=$2 FOR SHARE',
          [SYSTEM_PARTITION, revisionSysteme]);
        if (!systeme.rowCount) throw conflict('Les réglages ont changé pendant la commande.', { partition: SYSTEM_PARTITION });
      }
      for (const change of ordered) {
        const user = userParam(change.key);
        if (change.expected === null) {
          const done = await client.query('INSERT INTO "M_partitions" (user_id, revision, updated_at) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO NOTHING', [change.key, change.revision, change.updatedAt]);
          if (done.rowCount !== 1) throw conflict('Une partition nouvelle existe déjà : écriture refusée.', { partition: change.key });
        } else {
          const done = await client.query('UPDATE "M_partitions" SET revision = $1, updated_at = $2 WHERE user_id = $3 AND revision = $4', [change.revision, change.updatedAt, change.key, change.expected]);
          if (done.rowCount !== 1) throw conflict('La partition a été modifiée par un autre écrivain : écriture refusée, rien n’est écrasé.', { partition: change.key });
        }
        for (const [k, value] of change.scalars ?? []) {
          if (value === undefined) await client.query('DELETE FROM "M_store" WHERE key = $1', [k]);
          else await client.query('INSERT INTO "M_store" (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [k, JSON.stringify(value)]);
        }
        // Écritures groupées : une requête par table et par nature (création, mise à jour, suppression), et une pour
        // le journal, au lieu d'une par objet. Le nombre de lignes touchées est vérifié comme avant, objet par objet.
        const byTable = new Map();
        const group = (collection) => {
          const table = this.#tableDe(collection);
          if (!byTable.has(table)) byTable.set(table, { collection, inserts: [], updates: [], deletes: [] });
          return byTable.get(table);
        };
        for (const [collection, id, object, isNew] of change.upserts ?? []) group(collection)[isNew ? 'inserts' : 'updates'].push([id, object]);
        for (const [collection, id] of change.deletes ?? []) group(collection).deletes.push(id);
        for (const [table, g] of byTable) {
          const schema = schemas.get(table);
          const tableSql = this.#tableRef(table);
          if (g.inserts.length) {
            const ids = g.inserts.map((x) => x[0]);
            const fields = payloadWrite(schema, g.inserts.map((x) => x[1]), ids, change.revision);
            const cols = fields.names.length ? `, ${fields.names.join(', ')}` : '';
            const sels = fields.select.length ? `, ${fields.select.join(', ')}` : '';
            const lateral = fields.record ? `CROSS JOIN LATERAL ${fields.record}` : '';
            const done = await client.query(`INSERT INTO ${tableSql} (id, user_id, revision${cols})
              SELECT v.id, $1, v.rev${sels}
              FROM unnest($2::text[], $3::bigint[], ARRAY(SELECT jsonb_array_elements($4::jsonb))) WITH ORDINALITY AS v(id, rev, payload, n)
              ${lateral} ORDER BY v.n
              ON CONFLICT (id) DO NOTHING RETURNING id`, [user, ids, fields.revisions, fields.values]);
            if (done.rowCount !== g.inserts.length) {
              const written = new Set(done.rows.map((r) => r.id));
              const id = g.inserts.find((x) => !written.has(x[0]))?.[0];
              throw conflict(`L'identifiant ${id} existe déjà dans « ${g.collection} » : écriture refusée.`, { partition: change.key, collection: g.collection, id });
            }
            await this.#ecrireMetaEtDetails(client, table, user, fields);
          }
          if (g.updates.length) {
            const ids = g.updates.map((x) => x[0]);
            const fields = payloadWrite(schema, g.updates.map((x) => x[1]), ids, change.revision, { isUpdate: true });
            const assignments = ['revision = v.rev', ...fields.names.map((name, i) => `${name} = ${fields.select[i]}`)];
            const lateral = fields.record ? `CROSS JOIN LATERAL ${fields.record}` : '';
            const done = await client.query(`UPDATE ${tableSql} AS t SET ${assignments.join(', ')}
              FROM unnest($1::text[], $2::bigint[], ARRAY(SELECT jsonb_array_elements($3::jsonb))) AS v(id, rev, payload)
              ${lateral} WHERE t.id = v.id AND t.user_id IS NOT DISTINCT FROM $4 RETURNING t.id`,
            [ids, fields.revisions, fields.values, user]);
            if (done.rowCount !== g.updates.length) {
              const written = new Set(done.rows.map((r) => r.id));
              const id = g.updates.find((x) => !written.has(x[0]))?.[0];
              throw conflict(`L'objet ${id} a disparu ou changé de partition : écriture refusée.`, { partition: change.key, collection: g.collection, id });
            }
            await this.#ecrireMetaEtDetails(client, table, user, fields);
          }
          if (g.deletes.length) {
            // Seules les lignes effectivement retirées de cette partition autorisent le retrait de leurs métadonnées.
            const retrait = await client.query(`WITH supprimes AS (
              DELETE FROM ${tableSql} WHERE id = ANY($1::text[]) AND user_id IS NOT DISTINCT FROM $2 RETURNING id
            ), nettoyage AS (
              DELETE FROM "M_object_meta" m USING supprimes s
              WHERE m.table_name = $3 AND m.object_id = s.id AND m.user_id IS NOT DISTINCT FROM $2
            ) SELECT count(*)::int AS n FROM supprimes`, [g.deletes, user, table]);
            if (retrait.rows[0].n !== g.deletes.length) {
              throw conflict('Un objet à supprimer a disparu ou changé de partition.', { partition: change.key, collection: g.collection });
            }
          }
        }
        for (const s of change.snapshots ?? []) {
          await client.query(
            'CALL "M_PROC_freeze_snapshot"($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::timestamptz)',
            [s.id, user ?? s.userId ?? '', s.scope, s.entityId, JSON.stringify(s.payload ?? {}), JSON.stringify(s.items ?? []), s.frozenAt ?? null],
          );
        }
        for (const derivee of this.ecrituresDerivees) {
          for (const { text, values } of derivee(change)) await client.query(text, values);
        }
        if (change.journalReset) await client.query('UPDATE "M_partitions" SET journal_from = (SELECT COALESCE(MAX(seq), 0) FROM "M_journal") WHERE user_id = $1', [change.key]);
        const journal = change.journal ?? [];
        if (journal.length) {
          const fields = payloadWrite(schemas.get('M_journal'), journal);
          const inserted = await client.query(`INSERT INTO "M_journal" (at, command, user_id, outcome, ${fields.names.join(', ')})
            SELECT v.at, v.command, $1, v.outcome, ${fields.select.join(', ')}
            FROM unnest($2::text[], $3::text[], $4::text[], ARRAY(SELECT jsonb_array_elements($5::jsonb))) WITH ORDINALITY AS v(at, command, outcome, payload, n)
            CROSS JOIN LATERAL ${fields.record} ORDER BY v.n RETURNING seq`,
          [user, journal.map((e) => e?.at ?? null), journal.map((e) => e?.command ?? null), journal.map((e) => e?.outcome ?? null), fields.values]);
          // Le lot est inséré dans l'ordre de v.n. RETURNING ne garantit pas son ordre de restitution.
          const sequences = inserted.rows.map((row) => BigInt(row.seq)).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
          if (!apercu) journal.forEach((entry, i) => journalEntry(entry, sequences[i]));
        }
      }
      // Après écriture : prépare les moteurs autonomes branchés (ex. F_res_*) puis relit les lots demandés dans la transaction.
      const relus = new Map();
      const lancementsParUser = new Map();
      const aLire = noms ?? this.screenNames;
      if (!apercu && this.avantLectures.length) {
        const jourPreparation = lots || today();
        for (const change of ordered) {
          if (change.key === SYSTEM_PARTITION) continue;
          for (const preparer of this.avantLectures) await preparer(client, change.key, jourPreparation, { noms, aLire, phase: 'commit' });
        }
      }
      if (lots && this.readScreens) {
        for (const change of ordered) {
          if (change.key === SYSTEM_PARTITION) continue;
          if (apercu) {
            for (const preparer of this.avantLectures) await preparer(client, change.key, lots, { noms, aLire, phase: 'apercu' });
          }
          const lu = await lireLots(client, this.#lectures, change.key, lots, aLire);
          relus.set(change.key, lu.lots);
          if (lu.lancements.length) lancementsParUser.set(change.key, lu.lancements);
        }
      }
      if (apercu) {
        await unite.annulerApercu();
        return { lots: relus };
      }
      await unite.valider();
      for (const [userId, lancements] of lancementsParUser) apresLecture(this.pool, userId, lots, lancements, this.avantLectures);
      return { lots: relus };
    } catch (err) {
      if (err instanceof DomainError) throw err;
      if (err.code === '23514') fail('VALIDATION', 'Écriture refusée par une garantie de la base : valeur hors des règles du modèle.', { constraint: err.constraint });
      // Valeur qui ne correspond pas au type de sa colonne : date inexistante, horodatage illisible, centimes non entiers…
      if (TYPE_ERRORS.has(err.code)) fail('VALIDATION', 'Écriture refusée par la base : valeur qui ne correspond pas au type du champ.', { cause: String(err.message) });
      if (CONFLITS_DE_CONCURRENCE.has(err.code)) throw conflict('Écriture refusée par la base (contrainte ou concurrence) : rien n’est écrasé.', { cause: String(err.message) });
      throw err;
    } finally {
      if (!travail) await unite.fermer();
    }
  }

  /** Publie une annonce de changement aux autres instances connectées à la même base (LISTEN/NOTIFY). */
  async publishChange(change) {
    if (!this.pool || this.#closing) return;
    try {
      const payload = JSON.stringify(change);
      // Limite PostgreSQL pg_notify : 8 000 octets. En cas de dépassement exceptionnel, on réduit à l'enveloppe minimale.
      const safePayload = Buffer.byteLength(payload, 'utf8') <= 7500
        ? payload
        : JSON.stringify({ revision: change.revision ?? null, userId: change.userId ?? null, clientId: null, module: change.module ?? null, serverId: change.serverId ?? null });
      await (this.#fastPool ?? this.pool).query('SELECT pg_notify($1, $2)', [this.#notifyChannel, safePayload]);
    } catch (err) {
      if (!this.#closing) logEvent('warn', 'pg.notify.error', { channel: this.#notifyChannel, message: err instanceof Error ? err.message : String(err) });
    }
  }

  /** S'abonne aux annonces de changements des autres instances via une connexion dédiée LISTEN. */
  subscribeChanges(onChange) {
    this.#changeHandler = onChange;
    this.#listenAttempt = 0;
    const ready = this.#connectListener(false);
    const unsubscribe = async () => {
      if (this.#changeHandler === onChange) this.#changeHandler = null;
      await this.#fermerListener();
    };
    unsubscribe.ready = ready;
    return unsubscribe;
  }

  async #connectListener(isReconnect) {
    if (this.#closing || !this.#changeHandler || !this.#pg) return;
    const client = new this.#pg.Client({
      connectionString: this.#effectiveUrl(),
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      connectionTimeoutMillis: Number(process.env.SOCLE_PG_CONNECT_TIMEOUT_MS) || 10000,
    });
    this.#listener = client;
    client.on('notification', (msg) => {
      if (msg.channel !== this.#notifyChannel || !msg.payload) return;
      try { this.#changeHandler?.(JSON.parse(msg.payload)); } catch {}
    });
    client.on('error', () => this.#scheduleReconnect(client));
    client.on('end', () => this.#scheduleReconnect(client));
    try {
      await client.connect();
      if (this.#closing || this.#listener !== client) {
        await client.end().catch(() => {});
        return;
      }
      await client.query(`LISTEN ${q(this.#notifyChannel)}`);
      this.#listenConnected = true;
      this.#listenAttempt = 0;
      // Après une coupure temporaire du canal LISTEN, notifie les flux SSE locaux pour rattraper tout changement manqué.
      if (isReconnect) {
        this.#changeHandler?.({ revision: null, userId: null, clientId: null, module: 'resync', resync: true });
      }
    } catch {
      this.#scheduleReconnect(client);
    }
  }

  #scheduleReconnect(client) {
    if (this.#listener !== client) return;
    this.#listener = null;
    this.#listenConnected = false;
    client.end().catch(() => {});
    if (this.#closing || !this.#changeHandler) return;
    const attempt = this.#listenAttempt;
    this.#listenAttempt += 1;
    const delay = Math.min(30000, 500 * (2 ** Math.min(attempt, 6)));
    if (this.#listenerTimer) clearTimeout(this.#listenerTimer);
    this.#listenerTimer = setTimeout(() => {
      this.#listenerTimer = null;
      this.#connectListener(true);
    }, delay);
    this.#listenerTimer.unref?.();
  }

  async close() {
    this.#closing = true;
    this.#changeHandler = null;
    await this.#fermerListener();
    if (this.#fastPool) {
      await this.#fastPool.end().catch(() => {});
      this.#fastPool = null;
    }
    if (this.pool) {
      // Enregistrements des procédures lancés après une lecture : terminés avant de fermer la connexion.
      await Promise.allSettled([...enArrierePlan]);
      await this.pool.end().catch(() => {});
      this.pool = null;
    }
  }

  /** Lit en direct la table statique `M_interfaces` et l'éventuel paramètre `chub.interfaceActive` (< 1 ms). */
  async readChubInterfaces() {
    if (!this.pool) return null;
    const { rows: [r] } = await this.pool.query(`
      SELECT
        coalesce((SELECT jsonb_agg(jsonb_build_object(
          'id', i.id, 'code', i.code, 'libelle', i.libelle, 'role', i.role,
          'basePath', i."basePath", 'description', i.description,
          'actif', i.actif, 'parametres', i.parametres
        ) ORDER BY i.id) FROM "M_interfaces" i), '[]'::jsonb) AS interfaces,
        (SELECT p.value FROM "REG_parameters" p WHERE p.key = 'chub.interfaceActive' AND NOT p."isDefault" LIMIT 1) AS param_value
    `);
    return {
      interfaces: Array.isArray(r?.interfaces) ? r.interfaces : [],
      paramValue: r?.param_value ?? undefined,
    };
  }

  /** Les applications connues de la base : signatures, groupes et profils de service (lecture d'un seul tenant). */
  async readApplications() {
    if (!this.pool) return null;
    const { rows: [r] } = await this.pool.query(`
      SELECT
        coalesce((SELECT jsonb_agg(jsonb_build_object(
          'signature', s.signature, 'appId', s."appId", 'libelle', s.libelle, 'niveau', s.niveau, 'actif', s.actif
        ) ORDER BY s."appId") FROM "M_app_signatures" s), '[]'::jsonb) AS signatures,
        coalesce((SELECT jsonb_agg(jsonb_build_object(
          'id', g.id, 'libelle', g.libelle, 'description', g.description, 'actif', g.actif
        ) ORDER BY g.id) FROM "M_app_groups" g), '[]'::jsonb) AS groupes,
        coalesce((SELECT jsonb_agg(jsonb_build_object(
          'groupId', m."groupId", 'appId', m."appId"
        ) ORDER BY m."groupId", m."appId") FROM "M_app_group_members" m), '[]'::jsonb) AS membres,
        coalesce((SELECT jsonb_agg(jsonb_build_object(
          'appId', p."appId", 'moduleId', p."moduleId", 'paramKey', p."paramKey", 'value', p.value,
          'isDefault', p."isDefault", 'revision', p.revision, 'note', p.note, 'updatedAt', p."updatedAt"
        ) ORDER BY p."appId", p."moduleId", p."paramKey") FROM "M_app_module_params" p), '[]'::jsonb) AS parametres
    `);
    return r;
  }

  /** Synchronise `M_interfaces.actif` de façon atomique via `M_PROC_activate_interface(p_id)` (NULL = réinitialisation). */
  async syncChubInterfaceActive(interfaceId) {
    if (!this.pool) return;
    const val = Number.isInteger(interfaceId) ? interfaceId : null;
    await this.pool.query('CALL "M_PROC_activate_interface"($1::integer)', [val]);
  }

  describe() {
    const schemasSecondaires = [...new Set([...this.#tableSchemas.values()].filter((s) => s && s !== this.#defaultSchema))];
    return {
      id: SgbdEngine.id, label: SgbdEngine.label, coded: true,
      schema: this.#defaultSchema,
      ...(schemasSecondaires.length ? { schemasSecondaires } : {}),
      url: this.url ? this.url.replace(/\/\/[^@/]*@/, '//***@') : null,
      sections: Object.fromEntries(Object.entries(SECTIONS).map(([prefix, s]) => [prefix, s.label])),
      files: Object.fromEntries(this.tables),
    };
  }
}

/** Littéral SQL d'un nom de collection ou de table (identifiants alphanumériques et tirets bas seulement). */
function pgText(value) {
  if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(value)) throw new Error(`Identifiant SQL inattendu : ${value}`);
  return `'${value}'`;
}
