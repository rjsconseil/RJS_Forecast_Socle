// CODE D'INSTALLATION DE LA BASE — rechargement des données d'une ancienne base dans une base neuve, pendant son
// installation (même transaction : si une seule vérification échoue, la base neuve n'existe pas).
// Cadre invariant : toute règle de migration historique (tables/colonnes reprises ailleurs et peuplement idempotent)
// est déclarée dans `migrations/index.mjs`.
// Précautions : une colonne de l'ancienne base absente de la neuve qui porte une valeur ARRÊTE le rechargement (rien
// ne se perd en silence), sauf si une migration active la revendique explicitement ; un champ rangé dans une autre
// colonne arrête aussi le rechargement. Après la copie, chaque table est comparée ligne à ligne (compte + md5).
import pg from 'pg';
import { q } from '../../api/src/socle/data/engines/tables.mjs';
import { DETAILS } from '../schema/details.mjs';
import { catalogue, clePrimaire, colonnes, empreinte, existe } from './migrations/introspection.mjs';
import { collecterAutorisationsMigrations, MIGRATIONS } from './migrations/index.mjs';

const NON_REPRISES = new Set(['PARAM_tables', 'PARAM_entites', 'PARAM_relations', 'PARAM_colonnes', 'PARAM_details', 'PARAM_objets_sql', 'PARAM_lectures', 'PARAM_limites',
  'PARAM_empreintes', 'PARAM_lancements', 'PARAM_formules', 'PARAM_reglages', 'PARAM_listes', 'PARAM_familles_entrees', 'PARAM_procedures',
  'PARAM_etats', 'PARAM_transitions', 'PARAM_diagnostics']);
const CLES_DE_L_INSTALLATEUR = ['@installation', '@payloadSchemaVersion'];
const PAQUET = 2000;

/**
 * Recharge dans `neuve` (connexion en transaction, base installée sans données) les données de l'ancienne base.
 * Rend le relevé table par table : lignes reprises, colonnes vides abandonnées, tables laissées de côté,
 * et bilans des migrations déclaratives exécutées.
 */
export async function rechargerDepuis(ancienneUrl, neuve, plan) {
  const ancienne = new pg.Client({ connectionString: ancienneUrl });
  await ancienne.connect();
  const releve = { tables: [], laissees: [], colonnesVidesAbandonnees: [] };
  const tablesMigrees = [];
  const colonnesMigrees = [];
  try {
    await ancienne.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const tablesDuPlan = new Set(plan.map((t) => t.table));
    const { tablesAutorisees, colonnesAutorisees } = collecterAutorisationsMigrations(tablesDuPlan);
    const detailsDuPlan = DETAILS.filter((d) => tablesDuPlan.has(d.parent)).map((d) => d.table);
    const aReprendre = [...plan.map((t) => t.table), ...detailsDuPlan, 'PARAM_objet_meta', 'PARAM_partitions', 'PARAM_journal', 'PARAM_store'];
    const { rows: toutes } = await ancienne.query(`SELECT relname FROM pg_class
      WHERE relnamespace = current_schema()::regnamespace AND relkind = 'r' ORDER BY 1`);
    const prevues = new Set([...aReprendre, ...NON_REPRISES]);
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
    for (const table of aReprendre) {
      if (!(await existe(ancienne, table))) { releve.tables.push({ table, lignes: 0, absente: true }); continue; }
      const avant = await colonnes(ancienne, table);
      const avantTypes = new Map(avant.map((c) => [c.col, c.type]));
      const apres = new Map((await colonnes(neuve, table)).map((c) => [c.col, c.type]));
      const communes = avant.map((c) => c.col).filter((c) => apres.has(c));
      const autoriseesTable = colonnesAutorisees.get(table);
      // Une colonne qui disparaît ne doit rien porter (sauf colonne revendiquée par une migration active).
      for (const { col } of avant.filter((c) => !apres.has(c.col))) {
        const { rows: [{ n }] } = await ancienne.query(`SELECT count(*)::int AS n FROM ${q(table)} WHERE ${q(col)} IS NOT NULL`);
        if (n) {
          if (autoriseesTable?.has(col)) {
            colonnesMigrees.push(`${table}.${col}`);
            continue;
          }
          throw new Error(`Rechargement arrêté : ${table}.${col} porte ${n} valeur(s) et n’existe plus dans la base neuve.`);
        }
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
        const { rows } = await ancienne.query(`SELECT count(*)::integer AS taille, jsonb_agg(to_jsonb(t))::text AS lot FROM (
          SELECT ${liste} FROM ${q(table)} ${filtre} ORDER BY ${cle.map(q).join(', ')} LIMIT ${PAQUET} OFFSET ${depuis}) t`, params);
        // Le lot reste du texte PostgreSQL de bout en bout : aucun bigint ne passe par un Number.
        const { lot, taille } = rows[0];
        if (!taille) break;
        await neuve.query(`INSERT INTO ${q(table)} (${liste}) SELECT ${liste} FROM jsonb_populate_recordset(NULL::${q(table)}, $1::jsonb)`, [lot]);
        lignes += taille;
        if (taille < PAQUET) break;
      }
      // Compteurs (ord, seq…) : repartent après la plus grande valeur reprise.
      const { rows: compteurs } = await neuve.query(
        'SELECT col, pg_get_serial_sequence($1::text, col) AS seq FROM unnest($2::text[]) AS c(col)',
        [q(table), communes],
      );
      for (const { col, seq } of compteurs) {
        if (seq) await neuve.query(`SELECT setval($1, coalesce((SELECT max(${q(col)}) FROM ${q(table)}), 0) + 1, false)`, [seq]);
      }
      // Vérification : mêmes lignes, mêmes valeurs (converties dans le type de la base neuve).
      if (table !== 'PARAM_store') {
        const [a, b] = [await empreinte(ancienne, table, communes, cle, apres, avantTypes), await empreinte(neuve, table, communes, cle, apres)];
        if (a.n !== b.n || a.md5 !== b.md5) throw new Error(`Rechargement arrêté : ${table} diffère après la copie (${a.n} → ${b.n} lignes).`);
      }
      releve.tables.push({ table, lignes });
    }
    if (tablesMigrees.length) releve.tablesMigrees = tablesMigrees;
    if (colonnesMigrees.length) releve.colonnesMigrees = colonnesMigrees;
    for (const migration of MIGRATIONS) {
      if (!migration.estActive(tablesDuPlan)) continue;
      const bilan = await migration.executer({ ancienne, neuve, plan, releve });
      if (bilan && typeof bilan === 'object') Object.assign(releve, bilan);
    }
    await ancienne.query('COMMIT');
    return releve;
  } finally {
    await ancienne.end();
  }
}
