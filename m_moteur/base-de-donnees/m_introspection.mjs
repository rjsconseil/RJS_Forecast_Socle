// CODE D'INSTALLATION DU MOTEUR — introspection PostgreSQL générique (100 % autonome, zéro dépendance produit).
// Partagée entre le rechargement autonome (`m_reload.mjs`), le désinstallateur (`m_uninstall.mjs`) et les migrations.
import { q } from '../api/m_storage/m_table_names.mjs';

const ref = (table, schema = null) => (schema ? `${q(schema)}.${q(table)}` : q(table));

export async function colonnes(client, table, schema = null) {
  const { rows } = await client.query(`SELECT a.attname AS col, format_type(a.atttypid, a.atttypmod) AS type
    FROM pg_attribute a WHERE a.attrelid = to_regclass($1) AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum`, [ref(table, schema)]);
  return rows;
}

export async function existe(client, table, schema = null) {
  return Boolean((await client.query('SELECT to_regclass($1) AS t', [ref(table, schema)])).rows[0].t);
}

export async function clePrimaire(client, table, schema = null) {
  const { rows } = await client.query(`SELECT a.attname AS col FROM pg_index i
    JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
    WHERE i.indrelid = to_regclass($1) AND i.indisprimary ORDER BY array_position(i.indkey, a.attnum)`, [ref(table, schema)]);
  return rows.map((r) => r.col);
}

/** Champ → colonne d'une table, d'après le catalogue M_columns (ou PARAM_colonnes sur une ancienne base). */
export async function catalogue(client, table) {
  // Une ancienne base porte le catalogue sous l'un de ses noms précédents.
  let cat = null;
  for (const nom of ['M_columns', 'M_colonnes', 'PARAM_colonnes']) if (!cat && (await existe(client, nom))) cat = nom;
  if (!cat) return new Map();
  const { rows } = await client.query(`SELECT field_key, column_name FROM ${q(cat)} WHERE table_name = $1`, [table]);
  return new Map(rows.map((r) => [r.column_name, r.field_key]));
}

/** Empreinte des lignes d'une table sur des colonnes données (valeurs converties dans le type de la base neuve). */
export async function empreinte(client, table, cols, cle, types, typesSource = null, schema = null) {
  const valeurs = cols.map((c) => {
    const cible = types.get(c);
    const source = typesSource?.get(c);
    if (cible === 'text[]' && source === 'jsonb') {
      return `CASE WHEN jsonb_typeof(${q(c)}) = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(${q(c)})) END`;
    }
    return `${q(c)}::${cible}`;
  }).join(', ');
  const { rows: [r] } = await client.query(`SELECT count(*)::bigint AS n,
      coalesce(md5(string_agg(md5(jsonb_build_array(${valeurs})::text), '' ORDER BY ${cle.map(q).join(', ')})), '') AS md5
    FROM ${ref(table, schema)}`);
  return { n: Number(r.n), md5: r.md5 };
}
