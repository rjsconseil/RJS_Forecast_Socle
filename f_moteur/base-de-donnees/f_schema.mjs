// MOTEUR DE FINANCEMENT F2 — Tables qui gardent les données, tirées des fiches des organes : les objets du moteur, leurs détails, et
// les boîtes d'entrée où un hôte verse ses lignes quand il ne branche pas ses propres tables.
//
// `f_tablesOf` les décrit une fois ; l'installation les écrit d'après cette description, le stockage les lit et les remplit avec elle.
// Une table qui existe garde ses lignes, reçoit les colonnes nouvelles, et ses garanties sont reposées.
import { f_expandCodesSql, f_sqlText } from '../shared/f_states.mjs';
import { f_initialValue } from '../shared/f_fields.mjs';
import { f_quote } from './f_names.mjs';

/** Colonnes de tout objet. `host` : ce que l'hôte attache à l'objet ; le moteur le garde et le rend sans le lire. */
export const F_IDENTITY = Object.freeze([
  { name: 'id', type: 'text', required: true },
  { name: 'user_id', type: 'text', required: true },
  { name: 'revision', type: 'bigint', required: true },
  { name: 'createdAt', type: 'timestamptz', required: false },
  { name: 'updatedAt', type: 'timestamptz', required: false },
  { name: 'host', type: 'jsonb', required: false },
]);

const f_sqlValue = (value) => (typeof value === 'string' ? f_sqlText(value) : String(value));

/** Garantie d'une colonne : sa borne basse, ou les codes de sa liste quand elle est fermée. */
function f_checkOf(field, catalog, vocabulary) {
  const column = f_quote(field.name);
  if (field.min !== null) return `${column} ${field.exclusive ? '>' : '>='} ${field.min}`;
  if (field.list && !catalog.lists[field.list].open) return `${column} IN (${vocabulary.codes(field.list).map(f_sqlText).join(', ')})`;
  return null;
}

function f_columnOf(field, catalog, vocabulary) {
  const initial = f_initialValue(field, vocabulary);
  return { name: field.name, type: field.type, required: field.required || initial !== null, initial: initial === null ? null : f_sqlValue(initial), check: f_checkOf(field, catalog, vocabulary) };
}

function f_kindTables(kind, { catalog, vocabulary }) {
  const object = {
    name: kind.table, role: 'object', kind: kind.name, key: ['id'],
    columns: [...F_IDENTITY.map((column) => ({ ...column, initial: null, check: null })), ...kind.fields.map((field) => f_columnOf(field, catalog, vocabulary))],
    references: kind.references.map((field) => ({ column: field.name, table: catalog.kinds[field.ref].table })),
    indexes: kind.indexes.map((columns) => ['user_id', ...columns]),
    uniques: [
      { name: `${kind.table}_owner`, columns: ['user_id', 'id'], where: null },
      ...kind.uniques.map((unique) => ({ ...unique, where: unique.where ? f_expandCodesSql(unique.where, vocabulary) : null })),
    ],
  };
  const parent = { name: 'parent_id', type: 'text', required: true, initial: null, check: null };
  const details = Object.entries(kind.details).map(([name, detail]) => ({
    name: detail.table, role: 'detail', kind: kind.name, detail: name, shape: detail.shape, parent: kind.table,
    key: detail.shape === 'map' ? ['parent_id', detail.key] : ['parent_id'],
    columns: detail.shape === 'map'
      ? [parent, { ...parent, name: detail.key }, { ...f_columnOf(detail.valueField, catalog, vocabulary), required: true }]
      : [parent, ...detail.fields.map((field) => f_columnOf(field, catalog, vocabulary))],
    references: [], indexes: [], uniques: [],
  }));
  return [object, ...details];
}

/** Boîte d'entrée d'une prise : ses colonnes, une ligne par clé et par profil. */
function f_intakeTable(bus, { intake, columns }, vocabulary) {
  const key = ['user_id', ...intake.key];
  return {
    name: intake.table, role: 'intake', bus, key,
    columns: columns.map(([name, type, initial]) => ({ name, type, required: key.includes(name), initial: initial === undefined || initial === 'NULL' ? null : f_expandCodesSql(initial, vocabulary), check: null })),
    references: [], indexes: (intake.indexes ?? []).map((list) => ['user_id', ...list]), uniques: [],
  };
}

/**
 * Description des tables de données : une par genre d'objet, une par détail (`parent` : la table de l'objet), une par boîte d'entrée.
 * @returns {any[]}
 */
export function f_tablesOf({ catalog, vocabulary }) {
  return [
    ...Object.values(catalog.kinds).flatMap((kind) => f_kindTables(kind, { catalog, vocabulary })),
    ...Object.entries(catalog.buses).filter(([, bus]) => bus.intake).map(([name, bus]) => f_intakeTable(name, bus, vocabulary)),
  ];
}

