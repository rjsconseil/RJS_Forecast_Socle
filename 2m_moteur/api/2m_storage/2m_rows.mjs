// MOTEUR 2IAM (2M2) — Objets ↔ lignes SQL : lecture et écriture des objets `kinds` et de leurs détails (Partie I · Général).
import { isDeepStrictEqual } from 'node:util';
import { _2m_quote } from '../../base-de-donnees/2m_names.mjs';
import { _2m_tablesOf } from '../../base-de-donnees/2m_schema.mjs';
import { _2m_query } from './2m_database.mjs';

const _2m_propertyOf = (column) => (column === 'scope_id' ? 'scopeId' : column);
const _2m_list = (columns, write) => columns.map(write).join(', ');
const _2m_given = (column) => (column.initial === null ? `x.${_2m_quote(column.name)}` : `coalesce(x.${_2m_quote(column.name)}, ${column.initial})`);
const _2m_recordset = (columns, parameter = '$1') => `jsonb_to_recordset(${parameter}::jsonb) AS x(${_2m_list(columns, (c) => `${_2m_quote(c.name)} ${c.type}`)})`;
const _2m_assign = (columns) => _2m_list(columns, (c) => `${_2m_quote(c.name)} = ${_2m_given(c)}`);

const _2M_PREVIOUS = { name: 'previous_revision', type: 'bigint' };

function _2m_statementsOf(object, details, names) {
  const table = names.of(object.name);
  const data = object.columns.filter((c) => c.name !== 'id' && c.name !== 'scope_id');
  const joined = details.map((detail, i) => (detail.shape === 'one'
    ? { column: `to_jsonb(d${i}) - 'parent_id' AS ${_2m_quote(detail.detail)}`, join: `\nLEFT JOIN ${names.of(detail.name)} d${i} ON d${i}.parent_id = o.id` }
    : { column: `(SELECT jsonb_object_agg(d.${_2m_quote(detail.key[1])}, d.${_2m_quote(detail.columns[2].name)}) FROM ${names.of(detail.name)} d WHERE d.parent_id = o.id) AS ${_2m_quote(detail.detail)}`, join: '' }));
  const columns = [...object.columns.map((c) => `o.${_2m_quote(c.name)} AS ${_2m_quote(_2m_propertyOf(c.name))}`), ...joined.map((j) => j.column)];
  return {
    select: `SELECT ${columns.join(', ')}\nFROM ${table} o${joined.map((j) => j.join).join('')}\nWHERE o.scope_id = $1::text`,
    insert: `INSERT INTO ${table} (${_2m_list(object.columns, (c) => _2m_quote(c.name))})\nSELECT ${_2m_list(object.columns, _2m_given)}\nFROM ${_2m_recordset(object.columns)}`,
    update: `UPDATE ${table} t SET ${_2m_assign(data)}\nFROM ${_2m_recordset([...object.columns, _2M_PREVIOUS])}\nWHERE (t.scope_id, t.id, t.revision) = (x.scope_id, x.id, x.previous_revision)\nRETURNING t.id`,
    details: details.map((detail) => {
      const name = names.of(detail.name);
      const key = _2m_list(detail.key, _2m_quote);
      const values = detail.columns.filter((c) => !detail.key.includes(c.name));
      return {
        ...detail,
        write: `INSERT INTO ${name} (${_2m_list(detail.columns, (c) => _2m_quote(c.name))})\nSELECT ${_2m_list(detail.columns, _2m_given)}\nFROM ${_2m_recordset(detail.columns)}\nON CONFLICT (${key}) DO UPDATE SET ${_2m_list(values, (c) => `${_2m_quote(c.name)} = EXCLUDED.${_2m_quote(c.name)}`)}`,
        remove: `DELETE FROM ${name} d\nWHERE d.parent_id = ANY ($1::text[])${detail.shape === 'map' ? ` AND NOT EXISTS (SELECT 1 FROM ${_2m_recordset(detail.columns, '$2')} WHERE (x.parent_id, x.${_2m_quote(detail.key[1])}) = (d.parent_id, d.${_2m_quote(detail.key[1])}))` : ''}`,
      };
    }),
  };
}

