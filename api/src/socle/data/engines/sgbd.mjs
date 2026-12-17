// P5 · Données gérées — couche de STOCKAGE, moteur « sgbd » : PostgreSQL, données PARTITIONNÉES PAR USER.
// Le moteur d'un site en ligne : plusieurs serveurs sur une même base, une connexion partagée par requête (pool).
// Le seul moteur du socle. Ses garanties :
// - une table par collection, rangée par section du site (tables.mjs) : `id`, `user_id` (sa partition), `revision`,
//   `ord` (ordre d’écriture) et une colonne SQL par champ métier ;
// - PARAM_partitions : révision de chaque partition ; une écriture vérifie la révision attendue de chaque partition
//   qu'elle touche, dans une transaction (UPDATE … WHERE revision = attendue) : écrite ailleurs entre-temps →
//   PERSISTENCE_CONFLICT, la couche de gestion relit et rejoue ; rien n'est jamais écrasé ;
// - une partition se lit en un seul aller-retour (UNION ALL de ses tables).
// Connexion : `SOCLE_PG_URL` (ex. postgres://user@host:5432/base), ou l'adresse d'une base d'essai (base-essai.mjs).
import { restoreScalars } from './pg-scalars.mjs';
import { apresLecture, enArrierePlan, installScreens, lireLots, readScreens, screenNames } from './pg-screens.mjs';
import { renommerTablesTechniquesPg } from './tables-techniques.mjs';
import { journalEntry } from '../journal.mjs';
import { DomainError, fail } from '../../errors.mjs';
import { logEvent } from '../../logger.mjs';
import { JOURNAL_WINDOW, q, relocationsOf, SECTIONS, SYSTEM_PARTITION, sectionPrefixOfTable, tableOf } from './tables.mjs';
import {
  bumpSchemaVersion, decodePayload, ensurePayloadColumns, hasLegacyDataColumn, isCatalogSynced, loadCatalogSchemas,
  lockPayload, lockPayloadSnapshot, lookupExpression, migratePayloadColumns, needsColumns, NULL_FIELDS,
  columnsToType, obsoleteTables, retiredColumns, retirerChampsVides, retirerDataObsolete, typerColonnes,
  PAYLOAD_CATALOG_DDL, payloadProjection, payloadSchemas, payloadWrite, readSchemaVersion, requiredFields,
  syncPayloadCatalog, unlockPayloadSnapshot,
} from './pg-payload.mjs';
import { CHAMPS_RETIRES, declaredChecksOf, declaredColumnsOf, declaredIndexesOf, isSystemOnlyCollection } from './pg-schema.mjs';

const PARTITION_SCALARS = new Set(['revision', 'updatedAt']);
const conflict = (message, details) => new DomainError('PERSISTENCE_CONFLICT', message, details);
const userParam = (key) => (key === SYSTEM_PARTITION ? null : key);

const BASE_SCHEMA = `
  CREATE TABLE IF NOT EXISTS "PARAM_store" (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS "PARAM_tables" (collection TEXT PRIMARY KEY, table_name TEXT NOT NULL UNIQUE, section TEXT NOT NULL, space TEXT, ord BIGSERIAL);
  CREATE TABLE IF NOT EXISTS "PARAM_journal" (seq BIGSERIAL PRIMARY KEY, at TEXT, command TEXT, user_id TEXT, outcome TEXT, ${q(NULL_FIELDS)} text[] NOT NULL DEFAULT '{}');
  CREATE INDEX IF NOT EXISTS "PARAM_journal_user" ON "PARAM_journal" (user_id, seq);
  CREATE TABLE IF NOT EXISTS "PARAM_limites" (id BIGSERIAL PRIMARY KEY, key TEXT NOT NULL, at BIGINT NOT NULL);
  CREATE INDEX IF NOT EXISTS "PARAM_limites_key" ON "PARAM_limites" (key, at);
  CREATE INDEX IF NOT EXISTS "PARAM_limites_at" ON "PARAM_limites" (at);
  CREATE TABLE IF NOT EXISTS "PARAM_partitions" (user_id TEXT PRIMARY KEY, revision BIGINT NOT NULL, updated_at TEXT, journal_from BIGINT NOT NULL DEFAULT 0, ord BIGSERIAL);
  ${PAYLOAD_CATALOG_DDL}
`;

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

/** Tables du schéma sans clé primaire (aucune ne doit l'être). */
async function tablesSansClePrimaire(client) {
  const { rows } = await client.query(`SELECT c.relname AS table_name,
      EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'id' AND NOT a.attisdropped) AS a_id
    FROM pg_class c
    WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind = 'r'
      AND NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conrelid = c.oid AND k.contype = 'p')
    ORDER BY 1`);
  return rows.map((r) => ({ table: r.table_name, aId: r.a_id }));
}

export class SgbdEngine {
  static id = 'sgbd';
  static label = 'PostgreSQL (serveur de base de données, plusieurs serveurs, partitions par user)';
  static coded = true;

  #pg = null;
  #listener = null;
  #listenerTimer = null;
  #closing = false;
  #changeHandler = null;
  #notifyChannel = 'rjs_changes';
  #schemaVersion = 0;
  #schemas = new Map();
  #reconciled = new Set();
  #poolErrors = 0;
  #listenConnected = false;
  #listenAttempt = 0;

