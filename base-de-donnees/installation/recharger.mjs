// CODE D'INSTALLATION DE LA BASE — rechargement des données d'une ancienne base dans une base neuve, pendant son
// installation (même transaction : si une seule vérification échoue, la base neuve n'existe pas).
// Ce qui est repris : chaque table de collection du plan, les partitions, le journal des commandes et les valeurs du
// site (PARAM_store, sauf la version de l'installation). Ce qui ne l'est pas : les catalogues que l'installateur
// écrit lui-même (tables, colonnes, objets SQL, lectures), les résultats et empreintes des procédures (recalculés),
// les limites de débit (passagères). Une table de l'ancienne base absente du plan est signalée et reste dans
// l'ancienne base et dans la sauvegarde.
// Précautions : une colonne de l'ancienne base absente de la neuve qui porte une valeur ARRÊTE le rechargement (rien
// ne se perd en silence) ; un champ rangé dans une autre colonne aussi. Après la copie, chaque table est comparée
// ligne à ligne (nombre de lignes et empreinte md5 de toutes les valeurs reprises).
import pg from 'pg';
import { q } from '../../api/src/socle/data/engines/tables.mjs';

const NON_REPRISES = new Set(['PARAM_tables', 'PARAM_colonnes', 'PARAM_objets_sql', 'PARAM_lectures', 'PARAM_limites',
  'PARAM_empreintes', 'PARAM_lancements', 'PARAM_formules', 'PARAM_reglages']);
const CLES_DE_L_INSTALLATEUR = ['@installation', '@payloadSchemaVersion'];
const PAQUET = 2000;

async function colonnes(client, table) {
  const { rows } = await client.query(`SELECT a.attname AS col, format_type(a.atttypid, a.atttypmod) AS type
    FROM pg_attribute a WHERE a.attrelid = to_regclass($1) AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum`, [q(table)]);
  return rows;
}

async function existe(client, table) {
  return Boolean((await client.query('SELECT to_regclass($1) AS t', [q(table)])).rows[0].t);
}

async function clePrimaire(client, table) {
  const { rows } = await client.query(`SELECT a.attname AS col FROM pg_index i
    JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
    WHERE i.indrelid = to_regclass($1) AND i.indisprimary ORDER BY array_position(i.indkey, a.attnum)`, [q(table)]);
  return rows.map((r) => r.col);
}

/** Champ → colonne d'une table, d'après le catalogue PARAM_colonnes d'une base. */
async function catalogue(client, table) {
  if (!(await existe(client, 'PARAM_colonnes'))) return new Map();
  const { rows } = await client.query('SELECT field_key, column_name FROM "PARAM_colonnes" WHERE table_name = $1', [table]);
  return new Map(rows.map((r) => [r.column_name, r.field_key]));
}

/** Empreinte des lignes d'une table sur des colonnes données (valeurs converties dans le type de la base neuve). */
async function empreinte(client, table, cols, cle, types) {
  const valeurs = cols.map((c) => `${q(c)}::${types.get(c)}`).join(', ');
  const { rows: [r] } = await client.query(`SELECT count(*)::bigint AS n,
      coalesce(md5(string_agg(md5(jsonb_build_array(${valeurs})::text), '' ORDER BY ${cle.map(q).join(', ')})), '') AS md5
    FROM ${q(table)}`);
  return { n: Number(r.n), md5: r.md5 };
}

/**
 * Recharge dans `neuve` (connexion en transaction, base installée sans données) les données de l'ancienne base.
 * Rend le relevé table par table : lignes reprises, colonnes vides abandonnées, tables laissées de côté.
 */
