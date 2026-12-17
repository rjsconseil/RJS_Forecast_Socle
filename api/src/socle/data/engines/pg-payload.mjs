// Gestion des colonnes métier PostgreSQL (DEC-05) :
// - source de vérité durable dans la table technique "SY_payload_columns" (table_name, field_key, column_name, column_type) ;
// - commentaires SQL maintenus en parallèle pour la lisibilité dans DBeaver ;
// - version de schéma monotone "@payloadSchemaVersion" dans "SY_store" permettant un cache mémoire par instance
//   sans interroger pg_class/pg_attribute à chaque requête.
import { createHash } from 'node:crypto';
import { q } from './tables.mjs';
import { typeMetier } from './pg-schema.mjs';

export const NULL_FIELDS = '_forecast_json_nulls';
export const PAYLOAD_COLUMNS_TABLE = 'SY_payload_columns';
export const SCHEMA_VERSION_KEY = '@payloadSchemaVersion';
const RESERVED = new Set([NULL_FIELDS, 'data', 'ctid', 'tableoid', 'xmin', 'cmin', 'xmax', 'cmax']);
const COMMENT = 'RJS Forecast payload: ';
const LOCK = "hashtext(current_schema() || ':RJS Forecast payload columns')";
const TYPES = { string: 'text', number: 'numeric', boolean: 'boolean' };
const literal = (s) => "E'" + s.replaceAll('\\', '\\\\').replaceAll("'", "''") + "'";
const valueType = (value) => value === null ? null : (TYPES[typeof value] ?? 'jsonb');
// Type métier → type des valeurs JSON dont il précise le sens (une date reste écrite en texte par le code).
const PRECISE = Object.freeze({ date: 'text', timestamptz: 'text', bigint: 'numeric', integer: 'numeric' });
/** Une colonne de type `current` accepte des valeurs de type `wanted` sans conversion. */
export const compatible = (current, wanted) => !wanted || current === wanted || current === 'jsonb'
  || PRECISE[wanted] === current || PRECISE[current] === wanted;
const ISO_UTC = `'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'`;
/** Valeur d'une colonne telle que le code l'a écrite : un horodatage revient au format ISO de JavaScript (UTC). */
const columnValue = (expr, type) => type === 'timestamptz' ? `to_char(${expr} AT TIME ZONE 'UTC', ${ISO_UTC})` : expr;

export const PAYLOAD_CATALOG_DDL = `
  CREATE TABLE IF NOT EXISTS "SY_payload_columns" (
    table_name TEXT NOT NULL,
    field_key TEXT NOT NULL,
    column_name TEXT NOT NULL,
    column_type TEXT NOT NULL,
    PRIMARY KEY (table_name, field_key)
  );
`;

export const lockPayload = (client, exclusive = false) =>
  client.query(`SELECT pg_advisory_xact_lock${exclusive ? '' : '_shared'}(${LOCK})`);

// Le verrou de session précède l'instantané REPEATABLE READ, y compris si une migration est en cours.
export const lockPayloadSnapshot = (client) => client.query(`SELECT pg_advisory_lock_shared(${LOCK})`);
export const unlockPayloadSnapshot = (client) => client.query(`SELECT pg_advisory_unlock_shared(${LOCK})`);

export async function readSchemaVersion(client) {
  const { rows } = await client.query('SELECT value FROM "SY_store" WHERE key = $1', [SCHEMA_VERSION_KEY]);
  return rows[0] ? Number(rows[0].value) : 0;
}

export async function bumpSchemaVersion(client) {
  const { rows } = await client.query(
    `INSERT INTO "SY_store" (key, value) VALUES ($1, '1')
     ON CONFLICT (key) DO UPDATE SET value = ((("SY_store".value)::bigint) + 1)::text
     RETURNING value`,
    [SCHEMA_VERSION_KEY],
  );
  return Number(rows[0].value);
}

