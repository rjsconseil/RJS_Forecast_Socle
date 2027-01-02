// CODE D'INSTALLATION DU MOTEUR — rechargement fidèle d'une ancienne base dans une base neuve (même transaction).
// 100 % autonome (zéro import produit Forecast) : réutilisable tel quel hors du dépôt via `m_reloadFrom`
// (ou `rechargerDepuis`), en injectant optionnellement des tables de détail (`details`), des migrations
// déclaratives (`migrations`) et une table de renommages (`renommages`).
// Supporte les renommages de tables avec réécriture automatique de `M_object_meta.table_name` et comparaison
// ligne à ligne (compte + md5) ainsi que le recalage des séquences (`setval`).
import pg from 'pg';
import { q } from '../api/m_storage/m_table_names.mjs';
import { catalogue, clePrimaire, colonnes, empreinte, existe } from './m_introspection.mjs';
import { M_TABLE_RENAMES, M_MANAGED_TABLES, M_TABLES_NOT_RELOADED } from './m_tables.mjs';

const CLES_DE_L_INSTALLATEUR = ['@installation', '@payloadSchemaVersion'];
const PAQUET = 2000;

/**
 * Agrège les tables et colonnes historiques autorisées à disparaître pour un jeu de migrations actives
 * dans le plan d'installation courant. Toute autre colonne portant une valeur continue d'arrêter le rechargement.
 */
export function m_collectMigrationAllowances(migrations, tablesDuPlan) {
  const tablesAutorisees = new Set();
  const colonnesAutorisees = new Map();
  for (const migration of migrations ?? []) {
    if (migration.estActive && !migration.estActive(tablesDuPlan)) continue;
    for (const t of migration.tablesMigrees ?? []) tablesAutorisees.add(t);
    const decls = typeof migration.colonnesMigrees === 'function'
      ? migration.colonnesMigrees(tablesDuPlan)
      : migration.colonnesMigrees;
    for (const [table, cols] of decls ?? []) {
      let existantes = colonnesAutorisees.get(table);
      if (!existantes) {
        existantes = new Set();
        colonnesAutorisees.set(table, existantes);
      }
      for (const c of cols) existantes.add(c);
    }
  }
  return { tablesAutorisees, colonnesAutorisees };
}

const refSql = (table, schema = null) => (schema ? `${q(schema)}.${q(table)}` : q(table));

/**
 * Résout la table source dans l'ancienne base pour une table cible `cible`, en tenant compte des renommages.
 * Une table renommée se cherche aussi dans le schéma qu'elle a quitté (`ancienSchema`, `null` = schéma courant).
 */
async function resoudreSource(ancienne, cible, renommages = M_TABLE_RENAMES, schema = null, ancienSchema = schema) {
  if (await existe(ancienne, cible, schema)) return { source: cible, schemaSource: schema };
  for (const [ancienNom, nouveauNom] of Object.entries(renommages ?? {})) {
    if (nouveauNom !== cible) continue;
    for (const s of new Set([schema, ancienSchema])) {
      if (await existe(ancienne, ancienNom, s)) return { source: ancienNom, schemaSource: s };
    }
  }
  return {};
}

/**
 * Recharge dans `neuve` (connexion en transaction, base installée sans données) les données de l'ancienne base.
 * 100 % autonome : sans options `details`/`migrations`, recharge fidèlement toutes les tables du plan et du moteur.
 *
 * @param {string} ancienneUrl
 * @param {pg.Client} neuve
 * @param {Array<{ table: string }>} plan
 * @param {{
 *   renommages?: Record<string, string>,
 *   anciensSchemas?: Record<string, string | null>,
 *   details?: Array<{ parent: string, table: string }>,
 *   migrations?: Array<{
 *     id?: string,
 *     estActive?: (tablesDuPlan: Set<string>) => boolean,
 *     tablesMigrees?: Iterable<string>,
 *     colonnesMigrees?: Iterable<[string, Iterable<string>]> | ((tablesDuPlan: Set<string>) => Iterable<[string, Iterable<string>]>),
 *     tablesReecrites?: (ancienne: pg.Client) => Promise<Iterable<string>> | Iterable<string>,
 *     executer: (ctx: { ancienne: pg.Client, neuve: pg.Client, plan: Array<{ table: string }>, releve: object }) => Promise<object | void> | object | void,
 *   }>,
 * }} [options]
 */
