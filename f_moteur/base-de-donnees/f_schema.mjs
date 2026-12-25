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

/** Description des tables de données : une par genre d'objet, une par détail (`parent` : la table de l'objet), une par boîte d'entrée. */
export function f_tablesOf({ catalog, vocabulary }) {
  return [
    ...Object.values(catalog.kinds).flatMap((kind) => f_kindTables(kind, { catalog, vocabulary })),
    ...Object.entries(catalog.buses).filter(([, bus]) => bus.intake).map(([name, bus]) => f_intakeTable(name, bus, vocabulary)),
  ];
}

/** Script des tables de données. Les noms restent nus : l'installation les complète avec le schéma. */
export function f_tablesSql(tables) {
  const create = tables.map((t) => {
    const table = f_quote(t.name);
    const column = (c) => `${f_quote(c.name)} ${c.type}${c.required ? ' NOT NULL' : ''}${c.initial === null ? '' : ` DEFAULT ${c.initial}`}`;
    return [
      `CREATE TABLE IF NOT EXISTS ${table} (\n  ${t.columns.map(column).join(',\n  ')},\n  PRIMARY KEY (${t.key.map(f_quote).join(', ')})\n);`,
      ...t.columns.filter((c) => !t.key.includes(c.name)).map((c) => `ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${column(c)};`),
    ].join('\n');
  });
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
  return [...create, ...uniques, ...guarantees].join('\n');
}