export async function hasLegacyDataColumn(client) {
  const { rows } = await client.query(`
    SELECT 1
    FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE c.relnamespace = current_schema()::regnamespace
      AND c.relname IN (SELECT table_name FROM "SY_tables" UNION SELECT 'SY_journal')
      AND a.attname = 'data' AND a.attnum > 0 AND NOT a.attisdropped
    LIMIT 1`);
  return rows.length > 0;
}

export async function isCatalogSynced(client) {
  const hasCatalog = (await client.query('SELECT to_regclass($1) AS t', [q(PAYLOAD_COLUMNS_TABLE)])).rows[0]?.t;
  if (!hasCatalog) return false;
  const version = await readSchemaVersion(client);
  if (version < 1) return false;
  // Vérifie sans verrou exclusif s'il reste des colonnes commentées absentes de SY_payload_columns.
  const { rows } = await client.query(`
    SELECT 1
    FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE c.relnamespace = current_schema()::regnamespace
      AND c.relname IN (SELECT table_name FROM "SY_tables" UNION SELECT 'SY_journal')
      AND a.attnum > 0 AND NOT a.attisdropped
      AND col_description(c.oid, a.attnum) LIKE 'RJS Forecast payload: %'
      AND NOT EXISTS (
        SELECT 1 FROM "SY_payload_columns" pc
        WHERE pc.table_name = c.relname AND pc.column_name = a.attname
      )
    LIMIT 1`);
  return rows.length === 0;
}

/**
 * Synchronise "SY_payload_columns" depuis les commentaires existants (compatibilité descendante avec les
 * bases déjà migrées) et initialise "@payloadSchemaVersion" dans "SY_store".
 */
export async function syncPayloadCatalog(client) {
  await client.query(PAYLOAD_CATALOG_DDL);
  const { rows: tbls } = await client.query(`
    SELECT table_name FROM "SY_tables"
    UNION SELECT 'SY_journal'
    ORDER BY 1`);
  const tables = tbls.map((r) => r.table_name);
  if (tables.length) {
    const physical = await payloadSchemas(client, tables);
    for (const [table, schema] of physical) {
      for (const [key, { col, type }] of schema.fields) {
        await client.query(
          `INSERT INTO "SY_payload_columns" (table_name, field_key, column_name, column_type)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (table_name, field_key) DO UPDATE SET column_name = excluded.column_name, column_type = excluded.column_type`,
          [table, key, col, type],
        );
      }
    }
  }
  await client.query(
    `INSERT INTO "SY_store" (key, value) VALUES ($1, '1') ON CONFLICT (key) DO NOTHING`,
    [SCHEMA_VERSION_KEY],
  );
  return readSchemaVersion(client);
}

/**
 * Lecture rapide du catalogue depuis "SY_payload_columns" (aucun accès à pg_class / pg_attribute).
 * Utilisée par le cache mémoire versionné du moteur « sgbd ».
 */
export async function loadCatalogSchemas(client, tables = null) {
  const { rows } = tables
    ? await client.query(
      'SELECT table_name, field_key, column_name, column_type FROM "SY_payload_columns" WHERE table_name = ANY($1::text[]) ORDER BY table_name, field_key',
      [tables],
    )
    : await client.query('SELECT table_name, field_key, column_name, column_type FROM "SY_payload_columns" ORDER BY table_name, field_key');
  const schemas = new Map((tables ?? []).map((table) => [table, { names: new Set(), fields: new Map() }]));
  for (const { table_name: tbl, field_key: key, column_name: col, column_type: type } of rows) {
    if (!schemas.has(tbl)) schemas.set(tbl, { names: new Set(), fields: new Map() });
    const schema = schemas.get(tbl);
    schema.names.add(col);
    schema.fields.set(key, { col, type });
  }
  return schemas;
}

/**
 * Lit le schéma physique effectif (pg_class + pg_attribute + SY_payload_columns / commentaires).
 * Réservé aux opérations DDL (ouverture, migration, ajout exceptionnel de colonne).
 */
