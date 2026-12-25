// MOTEUR DE FINANCEMENT F2 — Objets ↔ lignes : lire et écrire les objets d'un genre, détails compris. Les requêtes se tirent une fois de la
// description des tables (f_schema.mjs), celle-là même qui les a créées.
//
// Chaque fonction reçoit la connexion : le moteur s'en sert dans ses transactions, un hôte peut s'en servir dans les siennes.
import { isDeepStrictEqual } from 'node:util';
import { f_quote } from '../../base-de-donnees/f_names.mjs';
import { f_tablesOf } from '../../base-de-donnees/f_schema.mjs';
import { f_query } from './f_database.mjs';

/** Champ de l'objet que porte une colonne ; le profil est le seul dont les deux noms diffèrent. */
const f_propertyOf = (column) => (column === 'user_id' ? 'userId' : column);

const f_list = (columns, write) => columns.map(write).join(', ');
const f_given = (column) => (column.initial === null ? `x.${f_quote(column.name)}` : `coalesce(x.${f_quote(column.name)}, ${column.initial})`);
const f_recordset = (columns, parameter = '$1') => `jsonb_to_recordset(${parameter}::jsonb) AS x(${f_list(columns, (c) => `${f_quote(c.name)} ${c.type}`)})`;
const f_assign = (columns) => f_list(columns, (c) => `${f_quote(c.name)} = ${f_given(c)}`);

const F_PREVIOUS = { name: 'previous_revision', type: 'bigint' };

/** Requêtes d'un genre d'objet et de ses détails. */
function f_statementsOf(object, details, names) {
  const table = names.of(object.name);
  const data = object.columns.filter((c) => c.name !== 'id' && c.name !== 'user_id');
  const joined = details.map((detail, i) => (detail.shape === 'one'
    ? { column: `to_jsonb(d${i}) - 'parent_id' AS ${f_quote(detail.detail)}`, join: `\nLEFT JOIN ${names.of(detail.name)} d${i} ON d${i}.parent_id = o.id` }
    : { column: `(SELECT jsonb_object_agg(d.${f_quote(detail.key[1])}, d.${f_quote(detail.columns[2].name)}) FROM ${names.of(detail.name)} d WHERE d.parent_id = o.id) AS ${f_quote(detail.detail)}`, join: '' }));
  const columns = [...object.columns.map((c) => `o.${f_quote(c.name)} AS ${f_quote(f_propertyOf(c.name))}`), ...joined.map((j) => j.column)];
  return {
    select: `SELECT ${columns.join(', ')}\nFROM ${table} o${joined.map((j) => j.join).join('')}\nWHERE o.user_id = $1::text`,
    insert: `INSERT INTO ${table} (${f_list(object.columns, (c) => f_quote(c.name))})\nSELECT ${f_list(object.columns, f_given)}\nFROM ${f_recordset(object.columns)}`,
    update: `UPDATE ${table} t SET ${f_assign(data)}\nFROM ${f_recordset([...object.columns, F_PREVIOUS])}\nWHERE (t.user_id, t.id, t.revision) = (x.user_id, x.id, x.previous_revision)\nRETURNING t.id`,
    details: details.map((detail) => {
      const name = names.of(detail.name);
      const key = f_list(detail.key, f_quote);
      const values = detail.columns.filter((c) => !detail.key.includes(c.name));
      return {
        ...detail,
        write: `INSERT INTO ${name} (${f_list(detail.columns, (c) => f_quote(c.name))})\nSELECT ${f_list(detail.columns, f_given)}\nFROM ${f_recordset(detail.columns)}\nON CONFLICT (${key}) DO UPDATE SET ${f_list(values, (c) => `${f_quote(c.name)} = EXCLUDED.${f_quote(c.name)}`)}`,
        remove: `DELETE FROM ${name} d\nWHERE d.parent_id = ANY ($1::text[])${detail.shape === 'map' ? ` AND NOT EXISTS (SELECT 1 FROM ${f_recordset(detail.columns, '$2')} WHERE (x.parent_id, x.${f_quote(detail.key[1])}) = (d.parent_id, d.${f_quote(detail.key[1])}))` : ''}`,
      };
    }),
  };
}

