// Colonnes métier PostgreSQL, côté SITE (lecture et écriture des objets) :
// - le catalogue "M_columns" (table_name, field_key, column_name, column_type, stockage), écrit par l'installateur
//   de la base (base-de-donnees/), dit où vit chaque champ d'un objet :
//     * 'colonne'   : colonne métier sur la table de l'entité ;
//     * 'technique' : colonne technique portée par la table (id, user_id, revision) ;
//     * 'constante' : nature fixe de l'entité portée par M_tables.kind ;
//     * 'meta'      : métadonnée Object Management portée par M_object_meta (provenance, lastChange) ;
//     * 'detail'    : table enfant normalisée déclarée dans M_details (lue par FUNC_*, écrite par PROC_*).
// - le site ne crée ni ne modifie jamais une colonne : un champ absent du catalogue est refusé à l'écriture.
import { DomainError } from '../m_errors.mjs';
import { q } from './m_table_names.mjs';

export const NULL_FIELDS = '_forecast_json_nulls';
/** Nom de la ligne lue : réservé, car une colonne du même nom (une table a une colonne « payload ») serait lue à sa place. */
const ROW_ALIAS = '_forecast_row';
const TYPES = { string: 'text', number: 'numeric', boolean: 'boolean' };
const valueType = (value) => value === null ? null : (TYPES[typeof value] ?? 'jsonb');
// Type métier → type des valeurs JSON dont il précise le sens (une date reste écrite en texte par le code ; un tableau de textes text[] reste un tableau JSON).
const PRECISE = Object.freeze({ date: 'text', timestamptz: 'text', bigint: 'numeric', integer: 'numeric', 'text[]': 'jsonb' });
/** Une colonne de type `current` accepte des valeurs de type `wanted` sans conversion. */
export const compatible = (current, wanted) => !wanted || current === wanted || current === 'jsonb'
  || PRECISE[wanted] === current || PRECISE[current] === wanted;
const ISO_UTC = `'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'`;
/** Valeur d'une colonne telle que le code l'a écrite : un horodatage revient au format ISO de JavaScript (UTC). */
const columnValue = (expr, type) => type === 'timestamptz' ? `to_char(${expr} AT TIME ZONE 'UTC', ${ISO_UTC})` : expr;

const creerSchema = (table, kind = null, schemaName = null) => ({
  table,
  kind,
  schemaName,
  isJournal: table === 'M_journal',
  names: new Set(),
  fields: new Map(),
  physical: /** @type {[string, {col:string, type:string, stockage:string}][]} */ ([]),
  details: /** @type {[string, {table:string, readFn:string, writeProc:string, type:string}][]} */ ([]),
});

/**
 * Lecture rapide des catalogues ("M_columns", "M_tables", "M_details"), sans accès à pg_class / pg_attribute.
 * Lue une fois à l’ouverture du moteur « sgbd » : le schéma ne change pas tant que le site tourne.
 */
/** @param {string[]|null} [tables] */
export async function loadCatalogSchemas(client, tables = null) {
  const filtre = tables ? ' WHERE table_name = ANY($1::text[])' : '';
  const params = tables ? [tables] : [];
  const { rows: cols } = await client.query(
    `SELECT table_name, field_key, column_name, column_type, stockage FROM "M_columns"${filtre} ORDER BY table_name, field_key`,
    params,
  );
  const { rows: tableRows } = await client.query(
    `SELECT table_name, kind, schema_name FROM "M_tables"${filtre}`,
    params,
  );
  const { rows: detailRows } = await client.query(
    `SELECT table_name, field_key, detail_table, read_fn, write_proc, detail_type FROM "M_details"${filtre} ORDER BY table_name, field_key`,
    params,
  );
  const kindByTable = new Map(tableRows.map((r) => [r.table_name, r.kind ?? null]));
  const schemaByTable = new Map(tableRows.map((r) => [r.table_name, r.schema_name ?? null]));
  const detailsByKey = new Map(detailRows.map((r) => [
    `${r.table_name}:${r.field_key}`,
    { table: r.detail_table, readFn: r.read_fn, writeProc: r.write_proc, type: r.detail_type },
  ]));
  const schemas = new Map((tables ?? []).map((table) => [table, creerSchema(table, kindByTable.get(table) ?? null, schemaByTable.get(table) ?? null)]));
  for (const { table_name: tbl, field_key: key, column_name: col, column_type: type, stockage } of cols) {
    let schema = schemas.get(tbl);
    if (!schema) {
      schema = creerSchema(tbl, kindByTable.get(tbl) ?? null, schemaByTable.get(tbl) ?? null);
      schemas.set(tbl, schema);
    }
    const detail = stockage === 'detail' ? (detailsByKey.get(`${tbl}:${key}`) ?? null) : null;
    if (stockage === 'detail' && (!detail?.readFn || !detail.writeProc || !detail.table)) {
      throw new Error(`Catalogue M_details incomplet pour ${tbl}.${key}`);
    }
    const spec = { col, type, stockage, ...(detail ? { detail } : {}) };
    schema.names.add(col);
    schema.fields.set(key, spec);
    if (stockage === 'colonne') schema.physical.push([key, spec]);
    else if (stockage === 'detail' && detail) schema.details.push([key, detail]);
  }
  return schemas;
}