  poolStats() {
    return {
      total: this.pool?.totalCount ?? 0,
      idle: this.pool?.idleCount ?? 0,
      waiting: this.pool?.waitingCount ?? 0,
      errors: this.#poolErrors,
      listenConnected: this.#listenConnected,
      schemaVersion: this.#schemaVersion,
    };
  }

  constructor({ url = process.env.SOCLE_PG_URL } = {}) {
    this.url = url;
    this.pool = null;
    this.tables = new Map();
    this.relocated = null;
    /** Tests seulement : appelé entre la lecture de la révision et celle des objets d'une partition. */
    this.afterRevisionRead = /** @type {null | ((key: string) => Promise<void>)} */ (null);
  }

  /** Compteurs d'échecs de connexion partagés par tous les serveurs (voir createThrottle, socle/auth.mjs). */
  throttleStore() {
    return {
      count: async (key, since) => Number((await this.pool.query('SELECT COUNT(*) AS n FROM "PARAM_limites" WHERE key = $1 AND at > $2', [key, since])).rows[0].n),
      add: async (keys, now, since) => {
        await this.pool.query('INSERT INTO "PARAM_limites" (key, at) SELECT k, $2 FROM unnest($1::text[]) AS k', [keys, now]);
        await this.pool.query('DELETE FROM "PARAM_limites" WHERE at <= $1', [since]);
      },
      clear: async (keys) => { await this.pool.query('DELETE FROM "PARAM_limites" WHERE key = ANY($1::text[])', [keys]); },
    };
  }

  /** Base joignable ? (point de santé) */
  async ping() { await this.pool.query('SELECT 1'); }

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
    this.#reconciled.clear();
    this.pool = new pg.Pool({
      connectionString: this.url,
      types: typeParsers(pg),
      max: Number(process.env.SOCLE_PG_POOL) || 10,
      connectionTimeoutMillis: Number(process.env.SOCLE_PG_CONNECT_TIMEOUT_MS) || 10000,
      idleTimeoutMillis: Number(process.env.SOCLE_PG_IDLE_TIMEOUT_MS) || 30000,
      statement_timeout: Number(process.env.SOCLE_PG_STATEMENT_TIMEOUT_MS) || 30000,
    });
    // Empêche tout crash non géré du processus Node lorsqu'une connexion inactive du pool est coupée par PG/réseau.
    this.pool.on('error', (err) => {
      this.#poolErrors += 1;
      if (!this.#closing) logEvent('error', 'pg.pool.error', { message: err?.message ?? String(err) });
    });
    try {
      await this.#ensureBaseSchema();
      const schema = (await this.pool.query('SELECT current_schema() AS schema')).rows[0]?.schema || 'public';
      this.#notifyChannel = `rjs_changes_${schema.replace(/[^a-zA-Z0-9_]/g, '_')}`.slice(0, 63);
      await this.#loadTables();
      if (relocationsOf(this.tables).length) await this.#relocate();
      await this.#migratePayloads();
      await this.#syncAndCacheSchemas();
    } catch (err) {
      if (err instanceof DomainError) { await this.close(); throw err; }
      await this.close();
      throw new DomainError('DATA_ENGINE_UNAVAILABLE', `Moteur PostgreSQL injoignable : ${err.message}`, { principle: 'P5', engine: SgbdEngine.id });
    }
  }