/** Lignes d'un détail pour un objet : une seule, ou une par clé. */
const f_detailRows = (detail, parentId, value) => (detail.shape === 'one'
  ? [{ parent_id: parentId, ...value }]
  : Object.entries(value).map(([key, amount]) => ({ parent_id: parentId, [detail.key[1]]: key, [detail.columns[2].name]: amount })));

export function f_createRows({ assembly, names }) {
  const tables = f_tablesOf(assembly);
  const statements = Object.fromEntries(Object.keys(assembly.catalog.kinds).map((kind) => {
    const own = tables.filter((t) => t.kind === kind);
    return [kind, f_statementsOf(own.find((t) => t.role === 'object'), own.filter((t) => t.role === 'detail'), names)];
  }));
  const kinds = assembly.catalog.kinds;

  const encode = (object) => Object.fromEntries([
    ['id', object.id], ['user_id', object.userId], ['revision', object.revision], ['createdAt', object.createdAt], ['updatedAt', object.updatedAt], ['host', object.host],
    ...kinds[object.kind].fields.map((field) => [field.name, object[field.name]]),
  ]);

  /** Un détail relu garde l'ordre des champs de sa fiche. */
  function decode(kind, { host, ...row }) {
    for (const [name, detail] of Object.entries(kinds[kind].details)) {
      if (detail.shape === 'map') row[name] ??= {};
      else if (row[name]) row[name] = Object.fromEntries(detail.fields.map((field) => [field.name, row[name][field.name]]));
    }
    return { id: row.id, kind, ...row, ...(host === null ? {} : { host }) };
  }

  return Object.freeze({
    /**
     * Objets d'un genre pour un profil : tous, ou ceux dont `field` vaut `value`.
     * @param {any} client
     * @param {string} userId
     * @param {string} kind
     * @param {{ field: string, value: any }} [only]
     */
    async load(client, userId, kind, only) {
      const { select } = statements[kind];
      const missing = only && (only.value === null || only.value === undefined);
      const where = only ? ` AND o.${f_quote(only.field)} ${missing ? 'IS NULL' : '= $2'}` : '';
      const { rows } = await f_query(client, `${select}${where}\nORDER BY o."createdAt", o.id`, only && !missing ? [userId, only.value] : [userId]);
      return rows.map((row) => decode(kind, row));
    },

    /**
     * Écrit des objets : `previous` est celui que porte la base, ou `null` pour un objet nouveau. Les modifications passent d'abord : elles
     * libèrent la place que prend parfois une création. Rend l'identifiant du premier objet que la base portait dans une autre version.
     * @param {any} client
     * @param {readonly { object: any, previous: any }[]} changes
     * @returns {Promise<string | null>}
     */
    async save(client, changes) {
      for (const [kind, { insert, update, details }] of Object.entries(statements)) {
        const own = changes.filter(({ object }) => object.kind === kind);
        const updated = own.filter(({ previous }) => previous);
        const created = own.filter(({ previous }) => !previous);
        if (updated.length) {
          const { rows } = await f_query(client, update, [JSON.stringify(updated.map(({ object, previous }) => ({ ...encode(object), previous_revision: previous.revision })))]);
          const written = new Set(rows.map((row) => row.id));
          const conflict = updated.find(({ object }) => !written.has(object.id));
          if (conflict) return conflict.object.id;
        }
        if (created.length) await f_query(client, insert, [JSON.stringify(created.map(({ object }) => encode(object)))]);
        for (const detail of details) {
          const changed = own.filter(({ object, previous }) => !isDeepStrictEqual(object[detail.detail] ?? null, previous?.[detail.detail] ?? null));
          const rows = changed.flatMap(({ object }) => (object[detail.detail] ? f_detailRows(detail, object.id, object[detail.detail]) : []));
          const emptied = changed.filter(({ object, previous }) => previous?.[detail.detail] && (detail.shape === 'map' || !object[detail.detail])).map(({ object }) => object.id);
          if (emptied.length) await f_query(client, detail.remove, detail.shape === 'map' ? [emptied, JSON.stringify(rows)] : [emptied]);
          if (rows.length) await f_query(client, detail.write, [JSON.stringify(rows)]);
        }
      }
      return null;
    },
  });
}
