// MOTEUR 2IAM (2M2) — Générateur déclaratif de tables depuis `kinds` et boîtes d'entrée `intake` (Partie I · Général).
// Migration non destructive des colonnes nouvelles, garde anti-dérive de type et index normés `"2M_IDX_*"`.
import { _2m_initialValue } from '../shared/2m_fields.mjs';
import { _2m_expandCodesSql, _2m_sqlText } from '../shared/2m_states.mjs';
import { _2m_quote } from './2m_names.mjs';

/** Colonnes d'identité standards de tout objet géré par 2M3. */
export const _2M_IDENTITY = Object.freeze([
  { name: 'id', type: 'text', required: true },
  { name: 'scope_id', type: 'text', required: true },
  { name: 'revision', type: 'bigint', required: true },
  { name: 'createdAt', type: 'timestamptz', required: false },
  { name: 'updatedAt', type: 'timestamptz', required: false },
  { name: 'host', type: 'jsonb', required: false },
]);

function _2m_sqlLiteralFor(type, value) {
  if (type === 'jsonb') return `${_2m_sqlText(JSON.stringify(value))}::jsonb`;
  if (type === 'text[]') return `ARRAY[${value.map(_2m_sqlText).join(', ')}]::text[]`;
  return typeof value === 'string' ? _2m_sqlText(value) : String(value);
}

function _2m_checkOf(field, catalog, vocabulary) {
  const column = _2m_quote(field.name);
  if (field.min !== null) return `${column} ${field.exclusive ? '>' : '>='} ${field.min}`;
  if (field.list && !catalog.lists[field.list].open) {
    return `${column} IN (${vocabulary.codes(field.list).map(_2m_sqlText).join(', ')})`;
  }
  return null;
}

function _2m_columnOf(field, catalog, vocabulary) {
  const initial = _2m_initialValue(field, vocabulary);
  return {
    name: field.name,
    type: field.type,
    required: field.required || initial !== null,
    initial: initial === null ? null : _2m_sqlLiteralFor(field.type, initial),
    check: _2m_checkOf(field, catalog, vocabulary),
  };
}

function _2m_idxName(table, suffix) {
  const clean = `${table.replace(/^2M_/, '')}_${suffix}`.toLowerCase().replace(/[^a-z0-9_]/g, '_');
  return `2M_IDX_${clean}`.slice(0, 63);
}

function _2m_kindTables(kind, { catalog, vocabulary }) {
  const object = {
    name: kind.table,
    role: 'object',
    kind: kind.name,
    key: ['id'],
    columns: [
      ..._2M_IDENTITY.map((c) => ({ ...c, initial: null, check: null })),
      ...kind.fields.map((f) => _2m_columnOf(f, catalog, vocabulary)),
    ],
    references: kind.references.map((f) => ({ column: f.name, table: catalog.kinds[f.ref].table })),
    indexes: kind.indexes.map((columns) => ['scope_id', ...columns]),
    uniques: [
      { name: _2m_idxName(kind.table, 'owner'), columns: ['scope_id', 'id'], where: null },
      ...kind.uniques.map((u) => ({
        ...u,
        name: u.name.startsWith('2M_IDX_') ? u.name : _2m_idxName(kind.table, u.name),
        where: u.where ? _2m_expandCodesSql(u.where, vocabulary) : null,
      })),
    ],
  };
  const parent = { name: 'parent_id', type: 'text', required: true, initial: null, check: null };
  const details = Object.entries(kind.details).map(([name, detail]) => ({
    name: detail.table,
    role: 'detail',
    kind: kind.name,
    detail: name,
    shape: detail.shape,
    parent: kind.table,
    key: detail.shape === 'map' ? ['parent_id', detail.key] : ['parent_id'],
    columns: detail.shape === 'map'
      ? [parent, { ...parent, name: detail.key }, { ..._2m_columnOf(detail.valueField, catalog, vocabulary), required: true }]
      : [parent, ...detail.fields.map((f) => _2m_columnOf(f, catalog, vocabulary))],
    references: [],
    indexes: [],
    uniques: [],
  }));
  return [object, ...details];
}

function _2m_intakeTable(bus, { intake, columns }, vocabulary) {
  const key = ['scope_id', ...intake.key];
  return {
    name: intake.table,
    role: 'intake',
    bus,
    key,
    columns: columns.map(([name, type, initial]) => ({
      name,
      type,
      required: key.includes(name),
      initial: initial === undefined || initial === 'NULL' ? null : _2m_expandCodesSql(initial, vocabulary),
      check: null,
    })),
    references: [],
    indexes: (intake.indexes ?? []).map((list) => ['scope_id', ...list]),
    uniques: [],
  };
}

/** Décrit toutes les tables de données déclarées par `kinds` et `buses[*].intake`. */
export function _2m_tablesOf({ catalog, vocabulary }) {
  return [
    ...Object.values(catalog.kinds ?? {}).flatMap((kind) => _2m_kindTables(kind, { catalog, vocabulary })),
    ...Object.entries(catalog.buses ?? {}).filter(([, bus]) => bus.intake).map(([name, bus]) => _2m_intakeTable(name, bus, vocabulary)),
  ];
}