/** Champs des objets et le type de leurs valeurs JSON (text, numeric, boolean, jsonb ; null si toujours nulles). */
export function requiredFields(objects) {
  const fields = new Map();
  for (const object of objects) {
    for (const [key, value] of Object.entries(object)) {
      if (value === undefined) continue;
      const type = valueType(value);
      const previous = fields.get(key);
      fields.set(key, previous && type && previous !== type ? 'jsonb' : (previous ?? type));
    }
  }
  return fields;
}

/** Champs sans colonne installée (ou de type incompatible avec leur colonne) : `[{ champ, type, colonne }]`. */
export function missingColumns(schema, required) {
  return [...required].flatMap(([key, type]) => {
    const current = schema?.fields.get(key)?.type;
    return current && compatible(current, type) ? [] : [{ champ: key, type: type ?? 'null', colonne: current ?? null }];
  });
}

export function payloadProjection(schema, alias = 't', metaAlias = 'm') {
  if (!schema) return metaAlias ? `'{ }'::jsonb AS fields, '{}'::text[] AS null_fields` : `'{ }'::jsonb AS fields`;
  if (schema.isJournal) {
    const columns = [...schema.fields.values()].map(({ col, type }) => `${columnValue(`${alias}.${q(col)}`, type)} AS ${q(col)}`).join(', ');
    const values = columns ? `(SELECT to_jsonb(${ROW_ALIAS}) FROM (SELECT ${columns}) ${ROW_ALIAS})` : "'{}'::jsonb";
    return `${values} AS fields, ${alias}.${q(NULL_FIELDS)} AS null_fields`;
  }
  const projections = [];
  for (const [, spec] of schema.fields) {
    const { col, type, stockage, detail } = spec;
    if (stockage === 'constante') continue;
    if (stockage === 'meta') {
      if (metaAlias) projections.push(`${metaAlias}.${q(col)} AS ${q(col)}`);
    } else if (stockage === 'detail' && detail) projections.push(`${q(detail.readFn)}(${alias}.id) AS ${q(col)}`);
    else projections.push(`${columnValue(`${alias}.${q(col)}`, type)} AS ${q(col)}`);
  }
  const values = projections.length ? `(SELECT to_jsonb(${ROW_ALIAS}) FROM (SELECT ${projections.join(', ')}) ${ROW_ALIAS})` : "'{}'::jsonb";
  return metaAlias ? `${values} AS fields, coalesce(${metaAlias}.null_fields, '{}'::text[]) AS null_fields` : `${values} AS fields`;
}

export function decodePayload(row, schema) {
  if (!schema) return {};
  const nulls = new Set(row.null_fields ?? []);
  return Object.fromEntries([...schema.fields].flatMap(([key, spec]) => {
    if (spec.stockage === 'constante') {
      if (nulls.has(key)) return [[key, null]];
      if (nulls.has(`!${key}`)) return [];
      return schema.kind !== null ? [[key, schema.kind]] : [];
    }
    const value = row.fields[spec.col];
    if (value !== null && value !== undefined) {
      if (spec.stockage === 'technique' && nulls.has(`!${key}`)) return [];
      return [[key, value]];
    }
    if (nulls.has(key)) return [[key, null]];
    if (spec.stockage === 'detail' && spec.detail && nulls.has(`=${key}`)) {
      return [[key, spec.detail.type === 'array' ? [] : {}]];
    }
    return [];
  }));
}