export async function payloadSchemas(client, tables) {
  const { rows } = await client.query(`
    SELECT c.relname AS tbl, a.attname AS col, a.atttypid::regtype::text AS type,
      col_description(c.oid, a.attnum) AS comment
    FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE c.relnamespace = current_schema()::regnamespace AND c.relname = ANY($1::text[])
      AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum`, [tables]);
  const schemas = new Map(tables.map((table) => [table, { names: new Set(), fields: new Map() }]));
  for (const { tbl, col, type, comment } of rows) {
    const schema = schemas.get(tbl);
    schema.names.add(col);
    if (comment?.startsWith(COMMENT)) schema.fields.set(comment.slice(COMMENT.length), { col, type });
  }
  const hasCatalog = (await client.query('SELECT to_regclass($1) AS t', [q(PAYLOAD_COLUMNS_TABLE)])).rows[0]?.t;
  if (hasCatalog) {
    const { rows: metaRows } = await client.query(
      'SELECT table_name, field_key, column_name, column_type FROM "SY_payload_columns" WHERE table_name = ANY($1::text[])',
      [tables],
    );
    for (const { table_name: tbl, field_key: key, column_name: col, column_type: type } of metaRows) {
      const schema = schemas.get(tbl);
      if (!schema || !schema.names.has(col)) continue;
      schema.fields.set(key, { col, type });
    }
  }
  return schemas;
}

function columnName(key, names) {
  if (key && Buffer.byteLength(key) <= 63 && !names.has(key) && !RESERVED.has(key)) return key;
  const prefixed = 'data_' + key;
  if (Buffer.byteLength(prefixed) <= 63 && !names.has(prefixed)) return prefixed;
  for (let attempt = 0; ; attempt++) {
    const name = 'data_' + createHash('sha256').update(JSON.stringify([key, attempt])).digest('hex').slice(0, 48);
    if (!names.has(name)) return name;
  }
}

/** Champs des objets et leur type de colonne ; avec `table`, le type métier (date, timestamptz, bigint, integer). */
export function requiredFields(objects, table = null) {
  const fields = new Map();
  for (const object of objects) {
    for (const [key, value] of Object.entries(object)) {
      if (value === undefined) continue;
      const type = valueType(value);
      const previous = fields.get(key);
      fields.set(key, previous && type && previous !== type ? 'jsonb' : (previous ?? type));
    }
  }
  if (table) for (const [key, type] of fields) if (type) fields.set(key, typeMetier(table, key, type));
  return fields;
}

export function needsColumns(schema, required) {
  if (!schema) return required.size > 0;
  return [...required].some(([key, type]) => {
    const current = schema.fields.get(key)?.type;
    return !current || !compatible(current, type);
  });
}

export async function ensurePayloadColumns(client, table, schema, required) {
  let changed = false;
  for (const [key, type] of required) {
    const current = schema.fields.get(key);
    if (!current) {
      const col = columnName(key, schema.names);
      const sqlType = type ?? 'jsonb';
      await client.query(`ALTER TABLE ${q(table)} ADD COLUMN ${q(col)} ${sqlType}`);
      await client.query(`COMMENT ON COLUMN ${q(table)}.${q(col)} IS ${literal(COMMENT + key)}`);
      await client.query(
        `INSERT INTO "SY_payload_columns" (table_name, field_key, column_name, column_type)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (table_name, field_key) DO UPDATE SET column_name = excluded.column_name, column_type = excluded.column_type`,
        [table, key, col, sqlType],
      );
      schema.fields.set(key, { col, type: sqlType });
      schema.names.add(col);
      changed = true;
    } else if (!compatible(current.type, type)) {
      // Valeurs de types mêlés : la colonne passe en jsonb (sans les garanties propres à son ancien type).
      await dropColumnChecks(client, table, current.col);
      await client.query(`ALTER TABLE ${q(table)} ALTER COLUMN ${q(current.col)} TYPE jsonb USING to_jsonb(${columnValue(q(current.col), current.type)})`);
      await client.query(
        `INSERT INTO "SY_payload_columns" (table_name, field_key, column_name, column_type)
         VALUES ($1, $2, $3, 'jsonb')
         ON CONFLICT (table_name, field_key) DO UPDATE SET column_name = excluded.column_name, column_type = 'jsonb'`,
        [table, key, current.col],
      );
      current.type = 'jsonb';
      changed = true;
    }
  }
  return changed;
}