export async function m_reloadFrom(ancienneUrl, neuve, plan, {
  renommages = M_TABLE_RENAMES,
  anciensSchemas = {},
  details = [],
  migrations = [],
} = {}) {
  const ancienne = new pg.Client({ connectionString: ancienneUrl });
  await ancienne.connect();
  const releve = { tables: [], laissees: [], colonnesVidesAbandonnees: [] };
  const tablesMigrees = [];
  const colonnesMigrees = [];
  try {
    await ancienne.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const tablesDuPlan = new Set(plan.map((t) => t.table));
    const { tablesAutorisees, colonnesAutorisees } = m_collectMigrationAllowances(migrations, tablesDuPlan);
    const detailsDuPlan = details.filter((d) => tablesDuPlan.has(d.parent)).map((d) => d.table);
    const aReprendre = [
      ...plan.map((t) => t.table),
      ...detailsDuPlan,
      'M_object_meta',
      'M_partitions',
      'M_journal',
      'M_store',
      'M_snapshots',
      'M_snapshot_items',
      ...M_MANAGED_TABLES,
    ];
    const { rows: toutes } = await ancienne.query(`SELECT relname FROM pg_class
      WHERE relnamespace = quote_ident(current_schema())::regnamespace AND relkind = 'r' ORDER BY 1`);
    const anciensRepris = new Set(
      Object.entries(renommages ?? {})
        .filter(([, nouveau]) => aReprendre.includes(nouveau))
        .map(([ancien]) => ancien),
    );
    const prevues = new Set([...aReprendre, ...anciensRepris, ...M_TABLES_NOT_RELOADED]);
    for (const { relname } of toutes) {
      if (prevues.has(relname) || /^[A-Z]+_(ent|res)_/.test(relname)) continue;
      const { rows: [{ n }] } = await ancienne.query(`SELECT count(*)::int AS n FROM ${q(relname)}`);
      if (tablesAutorisees.has(relname)) {
        tablesMigrees.push({ table: relname, lignes: n });
      } else {
        if (n > 0) throw new Error(`Rechargement arrêté : table non reprise ${relname} (${n} lignes). Déclarer sa migration.`);
        releve.laissees.push({ table: relname, lignes: n });
      }
    }

    // Une table qui change de forme n'est pas copiée : la migration qui la revendique l'écrit en entier.
    const reecrites = new Set();
    for (const m of migrations) {
      if (m.tablesReecrites && (!m.estActive || m.estActive(tablesDuPlan))) {
        for (const t of await m.tablesReecrites(ancienne)) reecrites.add(t);
      }
    }

    const tablesRenommeesEffectives = new Map();
    const schemaParTable = new Map(plan.map((t) => [t.table, t.schemaName ?? null]));
    for (const table of aReprendre) {
      if (reecrites.has(table)) {
        releve.tables.push({ table, lignes: 0, reecrite: true });
        continue;
      }
      const sch = schemaParTable.get(table) ?? null;
      const { source, schemaSource } = await resoudreSource(ancienne, table, renommages, sch, anciensSchemas[table]);
      if (!source) {
        releve.tables.push({ table, lignes: 0, absente: true });
        continue;
      }
      const refSource = refSql(source, schemaSource);
      const refCible = refSql(table, sch);
      if (source !== table) tablesRenommeesEffectives.set(source, table);
      const avant = await colonnes(ancienne, source, schemaSource);
      const avantTypes = new Map(avant.map((c) => [c.col, c.type]));
      const apres = new Map((await colonnes(neuve, table, sch)).map((c) => [c.col, c.type]));
      const communes = avant.map((c) => c.col).filter((c) => apres.has(c));
      const autoriseesTable = colonnesAutorisees.get(source) ?? colonnesAutorisees.get(table);
      // Une colonne qui disparaît ne doit rien porter (sauf colonne revendiquée par une migration active).
      for (const { col } of avant.filter((c) => !apres.has(c.col))) {
        const { rows: [{ n }] } = await ancienne.query(`SELECT count(*)::int AS n FROM ${refSource} WHERE ${q(col)} IS NOT NULL`);
        if (n) {
          if (autoriseesTable?.has(col)) {
            colonnesMigrees.push(`${source}.${col}`);
            continue;
          }
          throw new Error(`Rechargement arrêté : ${source}.${col} porte ${n} valeur(s) et n’existe plus dans la base neuve.`);
        }
        releve.colonnesVidesAbandonnees.push(`${source}.${col}`);
      }
      // Un même champ doit vivre dans la même colonne des deux côtés.
      const [champsAvant, champsApres] = [await catalogue(ancienne, source), await catalogue(neuve, table)];
      for (const col of communes) {
        if (champsAvant.has(col) && champsApres.has(col) && champsAvant.get(col) !== champsApres.get(col)) {
          throw new Error(`Rechargement arrêté : la colonne ${table}.${col} porte « ${champsAvant.get(col)} » dans l’ancienne base et « ${champsApres.get(col)} » dans la neuve.`);
        }
      }
      const cle = await clePrimaire(neuve, table, sch);
      const liste = communes.map(q).join(', ');
      const estStore = table === 'M_store';
      const estMeta = table === 'M_object_meta';
      const filtre = estStore ? `WHERE key NOT IN (${CLES_DE_L_INSTALLATEUR.map((c) => ancienne.escapeLiteral(c)).join(', ')})` : '';
      if (estStore) await neuve.query('DELETE FROM "M_store" WHERE key <> ALL($1::text[])', [CLES_DE_L_INSTALLATEUR]);

      // Pour M_object_meta, réécrire table_name si des tables du plan ont changé de nom (ex. FN_* → M_*).
      const mapMeta = estMeta ? new Map(
        Object.entries(renommages ?? {}).filter(([, nouveau]) => tablesDuPlan.has(nouveau)),
      ) : null;

      let lignes = 0;
      // Un curseur lit la table une seule fois, du début à la fin : le temps suit le nombre de lignes, même en millions.
      await ancienne.query(`DECLARE m_copie NO SCROLL CURSOR FOR
        SELECT to_jsonb(t)::text AS ligne FROM (SELECT ${liste} FROM ${refSource} ${filtre} ORDER BY ${cle.map(q).join(', ')}) t`);
      for (;;) {
        const { rows } = await ancienne.query(`FETCH ${PAQUET} FROM m_copie`);
        const taille = rows.length;
        if (!taille) break;
        const lot = `[${rows.map((r) => r.ligne).join(',')}]`;
        let payloadLot = lot;
        if (estMeta && mapMeta?.size) {
          const parsed = JSON.parse(lot).map((row) => (
            mapMeta.has(row.table_name) ? { ...row, table_name: mapMeta.get(row.table_name) } : row
          )).filter((row) => tablesDuPlan.has(row.table_name));
          if (!parsed.length) {
            if (taille < PAQUET) break;
            continue;
          }
          payloadLot = JSON.stringify(parsed);
          lignes += parsed.length;
        } else {
          lignes += taille;
        }
        await neuve.query(`INSERT INTO ${refCible} (${liste}) SELECT ${liste} FROM jsonb_populate_recordset(NULL::${refCible}, $1::jsonb)`, [payloadLot]);
        if (taille < PAQUET) break;
      }
      await ancienne.query('CLOSE m_copie');
      // Compteurs (ord, seq…) : repartent après la plus grande valeur reprise.
      const { rows: compteurs } = await neuve.query(
        'SELECT col, pg_get_serial_sequence($1::text, col) AS seq FROM unnest($2::text[]) AS c(col)',
        [refCible, communes],
      );
      for (const { col, seq } of compteurs) {
        if (seq) await neuve.query(`SELECT setval($1, coalesce((SELECT max(${q(col)}) FROM ${refCible}), 0) + 1, false)`, [seq]);
      }
      // Vérification : mêmes lignes, mêmes valeurs (hors M_store et hors M_object_meta réécrit par renommage de tables).
      if (!estStore && !(estMeta && mapMeta?.size)) {
        const [a, b] = [await empreinte(ancienne, source, communes, cle, apres, avantTypes, schemaSource), await empreinte(neuve, table, communes, cle, apres, null, sch)];
        if (a.n !== b.n || a.md5 !== b.md5) throw new Error(`Rechargement arrêté : ${table} diffère après la copie (${a.n} → ${b.n} lignes).`);
      }
      releve.tables.push({ table, ...(source !== table ? { source } : {}), lignes });
    }
    if (tablesMigrees.length) releve.tablesMigrees = tablesMigrees;
    if (colonnesMigrees.length) releve.colonnesMigrees = colonnesMigrees;
    if (tablesRenommeesEffectives.size) releve.tablesRenommees = Object.fromEntries(tablesRenommeesEffectives);
    for (const migration of migrations) {
      if (migration.estActive && !migration.estActive(tablesDuPlan)) continue;
      const bilan = await migration.executer({ ancienne, neuve, plan, releve });
      if (bilan && typeof bilan === 'object') Object.assign(releve, bilan);
    }
    await ancienne.query('COMMIT');
    return releve;
  } finally {
    await ancienne.end();
  }
}

/** Alias conservé pour compatibilité : exécute `m_reloadFrom` (100 % autonome par défaut). */
export const rechargerDepuis = m_reloadFrom;