  /**
   * Crée le schéma technique de base une seule fois par schéma PG.
   * Chemin rapide zéro-verrou sur démarrage chaud ; verrou consultatif en transaction sur démarrage froid
   * pour éviter toute course PostgreSQL (`23505` sur `pg_type_typname_nsp_index`) quand 2 instances démarrent ensemble.
   */
  async #ensureBaseSchema() {
    const { rows } = await this.pool.query(
      `SELECT COUNT(*)::int AS n FROM pg_tables WHERE schemaname = current_schema() AND tablename = ANY($1::text[])`,
      [['PARAM_store', 'PARAM_tables', 'PARAM_journal', 'PARAM_limites', 'PARAM_partitions', 'PARAM_colonnes']],
    );
    if (rows[0]?.n === 6) return;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SET LOCAL lock_timeout = '10s'");
      await client.query("SELECT pg_advisory_xact_lock(hashtext('rjs_base_schema_' || current_schema()))");
      // Tables techniques encore sous leur ancien nom (SY_…) : renommées en PARAM_… avant de créer le schéma de base.
      const renommees = await renommerTablesTechniquesPg(client);
      if (renommees.length) logEvent('info', 'pg.tables_techniques.renommees', { tables: renommees });
      await client.query(BASE_SCHEMA);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async #migratePayloads() {
    const client = await this.pool.connect();
    try {
      // Chemin rapide zéro-verrou : si aucune table n'a de colonne legacy `data`, inutile de poser un verrou global.
      const legacy = await hasLegacyDataColumn(client);
      const retires = Object.fromEntries(Object.entries(CHAMPS_RETIRES).map(([collection, fields]) => [tableOf(collection), fields]));
      const sansCle = await tablesSansClePrimaire(client);
      if (!legacy && !(await obsoleteTables(client)).length && !(await retiredColumns(client, retires)).length
        && !columnsToType(await loadCatalogSchemas(client)).length && !sansCle.length) return;
      await client.query('BEGIN');
      await client.query("SET LOCAL lock_timeout = '10s'");
      if (legacy) await migratePayloadColumns(client, { retire: true });
      // Archive des premières bascules : supprimée table par table une fois vérifiée contre les colonnes métier.
      for (const r of await retirerDataObsolete(client)) {
        logEvent(r.dropped ? 'info' : 'warn', r.dropped ? 'pg.data_obsolete.supprimee' : 'pg.data_obsolete.gardee', r);
      }
      // Doublons retirés du modèle : colonne supprimée quand elle est vide.
      for (const r of await retirerChampsVides(client, retires)) {
        logEvent(r.dropped ? 'info' : 'warn', r.dropped ? 'pg.champ_retire.supprime' : 'pg.champ_retire.garde', r);
      }
      // Une clé primaire sur chaque table : identifiant technique pour les tables qui n'en ont pas (compteurs).
      for (const { table, aId } of sansCle) {
        await client.query(aId ? `ALTER TABLE ${q(table)} ADD PRIMARY KEY (id)` : `ALTER TABLE ${q(table)} ADD COLUMN id BIGSERIAL PRIMARY KEY`);
      }
      // Types métier : jours en date, horodatages en timestamptz, centimes et révisions en bigint.
      const types = await typerColonnes(client);
      if (types.length) logEvent('info', 'pg.types.convertis', { colonnes: types.length });
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async #syncAndCacheSchemas() {
    const client = await this.pool.connect();
    try {
      // Zéro-downtime au redémarrage / scale-out : lecture seule sans verrou exclusif si le catalogue est déjà synchronisé.
      if (await isCatalogSynced(client)) {
        const version = await readSchemaVersion(client);
        const schemas = await loadCatalogSchemas(client);
        this.#schemaVersion = version;
        this.#schemas = schemas;
        return;
      }
      await client.query('BEGIN');
      await client.query("SET LOCAL lock_timeout = '10s'");
      await lockPayload(client, true);
      const version = await syncPayloadCatalog(client);
      const schemas = await loadCatalogSchemas(client);
      await client.query('COMMIT');
      this.#schemaVersion = version;
      this.#schemas = schemas;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  /** Retourne les schémas demandés depuis le cache mémoire si la version SQL n'a pas changé, sinon recharge PARAM_colonnes et PARAM_tables. */
  async #getSchemas(client, tables) {
    const version = await readSchemaVersion(client);
    const missing = tables.some((t) => !this.#schemas.has(t));
    if (version !== this.#schemaVersion || missing) {
      const fresh = await loadCatalogSchemas(client);
      for (const t of tables) if (!fresh.has(t)) fresh.set(t, { names: new Set(), fields: new Map() });
      if (version !== this.#schemaVersion) {
        const { rows } = await client.query('SELECT collection, table_name FROM "PARAM_tables" ORDER BY ord');
        this.tables = new Map(rows.map((r) => [r.collection, r.table_name]));
      }
      this.#schemas = fresh;
      this.#schemaVersion = version;
    }
    return this.#schemas;
  }

  async #loadTables() {
    const { rows } = await this.pool.query('SELECT collection, table_name FROM "PARAM_tables" ORDER BY ord');
    this.tables = new Map(rows.map((r) => [r.collection, r.table_name]));
  }

  /**
   * Collections qui ont changé de section : table renommée (ex. SY_parameters → REG_parameters) et PARAM_tables mis à jour,
   * dans une transaction sous verrou (plusieurs serveurs peuvent ouvrir la base en même temps : le second ne trouve
   * plus rien à déplacer). Rien n'est copié ni effacé ; une table d'arrivée déjà présente arrête tout.
   */
  async #relocate() {
    const client = await this.pool.connect();
    const moved = [];
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext(current_schema() || ':PARAM_tables'))");
      const { rows } = await client.query('SELECT collection, table_name FROM "PARAM_tables" ORDER BY ord');
      for (const m of relocationsOf(new Map(rows.map((r) => [r.collection, r.table_name])))) {
        const { rows: found } = await client.query('SELECT to_regclass($1) AS t', [q(m.to)]);
        if (found[0].t) throw new DomainError('PERSISTENCE_UNAVAILABLE', `Déplacement de « ${m.collection} » : la table ${m.to} existe déjà. Rien n'a été déplacé.`, m);
        await client.query(`ALTER TABLE ${q(m.from)} RENAME TO ${q(m.to)}`);
        await client.query(`ALTER INDEX IF EXISTS ${q(m.from + '_user')} RENAME TO ${q(m.to + '_user')}`);
        await client.query('UPDATE "PARAM_tables" SET table_name = $1, section = $2 WHERE collection = $3', [m.to, m.section, m.collection]);
        await client.query('UPDATE "PARAM_colonnes" SET table_name = $1 WHERE table_name = $2', [m.to, m.from]);
        moved.push({ collection: m.collection, from: m.from, to: m.to });
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
    if (moved.length) this.relocated = { at: new Date().toISOString(), tables: moved };
    await this.#loadTables();
  }