const _2m_detailRows = (detail, parentId, value) => (detail.shape === 'one'
  ? [{ parent_id: parentId, ...value }]
  : Object.entries(value).map(([k, v]) => ({ parent_id: parentId, [detail.key[1]]: k, [detail.columns[2].name]: v })));

export function _2m_createRows({ assembly, names }) {
  const tables = _2m_tablesOf(assembly);
  const kinds = assembly.catalog.kinds ?? {};
  const statements = Object.fromEntries(Object.keys(kinds).map((kind) => {
    const own = tables.filter((t) => t.kind === kind);
    return [kind, _2m_statementsOf(own.find((t) => t.role === 'object'), own.filter((t) => t.role === 'detail'), names)];
  }));

  const encode = (object) => Object.fromEntries([
    ['id', object.id],
    ['scope_id', object.scopeId],
    ['revision', object.revision],
    ['createdAt', object.createdAt],
    ['updatedAt', object.updatedAt],
    ['host', object.host ?? null],
    ...kinds[object.kind].fields.map((field) => [field.name, object[field.name]]),
  ]);

  function decode(kind, { host, ...row }) {
    for (const [name, detail] of Object.entries(kinds[kind].details)) {
      if (detail.shape === 'map') row[name] ??= {};
      else if (row[name]) row[name] = Object.fromEntries(detail.fields.map((field) => [field.name, row[name][field.name]]));
    }
    return { id: row.id, kind, ...row, ...(host === null ? {} : { host }) };
  }

  return Object.freeze({
    async load(client, scopeId, kind, only) {
      const { select } = statements[kind];
      const missing = only && (only.value === null || only.value === undefined);
      const where = only ? ` AND o.${_2m_quote(only.field)} ${missing ? 'IS NULL' : '= $2'}` : '';
      const { rows } = await _2m_query(
        client,
        `${select}${where}\nORDER BY o."createdAt", o.id`,
        only && !missing ? [scopeId, only.value] : [scopeId],
      );
      return rows.map((row) => decode(kind, row));
    },

    async save(client, changes) {
      for (const [kind, { insert, update, details }] of Object.entries(statements)) {
        const own = changes.filter(({ object }) => object.kind === kind);
        const updated = own.filter(({ previous }) => previous);
        const created = own.filter(({ previous }) => !previous);
        if (updated.length) {
          const { rows } = await _2m_query(
            client,
            update,
            [JSON.stringify(updated.map(({ object, previous }) => ({ ...encode(object), previous_revision: previous.revision })))],
          );
          const written = new Set(rows.map((row) => row.id));
          const conflict = updated.find(({ object }) => !written.has(object.id));
          if (conflict) return conflict.object.id;
        }
        if (created.length) {
          await _2m_query(client, insert, [JSON.stringify(created.map(({ object }) => encode(object)))]);
        }
        for (const detail of details) {
          const changed = own.filter(({ object, previous }) => !isDeepStrictEqual(object[detail.detail] ?? null, previous?.[detail.detail] ?? null));
          const rows = changed.flatMap(({ object }) => (object[detail.detail] ? _2m_detailRows(detail, object.id, object[detail.detail]) : []));
          const emptied = changed
            .filter(({ object, previous }) => previous?.[detail.detail] && (detail.shape === 'map' || !object[detail.detail]))
            .map(({ object }) => object.id);
          if (emptied.length) {
            await _2m_query(client, detail.remove, detail.shape === 'map' ? [emptied, JSON.stringify(rows)] : [emptied]);
          }
          if (rows.length) await _2m_query(client, detail.write, [JSON.stringify(rows)]);
        }
      }
      return null;
    },
  });
}