export function payloadProjection(schema) {
  const columns = schema
    ? [...schema.fields.values()].map(({ col, type }) => `${columnValue(`t.${q(col)}`, type)} AS ${q(col)}`).join(', ')
    : '';
  const values = columns ? `(SELECT to_jsonb(payload) FROM (SELECT ${columns}) payload)` : "'{}'::jsonb";
  return `${values} AS fields, t.${q(NULL_FIELDS)} AS null_fields`;
}

export function decodePayload(row, schema) {
  if (!schema) return {};
  const nulls = new Set(row.null_fields);
  return Object.fromEntries([...schema.fields].flatMap(([key, { col }]) => {
    const value = row.fields[col];
    return value !== null ? [[key, value]] : (nulls.has(key) ? [[key, null]] : []);
  }));
}

export function payloadWrite(schema, objects) {
  // L'ordinal d'entrée sert de clé de jointure. Il est distinct de l'identifiant de l'objet et du journal.
  const columns = [...schema.fields.values()].map(({ col, type }) => ({ col, type }));
  columns.push({ col: NULL_FIELDS, type: 'text[]' });
  const records = objects.map((object) => Object.fromEntries([
    ...[...schema.fields].map(([key, { col }]) => [col, Object.hasOwn(object, key) ? object[key] : undefined]),
    [NULL_FIELDS, Object.keys(object).filter((key) => object[key] === null)],
  ]));
  return {
    names: columns.map(({ col }) => q(col)),
    select: columns.map(({ col }) => `p.${q(col)}`),
    record: `jsonb_to_record(v.payload) AS p(${columns.map(({ col, type }) => `${q(col)} ${type}`).join(', ')})`,
    values: JSON.stringify(records),
  };
}

export const lookupExpression = ({ col, type }) =>
  type === 'text' ? q(col) : (type === 'jsonb' ? `(${q(col)} #>> '{}')` : `(${columnValue(q(col), type)}::text)`);

export async function migratePayloadColumns(client, { retire = false } = {}) {
  await lockPayload(client, true);
  await client.query(PAYLOAD_CATALOG_DDL);
  const { rows } = await client.query(`
    SELECT table_name FROM "SY_tables"
    UNION SELECT 'SY_journal'
    ORDER BY 1`);
  const schemas = await payloadSchemas(client, rows.map((r) => r.table_name));
  const results = [];
  let anyChanged = false;
  for (const [table, schema] of schemas) {
    if (!schema.names.has('data')) continue;
    const name = q(table);
    await client.query(`LOCK TABLE ${name} IN ACCESS EXCLUSIVE MODE`);
    const { rows: fields } = await client.query(`
      SELECT field.key, array_agg(DISTINCT jsonb_typeof(field.value)) FILTER (WHERE field.value <> 'null'::jsonb) AS kinds
      FROM ${name} t, LATERAL jsonb_each(t.data::jsonb) field GROUP BY field.key ORDER BY field.key COLLATE "C"`);
    const required = new Map(fields.map(({ key, kinds }) => [key, kinds?.length === 1 ? (TYPES[kinds[0]] ?? 'jsonb') : 'jsonb']));
    if (await ensurePayloadColumns(client, table, schema, required)) anyChanged = true;
    await client.query(`ALTER TABLE ${name} ADD COLUMN IF NOT EXISTS ${q(NULL_FIELDS)} text[] NOT NULL DEFAULT '{}'`);
    const assignments = [...schema.fields].map(([key, { col, type }]) => {
      const extract = type === 'jsonb'
        ? `NULLIF(data::jsonb -> ${literal(key)}, 'null'::jsonb)`
        : `(data::jsonb ->> ${literal(key)})::${type}`;
      return `${q(col)} = ${extract}`;
    });
    const nulls = `ARRAY(SELECT key FROM jsonb_each(data::jsonb) WHERE value = 'null'::jsonb ORDER BY key COLLATE "C")`;
    const write = await client.query(`UPDATE ${name} SET ${[...assignments, `${q(NULL_FIELDS)} = ${nulls}`].join(', ')}`);
    const mismatches = [...schema.fields].map(([key, { col }]) =>
      `to_jsonb(${q(col)}) IS DISTINCT FROM NULLIF(data::jsonb -> ${literal(key)}, 'null'::jsonb)`);
    const { rows: invalid } = await client.query(`SELECT 1 FROM ${name} WHERE ${[...mismatches, `${q(NULL_FIELDS)} IS DISTINCT FROM ${nulls}`].join(' OR ')} LIMIT 1`);
    if (invalid.length) throw new Error(`La vérification des champs migrés a échoué dans ${table}`);
    if (retire) {
      await moveLookupIndexes(client, table, schema);
      // Toutes les valeurs viennent d'être vérifiées dans les colonnes métier : le JSON historique est supprimé.
      await client.query(`ALTER TABLE ${name} DROP COLUMN data`);
    }
    results.push({ table, rows: write.rowCount, fields: required.size });
  }
  const hasStore = (await client.query('SELECT to_regclass($1) AS t', [q('SY_store')])).rows[0]?.t;
  if (anyChanged && hasStore) await bumpSchemaVersion(client);
  return results;
}