const _2m_columnSql = (c) => `${_2m_quote(c.name)} ${c.type}${c.required ? ' NOT NULL' : ''}${c.initial === null ? '' : ` DEFAULT ${c.initial}`}`;

function _2m_alignSql(t) {
  const table = _2m_quote(t.name);
  const own = t.columns.filter((c) => !t.key.includes(c.name));
  if (!own.length) return [];
  const filled = own.filter((c) => c.required && c.initial !== null);
  const alter = (changes) => `ALTER TABLE ${table} ${changes.join(', ')};`;
  return [
    alter(own.map((c) => `ADD COLUMN IF NOT EXISTS ${_2m_columnSql(c)}`)),
    ...(filled.length ? [`UPDATE ${table} SET ${filled.map((c) => `${_2m_quote(c.name)} = coalesce(${_2m_quote(c.name)}, ${c.initial})`).join(', ')} WHERE ${filled.map((c) => `${_2m_quote(c.name)} IS NULL`).join(' OR ')};`] : []),
    alter(own.flatMap((c) => [
      `ALTER COLUMN ${_2m_quote(c.name)} ${c.initial === null ? 'DROP DEFAULT' : `SET DEFAULT ${c.initial}`}`,
      `ALTER COLUMN ${_2m_quote(c.name)} ${c.required ? 'SET' : 'DROP'} NOT NULL`,
    ])),
  ];
}

const _2m_checkTypesSql = (tables) => `DO $types$
DECLARE
  v_wrong text;
BEGIN
  SELECT string_agg(format('%s.%s (%s au lieu de %s)', x.table_name, x.column_name, format_type(a.atttypid, NULL), x.type), ', ') INTO v_wrong
  FROM (VALUES ${tables.flatMap((t) => t.columns.map((c) => `(${[t.name, c.name, c.type].map(_2m_sqlText).join(', ')})`)).join(', ')}) AS x(table_name, column_name, type)
  JOIN pg_class c ON c.relnamespace = to_regnamespace(quote_ident(@schema)) AND c.relname = x.table_name
  JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = x.column_name AND a.atttypid <> to_regtype(x.type);
  IF v_wrong IS NOT NULL THEN RAISE EXCEPTION 'Colonnes d’un autre type que celui de cette version : %', v_wrong; END IF;
END $types$;`;

/** Génère le DDL complet des tables déclaratives (`kinds` + `intake`) avec index `"2M_IDX_*"`. */
export function _2m_tablesSql(tables) {
  if (!tables.length) return '';
  const create = tables.flatMap((t) => [
    `CREATE TABLE IF NOT EXISTS ${_2m_quote(t.name)} (\n  ${t.columns.map(_2m_columnSql).join(',\n  ')},\n  PRIMARY KEY (${t.key.map(_2m_quote).join(', ')})\n);`,
    ..._2m_alignSql(t),
  ]);
  const guarantee = (table, name, def) => `ALTER TABLE ${_2m_quote(table)} DROP CONSTRAINT IF EXISTS ${_2m_quote(name)}, ADD CONSTRAINT ${_2m_quote(name)} ${def};`;
  const uniques = tables.flatMap((t) => t.uniques.map((u) => {
    const target = `${_2m_quote(u.name)} ON ${_2m_quote(t.name)} (${u.columns.map(_2m_quote).join(', ')})`;
    return u.where
      ? `DROP INDEX IF EXISTS ${_2m_quote(u.name)};\nCREATE UNIQUE INDEX ${target} WHERE ${u.where};`
      : `CREATE UNIQUE INDEX IF NOT EXISTS ${target};`;
  }));
  const guarantees = tables.flatMap((t) => [
    ...t.columns.filter((c) => c.check).map((c) => guarantee(t.name, `${t.name}_${c.name}_check`, `CHECK (${c.check})`)),
    ...t.indexes.map((cols) => `CREATE INDEX IF NOT EXISTS ${_2m_quote(_2m_idxName(t.name, cols.slice(1).join('_')))} ON ${_2m_quote(t.name)} (${cols.map(_2m_quote).join(', ')});`),
    ...(t.parent ? [guarantee(t.name, `${t.name}_parent`, `FOREIGN KEY (parent_id) REFERENCES ${_2m_quote(t.parent)} (id) ON DELETE CASCADE`)] : []),
    ...t.references.map((r) => guarantee(t.name, `${t.name}_${r.column}_link`, `FOREIGN KEY (scope_id, ${_2m_quote(r.column)}) REFERENCES ${_2m_quote(r.table)} (scope_id, id) DEFERRABLE INITIALLY DEFERRED`)),
  ]);
  return [...create, _2m_checkTypesSql(tables), ...uniques, ...guarantees].join('\n');
}