export async function rechargerDepuis(ancienneUrl, neuve, plan) {
  const ancienne = new pg.Client({ connectionString: ancienneUrl });
  await ancienne.connect();
  const releve = { tables: [], laissees: [], colonnesVidesAbandonnees: [] };
  try {
    await ancienne.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const aReprendre = [...plan.map((t) => t.table), 'PARAM_partitions', 'PARAM_journal', 'PARAM_store'];
    const { rows: toutes } = await ancienne.query(`SELECT relname FROM pg_class
      WHERE relnamespace = current_schema()::regnamespace AND relkind = 'r' ORDER BY 1`);
    const prevues = new Set([...aReprendre, ...NON_REPRISES]);
    for (const { relname } of toutes) {
      if (prevues.has(relname) || /^[A-Z]+_(ent|res)_/.test(relname)) continue;
      const { rows: [{ n }] } = await ancienne.query(`SELECT count(*)::int AS n FROM ${q(relname)}`);
      releve.laissees.push({ table: relname, lignes: n });
    }
    for (const table of aReprendre) {
      if (!(await existe(ancienne, table))) { releve.tables.push({ table, lignes: 0, absente: true }); continue; }
      const avant = await colonnes(ancienne, table);
      const apres = new Map((await colonnes(neuve, table)).map((c) => [c.col, c.type]));
      const communes = avant.map((c) => c.col).filter((c) => apres.has(c));
      // Une colonne qui disparaît ne doit rien porter.
      for (const { col } of avant.filter((c) => !apres.has(c.col))) {
        const { rows: [{ n }] } = await ancienne.query(`SELECT count(*)::int AS n FROM ${q(table)} WHERE ${q(col)} IS NOT NULL`);
        if (n) throw new Error(`Rechargement arrêté : ${table}.${col} porte ${n} valeur(s) et n’existe plus dans la base neuve.`);
        releve.colonnesVidesAbandonnees.push(`${table}.${col}`);
      }
      // Un même champ doit vivre dans la même colonne des deux côtés.
      const [champsAvant, champsApres] = [await catalogue(ancienne, table), await catalogue(neuve, table)];
      for (const col of communes) {
        if (champsAvant.has(col) && champsApres.has(col) && champsAvant.get(col) !== champsApres.get(col)) {
          throw new Error(`Rechargement arrêté : la colonne ${table}.${col} porte « ${champsAvant.get(col)} » dans l’ancienne base et « ${champsApres.get(col)} » dans la neuve.`);
        }
      }
      const cle = await clePrimaire(neuve, table);
      const liste = communes.map(q).join(', ');
      const filtre = table === 'PARAM_store' ? `WHERE key <> ALL($1::text[])` : '';
      const params = table === 'PARAM_store' ? [CLES_DE_L_INSTALLATEUR] : [];
      if (table === 'PARAM_store') await neuve.query('DELETE FROM "PARAM_store" WHERE key <> ALL($1::text[])', [CLES_DE_L_INSTALLATEUR]);
      let lignes = 0;
      for (let depuis = 0; ; depuis += PAQUET) {
        const { rows } = await ancienne.query(`SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS lot FROM (
          SELECT ${liste} FROM ${q(table)} ${filtre} ORDER BY ${cle.map(q).join(', ')} LIMIT ${PAQUET} OFFSET ${depuis}) t`, params);
        const lot = rows[0].lot;
        if (!lot.length) break;
        await neuve.query(`INSERT INTO ${q(table)} (${liste}) SELECT ${liste} FROM jsonb_populate_recordset(NULL::${q(table)}, $1::jsonb)`, [JSON.stringify(lot)]);
        lignes += lot.length;
      }
      // Compteurs (ord, seq…) : repartent après la plus grande valeur reprise.
      for (const col of communes) {
        const { rows: [s] } = await neuve.query('SELECT pg_get_serial_sequence($1, $2) AS seq', [q(table), col]);
        if (s.seq) await neuve.query(`SELECT setval($1, coalesce((SELECT max(${q(col)}) FROM ${q(table)}), 0) + 1, false)`, [s.seq]);
      }
      // Vérification : mêmes lignes, mêmes valeurs (converties dans le type de la base neuve).
      if (table !== 'PARAM_store') {
        const [a, b] = [await empreinte(ancienne, table, communes, cle, apres), await empreinte(neuve, table, communes, cle, apres)];
        if (a.n !== b.n || a.md5 !== b.md5) throw new Error(`Rechargement arrêté : ${table} diffère après la copie (${a.n} → ${b.n} lignes).`);
      }
      releve.tables.push({ table, lignes });
    }
    await ancienne.query('COMMIT');
    return releve;
  } finally {
    await ancienne.end();
  }
}
