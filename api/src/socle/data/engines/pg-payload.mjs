// Colonnes métier PostgreSQL, côté SITE (lecture et écriture des objets) :
// - le catalogue "PARAM_colonnes" (table_name, field_key, column_name, column_type), écrit par l'installateur de la base
//   (base-de-donnees/), dit dans quelle colonne vit chaque champ d'un objet ;
// - le site ne crée ni ne modifie jamais une colonne : un champ absent du catalogue est refusé à l'écriture.
import { q } from './tables.mjs';

export const NULL_FIELDS = '_forecast_json_nulls';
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

/**
 * Lecture rapide du catalogue depuis "PARAM_colonnes" (aucun accès à pg_class / pg_attribute).
 * Lue une fois à l’ouverture du moteur « sgbd » : le schéma ne change pas tant que le site tourne.
 */
export async function loadCatalogSchemas(client, tables = null) {
  const { rows } = tables
    ? await client.query(
      'SELECT table_name, field_key, column_name, column_type FROM "PARAM_colonnes" WHERE table_name = ANY($1::text[]) ORDER BY table_name, field_key',
      [tables],
    )
    : await client.query('SELECT table_name, field_key, column_name, column_type FROM "PARAM_colonnes" ORDER BY table_name, field_key');
  const schemas = new Map((tables ?? []).map((table) => [table, { names: new Set(), fields: new Map() }]));
  for (const { table_name: tbl, field_key: key, column_name: col, column_type: type } of rows) {
    if (!schemas.has(tbl)) schemas.set(tbl, { names: new Set(), fields: new Map() });
    const schema = schemas.get(tbl);
    schema.names.add(col);
    schema.fields.set(key, { col, type });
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