/** Une table d'une version d'avant prend la forme d'aujourd'hui : colonnes nouvelles, valeurs d'origine et champs obligatoires. */
function f_alignSql(t) {
  const table = f_quote(t.name);
  const own = t.columns.filter((c) => !t.key.includes(c.name));
  if (!own.length) return [];
  const filled = own.filter((c) => c.required && c.initial !== null);
  const alter = (changes) => `ALTER TABLE ${table} ${changes.join(', ')};`;
  return [
    alter(own.map((c) => `ADD COLUMN IF NOT EXISTS ${f_columnSql(c)}`)),
    ...(filled.length ? [`UPDATE ${table} SET ${filled.map((c) => `${f_quote(c.name)} = coalesce(${f_quote(c.name)}, ${c.initial})`).join(', ')} WHERE ${filled.map((c) => `${f_quote(c.name)} IS NULL`).join(' OR ')};`] : []),
    alter(own.flatMap((c) => [`ALTER COLUMN ${f_quote(c.name)} ${c.initial === null ? 'DROP DEFAULT' : `SET DEFAULT ${c.initial}`}`, `ALTER COLUMN ${f_quote(c.name)} ${c.required ? 'SET' : 'DROP'} NOT NULL`])),
  ];
}

const f_columnSql = (c) => `${f_quote(c.name)} ${c.type}${c.required ? ' NOT NULL' : ''}${c.initial === null ? '' : ` DEFAULT ${c.initial}`}`;

/** Un type ne se change pas en silence : l'installation s'arrête et nomme les colonnes qui n'ont pas celui qu'attend cette version. */
const f_checkTypesSql = (tables) => `DO $types$
DECLARE
  v_wrong text;
BEGIN
  SELECT string_agg(format('%s.%s (%s au lieu de %s)', x.table_name, x.column_name, format_type(a.atttypid, NULL), x.type), ', ') INTO v_wrong
  FROM (VALUES ${tables.flatMap((t) => t.columns.map((c) => `(${[t.name, c.name, c.type].map(f_sqlText).join(', ')})`)).join(', ')}) AS x(table_name, column_name, type)
  JOIN pg_class c ON c.relnamespace = to_regnamespace(quote_ident(@schema)) AND c.relname = x.table_name
  JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = x.column_name AND a.atttypid <> to_regtype(x.type);
  IF v_wrong IS NOT NULL THEN RAISE EXCEPTION 'Colonnes d’un autre type que celui de cette version : %', v_wrong; END IF;
END $types$;`;

/** Script des tables de données. Les noms restent nus : l'installation les complète avec le schéma. */
export function f_tablesSql(tables) {
  if (!tables.length) return '';
  const create = tables.flatMap((t) => [
    `CREATE TABLE IF NOT EXISTS ${f_quote(t.name)} (\n  ${t.columns.map(f_columnSql).join(',\n  ')},\n  PRIMARY KEY (${t.key.map(f_quote).join(', ')})\n);`,
    ...f_alignSql(t),
  ]);
  const guarantee = (table, name, definition) => `ALTER TABLE ${f_quote(table)} DROP CONSTRAINT IF EXISTS ${f_quote(name)}, ADD CONSTRAINT ${f_quote(name)} ${definition};`;
  // Une unicité partielle cite des codes de l'hôte : elle est refaite à chaque installation. Les autres ne changent pas.
  const uniques = tables.flatMap((t) => t.uniques.map((u) => {
    const target = `${f_quote(u.name)} ON ${f_quote(t.name)} (${u.columns.map(f_quote).join(', ')})`;
    return u.where ? `DROP INDEX IF EXISTS ${f_quote(u.name)};\nCREATE UNIQUE INDEX ${target} WHERE ${u.where};` : `CREATE UNIQUE INDEX IF NOT EXISTS ${target};`;
  }));
  const guarantees = tables.flatMap((t) => [
    ...t.columns.filter((c) => c.check).map((c) => guarantee(t.name, `${t.name}_${c.name}_check`, `CHECK (${c.check})`)),
    ...t.indexes.map((columns) => `CREATE INDEX IF NOT EXISTS ${f_quote(`${t.name}_${columns.slice(1).join('_')}`)} ON ${f_quote(t.name)} (${columns.map(f_quote).join(', ')});`),
    ...(t.parent ? [guarantee(t.name, `${t.name}_parent`, `FOREIGN KEY (parent_id) REFERENCES ${f_quote(t.parent)} (id) ON DELETE CASCADE`)] : []),
    ...t.references.map((r) => guarantee(t.name, `${t.name}_${r.column}_link`, `FOREIGN KEY (user_id, ${f_quote(r.column)}) REFERENCES ${f_quote(r.table)} (user_id, id) DEFERRABLE INITIALLY DEFERRED`)),
  ]);
  return [...create, f_checkTypesSql(tables), ...uniques, ...guarantees].join('\n');
}