async function moveLookupIndexes(client, table, schema) {
  const { rows } = await client.query(`
    SELECT i.relname AS name, ix.indisunique AS unique, pg_get_expr(ix.indexprs, ix.indrelid) AS expression
    FROM pg_index ix JOIN pg_class i ON i.oid = ix.indexrelid
    JOIN pg_attribute a ON a.attrelid = ix.indrelid AND a.attname = 'data'
    JOIN pg_depend d ON d.objid = i.oid AND d.refobjid = ix.indrelid AND d.refobjsubid = a.attnum
    WHERE ix.indrelid = $1::regclass AND d.classid = 'pg_class'::regclass AND d.refclassid = 'pg_class'::regclass
    GROUP BY i.relname, ix.indisunique, ix.indexprs, ix.indrelid`, [q(table)]);
  for (const index of rows) {
    const key = /^\(\(data\)::jsonb ->> '([a-zA-Z]+)'::text\)$/.exec(index.expression)?.[1];
    if (!key || index.name !== `${table}_${key}`) throw new Error(`Index métier historique à reprendre explicitement : ${index.name}`);
    await ensurePayloadColumns(client, table, schema, new Map([[key, null]]));
    await client.query(`DROP INDEX ${q(index.name)}`);
    await client.query(`CREATE ${index.unique ? 'UNIQUE ' : ''}INDEX ${q(index.name)} ON ${q(table)} (${lookupExpression(schema.fields.get(key))})`);
  }
}

const OBSOLETE = 'data_obsolete';

/** Tables qui gardent encore l'archive `data_obsolete` des premières bascules. */
export async function obsoleteTables(client) {
  const { rows } = await client.query(`
    SELECT c.relname AS table_name
    FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind = 'r'
      AND a.attname = $1 AND a.attnum > 0 AND NOT a.attisdropped
    ORDER BY 1`, [OBSOLETE]);
  return rows.map((r) => r.table_name);
}

/**
 * Supprime l'archive `data_obsolete` table par table, seulement si tout ce qu'elle contient est repris par les
 * colonnes métier : chaque clé a sa colonne, et chaque ligne a la même valeur en colonne ou une révision plus récente
 * (ligne réécrite depuis la bascule). Une table qui ne passe pas ce contrôle garde son archive et est signalée.
 */