  /**
   * Garanties (CHECK) à poser ou à valider sur une table : celles qui manquent, plus celles restées NOT VALID
   * (données anciennes fautives), qu'on retente à chaque ouverture. Vide quand tout est en place et validé.
   */
  async #checksToApply(db, collection, table, schema) {
    const expected = schema ? declaredChecksOf(collection, table, schema.fields) : [];
    if (!expected.length) return [];
    const { rows } = await db.query(`SELECT conname, convalidated FROM pg_constraint
      WHERE contype = 'c' AND conrelid = (quote_ident(current_schema()) || '.' || quote_ident($1))::regclass`, [table]);
    const state = new Map(rows.map((r) => [r.conname, r.convalidated]));
    return expected.filter((c) => state.get(c.name) !== true).map((c) => ({ ...c, present: state.has(c.name) }));
  }

  /**
   * Pose chaque garantie NOT VALID (les écritures suivantes sont contrôlées), puis tente de la valider sur les
   * lignes existantes. Une donnée ancienne fautive laisse la garantie NOT VALID, visible dans forecast_garanties,
   * sans bloquer l'ouverture.
   */
  async #applyChecks(client, collection, table) {
    const schema = (await payloadSchemas(client, [table])).get(table);
    for (const check of await this.#checksToApply(client, collection, table, schema)) {
      if (!check.present) await client.query(`ALTER TABLE ${q(table)} ADD CONSTRAINT ${q(check.name)} CHECK (${check.condition}) NOT VALID`);
      await client.query('SAVEPOINT garantie');
      try {
        await client.query(`ALTER TABLE ${q(table)} VALIDATE CONSTRAINT ${q(check.name)}`);
        await client.query('RELEASE SAVEPOINT garantie');
      } catch (err) {
        if (err.code !== '23514') throw err;
        await client.query('ROLLBACK TO SAVEPOINT garantie');
      }
    }
  }

  /** Crée ou réconcilie la table d'une collection et provisionne ses colonnes/index déclarés (DEC-05 / REV-03). */
  async #ensureTable(collection, space) {
    if (this.tables.has(collection) && this.#reconciled.has(collection)) return this.tables.get(collection);
    const exists = this.tables.has(collection);
    const table = exists ? this.tables.get(collection) : tableOf(collection);
    const declaredCols = declaredColumnsOf(collection);
    const declaredIdxs = declaredIndexesOf(collection);
    for (const idx of declaredIdxs) if (!declaredCols.has(idx.field)) declaredCols.set(idx.field, idx.type ?? 'text');

    // Chemin rapide zéro-verrou sur table existante déjà conforme en colonnes et index.
    if (exists) {
      const cachedSchema = this.#schemas.get(table);
      const missingCol = declaredCols.size > 0 && (!cachedSchema || needsColumns(cachedSchema, declaredCols));
      let missingIdx = false;
      if (!missingCol && declaredIdxs.length) {
        const expectedNames = declaredIdxs.map((idx) => `${table}_${idx.field}`);
        const { rows } = await this.pool.query(
          'SELECT indexname FROM pg_indexes WHERE schemaname = current_schema() AND tablename = $1 AND indexname = ANY($2::text[])',
          [table, expectedNames],
        );
        const present = new Set(rows.map((r) => r.indexname));
        missingIdx = expectedNames.some((n) => !present.has(n));
      }
      const missingCheck = !missingCol && !missingIdx && await this.#checksToApply(this.pool, collection, table, cachedSchema);
      if (!missingCol && !missingIdx && !missingCheck) {
        this.#reconciled.add(collection);
        return table;
      }
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SET LOCAL lock_timeout = '10s'");
      await lockPayload(client, true);
      if (!exists) {
        await client.query(`CREATE TABLE IF NOT EXISTS ${q(table)} (id TEXT PRIMARY KEY, user_id TEXT, revision BIGINT NOT NULL, ord BIGSERIAL, ${q(NULL_FIELDS)} text[] NOT NULL DEFAULT '{}');
          CREATE INDEX IF NOT EXISTS ${q(table + '_user')} ON ${q(table)} (user_id, ord);`);
      }
      let changed = false;
      if (declaredCols.size || declaredIdxs.length) {
        const schema = (await payloadSchemas(client, [table])).get(table);
        if (await ensurePayloadColumns(client, table, schema, declaredCols)) changed = true;
        for (const idx of declaredIdxs) {
          const col = schema.fields.get(idx.field);
          if (col) await client.query(`CREATE ${idx.unique ? 'UNIQUE ' : ''}INDEX IF NOT EXISTS ${q(`${table}_${idx.field}`)} ON ${q(table)} (${idx.parUtilisateur ? 'user_id, ' : ''}${lookupExpression(col)})`);
        }
      }
      await this.#applyChecks(client, collection, table);
      if (!exists) {
        await client.query('INSERT INTO "PARAM_tables" (collection, table_name, section, space) VALUES ($1, $2, $3, $4) ON CONFLICT (collection) DO NOTHING',
          [collection, table, sectionPrefixOfTable(table), space ?? null]);
      }
      if (changed || !exists) await bumpSchemaVersion(client);
      const version = await readSchemaVersion(client);
      const fresh = await loadCatalogSchemas(client);
      if (!fresh.has(table)) fresh.set(table, { names: new Set(), fields: new Map() });
      await client.query('COMMIT');
      this.#schemas = fresh;
      this.#schemaVersion = version;
      this.#reconciled.add(collection);
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
    if (!exists) await this.#loadTables();
    return this.tables.get(collection);
  }

  async ensureTables(collections, catalog) {
    for (const c of collections) await this.#ensureTable(c, catalog?.spaceOf?.(c));
    await restoreScalars(this.pool, this.tables, this.#schemas);
    if (await installScreens(this.pool, this.tables)) {
      this.screenNames = screenNames;
      this.readScreens = (userId, revision, day, names) => readScreens(this.pool, userId, revision, day, names);
    }
  }

  async meta() {
    const { rows } = await this.pool.query(`
      SELECT
        (SELECT value FROM "PARAM_store" WHERE key = 'schemaVersion') AS version,
        NOT EXISTS (SELECT 1 FROM "PARAM_partitions" LIMIT 1) AS empty
    `);
    const row = rows[0] ?? { version: null, empty: true };
    return { schemaVersion: row.version ? JSON.parse(row.version) : null, empty: Boolean(row.empty) };
  }

  async revisions(keys) {
    const { rows } = await this.pool.query('SELECT user_id, revision, updated_at FROM "PARAM_partitions" WHERE user_id = ANY($1)', [keys]);
    const found = new Map(rows.map((r) => [r.user_id, { revision: Number(r.revision), updatedAt: r.updated_at }]));
    return new Map(keys.map((k) => [k, found.get(k) ?? null]));
  }

  async allRevisions() {
    const { rows } = await this.pool.query('SELECT user_id, revision, updated_at FROM "PARAM_partitions" ORDER BY ord');
    return new Map(rows.map((r) => [r.user_id, { revision: Number(r.revision), updatedAt: r.updated_at }]));
  }

  /**
   * Une partition lue d'un seul instantané : objets, révision et fin du journal dans UNE transaction en lecture seule
   * (REPEATABLE READ) sur UNE connexion. Sans cela, une écriture d'un autre serveur entre deux requêtes donnerait des
   * objets anciens sous une révision nouvelle : une écriture calculée dessus passerait le contrôle de révision et
   * écraserait l'autre sans erreur (faiblesse n° 2 du rapport « architecture et faiblesses »).
   */
  async readPartition(key) {
    const user = userParam(key);
    const where = user === null ? 'user_id IS NULL' : 'user_id = $1';
    const params = user === null ? [] : [user];
    const client = await this.pool.connect();
    let rev, objects, journal, scalars, schemas, tables, collections, locked;
    try {
      await lockPayloadSnapshot(client);
      locked = true;
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      // La révision d'abord : l'instantané est pris à la première requête, toutes les suivantes le voient.
      rev = await client.query('SELECT revision, updated_at, journal_from FROM "PARAM_partitions" WHERE user_id = $1', [key]);
      if (this.afterRevisionRead) await this.afterRevisionRead(key);
      // Rafraîchit PARAM_tables & PARAM_colonnes AVANT de construire le UNION ALL afin de voir toute table
      // créée entre-temps par une autre instance.
      schemas = await this.#getSchemas(client, [...this.tables.values(), 'PARAM_journal']);
      collections = Object.fromEntries([...this.tables.keys()].map((c) => [c, {}]));
      // Les tables catalogue (catalogue: true) et purement système (REG_*) ne portent jamais de lignes user.
      tables = new Map([...this.tables].filter(([c]) => user === null || !isSystemOnlyCollection(c)));
      const missingTables = [...tables.values()].filter((t) => !schemas.has(t));
      if (missingTables.length) schemas = await this.#getSchemas(client, [...tables.values(), 'PARAM_journal']);
      const union = [...tables].map(([c, t]) =>
        `SELECT ${pgText(c)} AS c, t.id, t.ord, ${payloadProjection(schemas.get(t))} FROM ${q(t)} t WHERE ${where}`).join(' UNION ALL ');
      objects = union ? await client.query(`SELECT c, id, fields, null_fields FROM (${union}) x ORDER BY c, ord`, params) : { rows: [] };
      journal = await client.query(`SELECT seq, fields, null_fields FROM (
        SELECT t.seq, ${payloadProjection(schemas.get('PARAM_journal'))} FROM "PARAM_journal" t WHERE ${where}
        AND seq > (SELECT COALESCE((SELECT journal_from FROM "PARAM_partitions" WHERE user_id = ${user === null ? "''" : '$1'}), 0))
        ORDER BY seq DESC LIMIT ${JOURNAL_WINDOW}) j ORDER BY seq`, params);
      scalars = key === SYSTEM_PARTITION ? await client.query('SELECT key, value FROM "PARAM_store"') : { rows: [] };
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      let unlockError;
      if (locked) await unlockPayloadSnapshot(client).catch((err) => { unlockError = err; });
      client.release(unlockError);
    }
    for (const r of objects.rows) (collections[r.c] ??= {})[r.id] = decodePayload(r, schemas.get(tables.get(r.c)));
    const sc = {};
    for (const r of scalars.rows) if (!r.key.startsWith('@') && !PARTITION_SCALARS.has(r.key)) sc[r.key] = JSON.parse(r.value);
    const p = rev.rows[0];
    return { key, revision: p ? Number(p.revision) : null, updatedAt: p?.updated_at ?? null, scalars: sc, collections, journal: journal.rows.map((r) => journalEntry(decodePayload(r, schemas.get('PARAM_journal')), r.seq)) };
  }

  async #withPayload(table, fn) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await lockPayload(client);
      const schema = (await this.#getSchemas(client, [table])).get(table);
      const result = await fn(client, schema);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async findObject(collection, id) {
    let table = this.tables.get(collection);
    if (!table) {
      await this.#loadTables();
      table = this.tables.get(collection);
    }
    if (!table) return null;
    return this.#withPayload(table, async (client, schema) => {
      const { rows } = await client.query(`SELECT ${payloadProjection(schema)} FROM ${q(table)} t WHERE id = $1`, [id]);
      return rows[0] ? decodePayload(rows[0], schema) : null;
    });
  }

  async findBy(collection, field, value) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(field)) throw new Error(`Champ de recherche invalide : ${field}`);
    const table = await this.#ensureTable(collection, null);
    return this.#withPayload(table, async (client, schema) => {
      const column = schema.fields.get(field);
      if (!column) return [];
      const expression = lookupExpression(column);
      const { rows } = await client.query(`SELECT ${payloadProjection(schema)} FROM ${q(table)} t WHERE ${expression} = $1 ORDER BY ord`, [value]);
      return rows.map((r) => decodePayload(r, schema));
    });
  }

  /** Lit tous les objets d'une seule collection (évite les boucles N+1 de partitions complètes). */
  async findAll(collection) {
    let table = this.tables.get(collection);
    if (!table) {
      await this.#loadTables();
      table = this.tables.get(collection);
    }
    if (!table) return [];
    return this.#withPayload(table, async (client, schema) => {
      const { rows } = await client.query(`SELECT ${payloadProjection(schema)} FROM ${q(table)} t ORDER BY ord`);
      return rows.map((r) => decodePayload(r, schema));
    });
  }

  async directory() {
    return this.findAll('users');
  }

  async counts() {
    const entries = [...this.tables.entries()];
    if (!entries.length) return {};
    const sql = entries
      .map(([c, t]) => `SELECT '${c.replaceAll("'", "''")}'::text AS c, COUNT(*)::bigint AS n FROM ${q(t)}`)
      .join(' UNION ALL ');
    const { rows } = await this.pool.query(sql);
    return Object.fromEntries(rows.map((r) => [r.c, Number(r.n)]));
  }

  async #beginWrite(client, changes) {
    const objectsByTable = new Map();
    const add = (table, object) => {
      if (!objectsByTable.has(table)) objectsByTable.set(table, []);
      objectsByTable.get(table).push(object);
    };
    for (const change of changes) {
      for (const [collection, , object] of change.upserts ?? []) add(this.tables.get(collection), object);
      for (const entry of change.journal ?? []) add('PARAM_journal', entry);
    }
    const required = new Map([...objectsByTable].map(([table, objects]) => [table, requiredFields(objects, table)]));
    const tables = [...required.keys()];
    await client.query('BEGIN');
    await lockPayload(client);
    let schemas = await this.#getSchemas(client, tables);
    let schemaBumped = null;
    let fullSchemas = null;
    if ([...required].some(([table, fields]) => needsColumns(schemas.get(table), fields))) {
      // Ne pas convertir un verrou partagé en verrou exclusif : deux serveurs pourraient se bloquer mutuellement.
      await client.query('ROLLBACK');
      await client.query('BEGIN');
      await client.query("SET LOCAL lock_timeout = '10s'");
      await lockPayload(client, true);
      schemas = await payloadSchemas(client, tables);
      let changed = false;
      for (const [table, fields] of required) {
        if (await ensurePayloadColumns(client, table, schemas.get(table), fields)) changed = true;
      }
      if (changed) {
        schemaBumped = await bumpSchemaVersion(client);
        // Recharge tout PARAM_colonnes pour éviter qu'une table modifiée entre-temps par une autre instance
        // ne reste figée sur une ancienne version dans le cache mémoire local (REV-03).
        fullSchemas = await loadCatalogSchemas(client);
        for (const [t, s] of schemas) if (!fullSchemas.has(t)) fullSchemas.set(t, s);
      }
    }
    return { schemas, schemaBumped, fullSchemas };
  }

  /**
   * Changements de partitions en une transaction, tout ou rien, révisions attendues vérifiées.
   * `lots` (un jour) : APRÈS les écritures et AVANT le COMMIT, la base relit dans la même transaction les lots de
   * chaque profil écrit (lectures nommées : vues et procédures de calcul). Ce sont les chiffres de l'état écrit,
   * calculés par la base : la vue publiée après l'écriture les reçoit, sans calcul en JavaScript.
   * `apercu: true` : même écriture, mêmes lots relus, puis ROLLBACK — rien n'est enregistré (aperçu d'une saisie,
   * chiffres d'un brouillon de commande). Rend `{ lots: Map<profil, lots> }`.
   * @param {{ lots?: string, apercu?: boolean }} [options]
   */
  async commit(changes, catalog, { lots, apercu = false } = {}) {
    // Ordre déterministe des partitions : évite les interblocages (deadlocks) lors de commits multi-partitions.
    const ordered = [...changes].sort((a, b) => a.key.localeCompare(b.key));
    for (const change of ordered) for (const [collection] of change.upserts ?? []) await this.#ensureTable(collection, catalog?.spaceOf?.(collection));
    const client = await this.pool.connect();
    try {
      const { schemas, schemaBumped, fullSchemas } = await this.#beginWrite(client, ordered);
      for (const change of ordered) {
        const user = userParam(change.key);
        if (change.expected === null) {
          const done = await client.query('INSERT INTO "PARAM_partitions" (user_id, revision, updated_at) VALUES ($1, $2, $3) ON CONFLICT (user_id) DO NOTHING', [change.key, change.revision, change.updatedAt]);
          if (done.rowCount !== 1) throw conflict('Une partition nouvelle existe déjà : écriture refusée.', { partition: change.key });
        } else {
          const done = await client.query('UPDATE "PARAM_partitions" SET revision = $1, updated_at = $2 WHERE user_id = $3 AND revision = $4', [change.revision, change.updatedAt, change.key, change.expected]);
          if (done.rowCount !== 1) throw conflict('La partition a été modifiée par un autre écrivain : écriture refusée, rien n’est écrasé.', { partition: change.key });
        }
        for (const [k, value] of change.scalars ?? []) {
          if (value === undefined) await client.query('DELETE FROM "PARAM_store" WHERE key = $1', [k]);
          else await client.query('INSERT INTO "PARAM_store" (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [k, JSON.stringify(value)]);
        }
        // Écritures groupées : une requête par table et par nature (création, mise à jour, suppression), et une pour
        // le journal, au lieu d'une par objet. Le nombre de lignes touchées est vérifié comme avant, objet par objet.
        const byTable = new Map();
        const group = (collection) => {
          const table = this.tables.get(collection);
          if (!byTable.has(table)) byTable.set(table, { collection, inserts: [], updates: [], deletes: [] });
          return byTable.get(table);
        };
        for (const [collection, id, object, isNew] of change.upserts ?? []) group(collection)[isNew ? 'inserts' : 'updates'].push([id, object]);
        for (const [collection, id] of change.deletes ?? []) if (this.tables.get(collection)) group(collection).deletes.push(id);
        for (const [table, g] of byTable) {
          if (g.inserts.length) {
            const fields = payloadWrite(schemas.get(table), g.inserts.map((x) => x[1]));
            const done = await client.query(`INSERT INTO ${q(table)} (id, user_id, revision, ${fields.names.join(', ')})
              SELECT v.id, $1, $2, ${fields.select.join(', ')}
              FROM unnest($3::text[], ARRAY(SELECT jsonb_array_elements($4::jsonb))) WITH ORDINALITY AS v(id, payload, n)
              CROSS JOIN LATERAL ${fields.record} ORDER BY v.n
              ON CONFLICT (id) DO NOTHING RETURNING id`, [user, change.revision, g.inserts.map((x) => x[0]), fields.values]);
            if (done.rowCount !== g.inserts.length) {
              const written = new Set(done.rows.map((r) => r.id));
              const id = g.inserts.find((x) => !written.has(x[0]))?.[0];
              throw conflict(`L'identifiant ${id} existe déjà dans « ${g.collection} » : écriture refusée.`, { partition: change.key, collection: g.collection, id });
            }
          }
          if (g.updates.length) {
            const fields = payloadWrite(schemas.get(table), g.updates.map((x) => x[1]));
            const assignments = fields.names.map((name, i) => `${name} = ${fields.select[i]}`);
            const done = await client.query(`UPDATE ${q(table)} AS t SET revision = $1, ${assignments.join(', ')}
              FROM unnest($2::text[], ARRAY(SELECT jsonb_array_elements($3::jsonb))) AS v(id, payload)
              CROSS JOIN LATERAL ${fields.record} WHERE t.id = v.id AND t.user_id IS NOT DISTINCT FROM $4 RETURNING t.id`,
            [change.revision, g.updates.map((x) => x[0]), fields.values, user]);
            if (done.rowCount !== g.updates.length) {
              const written = new Set(done.rows.map((r) => r.id));
              const id = g.updates.find((x) => !written.has(x[0]))?.[0];
              throw conflict(`L'objet ${id} a disparu ou changé de partition : écriture refusée.`, { partition: change.key, collection: g.collection, id });
            }
          }
          if (g.deletes.length) await client.query(`DELETE FROM ${q(table)} WHERE id = ANY($1::text[]) AND user_id IS NOT DISTINCT FROM $2`, [g.deletes, user]);
        }
        if (change.journalReset) await client.query('UPDATE "PARAM_partitions" SET journal_from = (SELECT COALESCE(MAX(seq), 0) FROM "PARAM_journal") WHERE user_id = $1', [change.key]);
        const journal = change.journal ?? [];
        if (journal.length) {
          const fields = payloadWrite(schemas.get('PARAM_journal'), journal);
          const inserted = await client.query(`INSERT INTO "PARAM_journal" (at, command, user_id, outcome, ${fields.names.join(', ')})
            SELECT v.at, v.command, $1, v.outcome, ${fields.select.join(', ')}
            FROM unnest($2::text[], $3::text[], $4::text[], ARRAY(SELECT jsonb_array_elements($5::jsonb))) WITH ORDINALITY AS v(at, command, outcome, payload, n)
            CROSS JOIN LATERAL ${fields.record} ORDER BY v.n RETURNING seq`,
          [user, journal.map((e) => e?.at ?? null), journal.map((e) => e?.command ?? null), journal.map((e) => e?.outcome ?? null), fields.values]);
          // Le lot est inséré dans l'ordre de v.n. RETURNING ne garantit pas son ordre de restitution.
          const sequences = inserted.rows.map((row) => BigInt(row.seq)).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
          if (!apercu) journal.forEach((entry, i) => journalEntry(entry, sequences[i]));
        }
      }
      // Après écriture : les lots des profils écrits, relus dans la transaction (voir l'en-tête).
      const relus = new Map();
      const lancements = [];
      if (lots && this.readScreens) {
        for (const change of ordered) {
          if (change.key === SYSTEM_PARTITION) continue;
          const lu = await lireLots(client, change.key, lots, this.screenNames);
          relus.set(change.key, lu.lots);
          for (const l of lu.lancements) lancements.push([change.key, l]);
        }
      }
      if (apercu) {
        await client.query('ROLLBACK');
        return { lots: relus };
      }
      await client.query('COMMIT');
      for (const [userId, l] of lancements) apresLecture(this.pool, userId, lots, [l]);
      if (schemaBumped !== null && fullSchemas) {
        this.#schemas = fullSchemas;
        this.#schemaVersion = schemaBumped;
      }
      return { lots: relus };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      if (err instanceof DomainError) throw err;
      if (err.code === '23514') fail('VALIDATION', 'Écriture refusée par une garantie de la base : valeur hors des règles du modèle.', { constraint: err.constraint });
      // Valeur qui ne correspond pas au type de sa colonne : date inexistante, horodatage illisible, centimes non entiers…
      if (TYPE_ERRORS.has(err.code)) fail('VALIDATION', 'Écriture refusée par la base : valeur qui ne correspond pas au type du champ.', { cause: String(err.message) });
      if (err.code === '23505' || err.code === '40001' || err.code === '40P01') throw conflict('Écriture refusée par la base (contrainte ou concurrence) : rien n’est écrasé.', { cause: String(err.message) });
      throw err;
    } finally {
      client.release();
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
      await this.pool.query('SELECT pg_notify($1, $2)', [this.#notifyChannel, safePayload]);
    } catch (err) {
      if (!this.#closing) logEvent('warn', 'pg.notify.error', { channel: this.#notifyChannel, message: err?.message ?? String(err) });
    }
  }

  /** S'abonne aux annonces de changements des autres instances via une connexion dédiée LISTEN. */
  subscribeChanges(onChange) {
    this.#changeHandler = onChange;
    this.#listenAttempt = 0;
    const ready = this.#connectListener(false);
    const unsubscribe = async () => {
      if (this.#changeHandler === onChange) this.#changeHandler = null;
      this.#listenConnected = false;
      if (this.#listenerTimer) { clearTimeout(this.#listenerTimer); this.#listenerTimer = null; }
      if (this.#listener) {
        const l = this.#listener;
        this.#listener = null;
        await l.end().catch(() => {});
      }
    };
    unsubscribe.ready = ready;
    return unsubscribe;
  }

  async #connectListener(isReconnect) {
    if (this.#closing || !this.#changeHandler || !this.#pg) return;
    const client = new this.#pg.Client({
      connectionString: this.url,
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
    this.#listenConnected = false;
    if (this.#listenerTimer) { clearTimeout(this.#listenerTimer); this.#listenerTimer = null; }
    if (this.#listener) {
      const l = this.#listener;
      this.#listener = null;
      await l.end().catch(() => {});
    }
    if (this.pool) {
      // Enregistrements des procédures lancés après une lecture : terminés avant de fermer la connexion.
      await Promise.allSettled([...enArrierePlan]);
      await this.pool.end().catch(() => {});
      this.pool = null;
    }
  }

  describe() {
    return {
      id: SgbdEngine.id, label: SgbdEngine.label, coded: true,
      url: this.url ? this.url.replace(/\/\/[^@/]*@/, '//***@') : null,
      sections: Object.fromEntries(Object.entries(SECTIONS).map(([prefix, s]) => [prefix, s.label])),
      files: Object.fromEntries(this.tables),
      ...(this.relocated ? { relocated: this.relocated } : {}),
    };
  }
}

/** Littéral SQL d'un nom de collection (lettres seulement : les collections sont déclarées par les modules). */
function pgText(value) {
  if (!/^[a-zA-Z]+$/.test(value)) throw new Error(`Nom de collection inattendu : ${value}`);
  return `'${value}'`;
}