export function payloadWrite(schema, objects, ids = null, defaultRevision = null, { isUpdate = false } = {}) {
  // Journal : structure autonome avec _forecast_json_nulls sur la table M_journal.
  if (schema.isJournal) {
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
  const physical = schema.physical ?? [...schema.fields].filter(([, s]) => !s.stockage || s.stockage === 'colonne');
  const columns = physical.map(([, { col, type }]) => ({ col, type }));
  const records = objects.map((object) => Object.fromEntries(
    physical.map(([key, { col }]) => [col, Object.hasOwn(object, key) ? object[key] : undefined]),
  ));
  const hasRevision = schema.fields.get('revision')?.stockage === 'technique';
  const hasId = schema.fields.get('id')?.stockage === 'technique';
  const hasUserId = schema.fields.get('userId')?.stockage === 'technique';
  const hasKind = schema.fields.get('kind')?.stockage === 'constante';
  const hasProvenance = schema.fields.get('provenance')?.stockage === 'meta';
  const hasLastChange = schema.fields.get('lastChange')?.stockage === 'meta';

  const revisions = objects.map((object) => (hasRevision
    ? (Object.hasOwn(object, 'revision') && object.revision !== undefined ? object.revision : null)
    : defaultRevision));

  const metaUpserts = [];
  const metaDeleteIds = [];
  const detailMap = new Map((schema.details ?? []).map(([key, detail]) => [key, { ...detail, ids: [], values: [] }]));

  for (let i = 0; i < objects.length; i += 1) {
    const object = objects[i];
    const id = ids ? ids[i] : (object.id ?? null);
    if (hasKind && Object.hasOwn(object, 'kind') && object.kind !== undefined && object.kind !== null && object.kind !== schema.kind) {
      throw new DomainError('VALIDATION', `Nature « ${object.kind} » incompatible avec la table ${schema.table} (attendu « ${schema.kind} »).`, { table: schema.table, kind: object.kind, attendu: schema.kind });
    }
    const nullFields = Object.keys(object).filter((key) => object[key] === null);
    if (hasKind && (!Object.hasOwn(object, 'kind') || object.kind === undefined)) nullFields.push('!kind');
    if (hasId && (!Object.hasOwn(object, 'id') || object.id === undefined)) nullFields.push('!id');
    if (hasUserId && (!Object.hasOwn(object, 'userId') || object.userId === undefined)) nullFields.push('!userId');

    for (const [key, batch] of detailMap) {
      const has = Object.hasOwn(object, key) && object[key] !== undefined;
      const val = has ? object[key] : null;
      if (val !== null) {
        if (batch.type === 'array' && Array.isArray(val) && val.length === 0) nullFields.push(`=${key}`);
        else if (batch.type === 'object' && typeof val === 'object' && !Array.isArray(val) && Object.keys(val).length === 0) nullFields.push(`=${key}`);
      }
      if (id !== null && (isUpdate || val !== null)) {
        batch.ids.push(id);
        batch.values.push(val);
      }
    }

    if (id !== null) {
      const provenance = hasProvenance && object.provenance !== undefined ? object.provenance : null;
      const lastChange = hasLastChange && object.lastChange !== undefined ? object.lastChange : null;
      if (provenance !== null || lastChange !== null || nullFields.length > 0) {
        metaUpserts.push({ id, provenance, lastChange, null_fields: nullFields });
      } else if (isUpdate) {
        metaDeleteIds.push(id);
      }
    }
  }

  return {
    names: columns.map(({ col }) => q(col)),
    select: columns.map(({ col }) => `p.${q(col)}`),
    record: columns.length
      ? `jsonb_to_record(v.payload) AS p(${columns.map(({ col, type }) => `${q(col)} ${type}`).join(', ')})`
      : null,
    values: JSON.stringify(records),
    revisions,
    metaUpserts,
    metaDeleteIds,
    detailBatches: [...detailMap.values()].filter((b) => b.ids.length > 0),
  };
}

/**
 * @param {{col:string,type:string}} column
 * @param {string|null} [alias]
 */
export const lookupExpression = ({ col, type }, alias = null) => {
  const ref = alias ? `${alias}.${q(col)}` : q(col);
  return type === 'text' ? ref : (type === 'jsonb' ? `(${ref} #>> '{}')` : `(${columnValue(ref, type)}::text)`);
};