export async function retirerDataObsolete(client) {
  const tables = await obsoleteTables(client);
  if (!tables.length) return [];
  const schemas = await payloadSchemas(client, tables);
  const results = [];
  for (const [table, schema] of schemas) {
    const name = q(table);
    const archive = q(OBSOLETE);
    const { rows: [{ invalid }] } = await client.query(`
      SELECT count(*)::int AS invalid FROM ${name}
      WHERE ${archive} IS NOT NULL AND CASE WHEN pg_input_is_valid(${archive}::text, 'jsonb')
        THEN jsonb_typeof(${archive}::text::jsonb) <> 'object' ELSE true END`);
    let missing = [];
    let differs = 0;
    if (invalid === 0) {
      const { rows: keys } = await client.query(`
        SELECT DISTINCT k.key FROM ${name} t, LATERAL jsonb_object_keys(t.${archive}::text::jsonb) k(key)
        WHERE t.${archive} IS NOT NULL`);
      missing = keys.map((r) => r.key).filter((key) => !schema.fields.has(key));
    }
    const revision = schema.fields.get('revision');
    if (invalid === 0 && !missing.length) {
      const mismatches = [...schema.fields].map(([key, { col }]) =>
        `(${archive}::text::jsonb ? ${literal(key)} AND to_jsonb(${q(col)}) IS DISTINCT FROM NULLIF(${archive}::text::jsonb -> ${literal(key)}, 'null'::jsonb))`);
      const newer = revision
        ? `(${q(revision.col)})::numeric > (${archive}::text::jsonb ->> 'revision')::numeric`
        : 'false';
      ({ rows: [{ differs }] } = await client.query(`
        SELECT count(*)::int AS differs FROM ${name}
        WHERE ${archive} IS NOT NULL AND (${mismatches.join(' OR ') || 'false'}) AND NOT coalesce(${newer}, false)`));
    }
    const dropped = !missing.length && invalid === 0 && differs === 0;
    if (dropped) await client.query(`ALTER TABLE ${name} DROP COLUMN ${q(OBSOLETE)}`);
    results.push({ table, dropped, missing, invalid, differs });
  }
  return results;
}

/** Champs retirés encore présents dans le catalogue des colonnes métier (`[{ table, field, col }]`). */
export async function retiredColumns(client, retires) {
  const wanted = Object.entries(retires).flatMap(([table, fields]) => fields.map((field) => [table, field]));
  if (!wanted.length) return [];
  const hasCatalog = (await client.query('SELECT to_regclass($1) AS t', [q(PAYLOAD_COLUMNS_TABLE)])).rows[0]?.t;
  if (!hasCatalog) return [];
  const { rows } = await client.query(`
    SELECT p.table_name AS table, p.field_key AS field, p.column_name AS col
    FROM "SY_payload_columns" p
    JOIN unnest($1::text[], $2::text[]) w(table_name, field_key) USING (table_name, field_key)
    JOIN pg_attribute a ON a.attrelid = to_regclass(quote_ident(p.table_name)) AND a.attname = p.column_name
      AND a.attnum > 0 AND NOT a.attisdropped
    ORDER BY 1, 2`, [wanted.map(([t]) => t), wanted.map(([, f]) => f)]);
  return rows;
}

/**
 * Supprime la colonne d'un champ retiré du modèle quand aucune ligne n'y a de valeur (la marque « null explicite »
 * est retirée avec elle) ; une colonne qui porte encore des valeurs est gardée et signalée.
 */
export async function retirerChampsVides(client, retires) {
  const results = [];
  for (const { table, field, col } of await retiredColumns(client, retires)) {
    const name = q(table);
    const { rows: [{ valeurs }] } = await client.query(`SELECT count(${q(col)})::int AS valeurs FROM ${name}`);
    const dropped = valeurs === 0;
    if (dropped) {
      await client.query(`UPDATE ${name} SET ${q(NULL_FIELDS)} = array_remove(${q(NULL_FIELDS)}, $1) WHERE $1 = ANY(${q(NULL_FIELDS)})`, [field]);
      await client.query(`ALTER TABLE ${name} DROP COLUMN ${q(col)}`);
      await client.query('DELETE FROM "SY_payload_columns" WHERE table_name = $1 AND field_key = $2', [table, field]);
    }
    results.push({ table, field, dropped, valeurs });
  }
  const hasStore = (await client.query('SELECT to_regclass($1) AS t', [q('SY_store')])).rows[0]?.t;
  if (results.some((r) => r.dropped) && hasStore) await bumpSchemaVersion(client);
  return results;
}

/** Supprime les garanties (CHECK g_…) posées sur une colonne avant d'en changer le type ; le moteur repose celles du nouveau type. */
async function dropColumnChecks(client, table, col) {
  const { rows } = await client.query(`
    SELECT c.conname FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
    WHERE c.contype = 'c' AND c.conrelid = to_regclass(quote_ident(current_schema()) || '.' || quote_ident($1))
      AND a.attname = $2 AND c.conname LIKE 'g\\_%'`, [table, col]);
  for (const { conname } of rows) await client.query(`ALTER TABLE ${q(table)} DROP CONSTRAINT ${q(conname)}`);
}

// Valeurs qu'un type métier accepte sans perte (un horodatage doit revenir identique au format ISO de JavaScript).
const CONVERSIONS = Object.freeze({
  date: (c) => `${c} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND pg_input_is_valid(${c}, 'date')`,
  timestamptz: (c) => `${c} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\\.[0-9]{3}Z$' AND pg_input_is_valid(${c}, 'timestamptz')`,
  bigint: (c) => `${c} = trunc(${c}) AND ${c} BETWEEN -9223372036854775808 AND 9223372036854775807`,
  integer: (c) => `${c} = trunc(${c}) AND ${c} BETWEEN -2147483648 AND 2147483647`,
});

/** Colonnes encore en text / numeric dont le type métier est date, timestamptz, bigint ou integer (`[{ table, field, col, from, to }]`). */
export function columnsToType(schemas) {
  const out = [];
  for (const [table, schema] of schemas) {
    for (const [field, { col, type }] of schema.fields) {
      const to = typeMetier(table, field, type);
      if (to !== type && PRECISE[to] === type) out.push({ table, field, col, from: type, to });
    }
  }
  return out;
}

/**
 * Donne à chaque colonne son type métier (date, timestamptz, bigint, integer), sous le verrou exclusif du catalogue.
 * Chaque valeur est d'abord contrôlée : une seule valeur qui ne se convertit pas sans perte arrête la conversion
 * avec la liste des colonnes à corriger. Les vues forecast_* (qui dépendent des colonnes) sont supprimées et
 * réinstallées ensuite par le moteur ; les garanties de l'ancien type sont remplacées par celles du nouveau.
 */
export async function typerColonnes(client) {
  const todo = columnsToType(await loadCatalogSchemas(client));
  if (!todo.length) return [];
  const invalid = [];
  for (const t of todo) {
    const { rows: [{ n }] } = await client.query(`SELECT count(*)::int AS n FROM ${q(t.table)}
      WHERE ${q(t.col)} IS NOT NULL AND NOT (${CONVERSIONS[t.to](q(t.col))})`);
    if (n) invalid.push(`${t.table}.${t.field} (${n} valeur(s) non ${t.to})`);
  }
  if (invalid.length) throw new Error(`Conversion des types impossible sans perte : ${invalid.join(', ')}`);
  const { rows: views } = await client.query(`SELECT c.relname FROM pg_class c
    WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind = 'v' AND c.relname LIKE 'forecast\\_%'`);
  if (views.length) await client.query(`DROP VIEW IF EXISTS ${views.map((v) => q(v.relname)).join(', ')} CASCADE`);
  const byTable = new Map();
  for (const t of todo) byTable.set(t.table, [...(byTable.get(t.table) ?? []), t]);
  for (const [table, cols] of byTable) {
    for (const t of cols) await dropColumnChecks(client, table, t.col);
    await client.query(`ALTER TABLE ${q(table)} ${cols.map((t) => `ALTER COLUMN ${q(t.col)} TYPE ${t.to} USING ${q(t.col)}::${t.to}`).join(', ')}`);
    for (const t of cols) {
      await client.query('UPDATE "SY_payload_columns" SET column_type = $3 WHERE table_name = $1 AND field_key = $2', [table, t.field, t.to]);
    }
  }
  await bumpSchemaVersion(client);
  return todo;
}
