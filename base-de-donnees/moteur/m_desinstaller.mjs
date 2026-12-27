// CODE D'INSTALLATION DU MOTEUR — désinstallateur propre et symétrique à `f_uninstall` (`M_`).
// 100 % autonome (zéro import produit Forecast) :
//   - `data: false` (défaut) : retire tout le code du moteur (triggers `M_TRIG_*`, procédures, vues, fonctions,
//     tables de cache `*_res_*` et tables techniques de catalogues/calculs) tout en PRÉSERVANT 100 % des
//     données applicatives (`M_tables`, `M_details`, `REG_*`, `SY_*`, `M_store`, `M_partitions`, `M_journal`,
//     `M_objet_meta`, `M_snapshots*`, `M_interfaces`, `M_app_*`) pour permettre une réinstallation par `restaurerCode: true`.
//   - `data: true` : retire également les tables de données et, si le schéma cible est vide (et ≠ `public`),
//     supprime automatiquement le schéma.
//   - Protection anti-`CASCADE` absolue : aucun `DROP ... CASCADE` ; toute dépendance externe (vue hôte,
//     clé étrangère tierce, fonction hôte) bloque net avec PostgreSQL `SQLSTATE 2BP01` et annule la transaction.
import pg from 'pg';
import { q } from '../../api/src/moteur/m_stockage/m_tables_noms.mjs';
import { M_TABLES_BASE } from './m_tables.mjs';
import { CLE_VERSION } from './m_version.mjs';

/** Tables de cache et de code/catalogues retirées lors d'un retrait `data: false` (les données restent intactes). */
const M_TABLES_CODE_SEUL = Object.freeze([
  'M_lancements',
  'M_empreintes',
  'M_versions',
  'M_limites',
  'M_lectures',
  'M_objets_sql',
  'M_procedures',
  'M_traitements',
  'M_formules',
  'M_reglages',
  'M_listes',
  'M_diagnostics',
  'M_transitions',
  'M_etats',
]);

/** Toutes les tables techniques déclarées dans `M_TABLES_BASE` (pour le retrait intégral `data: true`). */
const M_TABLES_TECHNIQUES_TOUTES = Object.freeze(
  Array.from(M_TABLES_BASE.matchAll(/CREATE TABLE "(\w+)"/g), (m) => m[1]),
);

const estClientPg = (x) => Boolean(x && typeof x === 'object' && typeof x.query === 'function');
const qual = (sch, nom) => `${q(sch)}.${q(nom)}`;

async function tableExisteDans(client, sch, nom) {
  const { rows: [r] } = await client.query(
    `SELECT EXISTS (
       SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = $1 AND c.relname = $2 AND c.relkind IN ('r', 'p')
     ) AS ok`,
    [sch, nom],
  );
  return r.ok;
}

/**
 * Exécute une liste de requêtes `DROP` SANS `CASCADE` en résolvant l'ordre topologique des dépendances internes
 * par passes successives (`SAVEPOINT`). Si une passe complète ne fait aucun progrès, la première requête restante
 * est exécutée directement hors `SAVEPOINT` afin de remonter l'erreur PostgreSQL exacte (`SQLSTATE 2BP01`).
 */
async function supprimerSansCascade(client, items) {
  let restants = [...items];
  let supprimes = 0;
  while (restants.length) {
    const suivants = [];
    let progres = false;
    for (const item of restants) {
      await client.query('SAVEPOINT m_desinst_item');
      try {
        await client.query(item.sql);
        await client.query('RELEASE SAVEPOINT m_desinst_item');
        supprimes += 1;
        progres = true;
      } catch (err) {
        await client.query('ROLLBACK TO SAVEPOINT m_desinst_item');
        await client.query('RELEASE SAVEPOINT m_desinst_item');
        if (err?.code === '2BP01') {
          suivants.push(item);
        } else {
          throw err;
        }
      }
    }
    if (!progres) {
      // Dépendance externe réelle : relancer sans SAVEPOINT pour remonter le 2BP01 exact.
      await client.query(suivants[0].sql);
    }
    restants = suivants;
  }
  return supprimes;
}

/**
 * Désinstalle le moteur `M_` d'un schéma PostgreSQL, symétriquement à `f_uninstall`.
 *
 * @param {string | pg.Client} urlOuClient URL PostgreSQL ou client `pg` déjà connecté
 * @param {{
 *   data?: boolean,
 *   schema?: string | null,
 *   supprimerSchema?: boolean,
 *   transaction?: boolean,
 * }} [options]
 */
export async function m_desinstallerAutonome(urlOuClient, {
  data = false,
  schema = null,
  supprimerSchema = true,
  transaction = true,
} = {}) {
  const autonome = !estClientPg(urlOuClient);
  const client = autonome ? new pg.Client({ connectionString: urlOuClient }) : urlOuClient;
  if (autonome) await client.connect();
  try {
    if (transaction) await client.query('BEGIN');
    const targetSchema = schema || (await client.query('SELECT current_schema() AS s')).rows[0].s;
    if (!targetSchema) {
      if (transaction) await client.query('COMMIT');
      return { desinstalle: false, schema: null, data, schemaSupprime: false, triggers: 0, procedures: 0, fonctions: 0, vues: 0, tables: 0 };
    }

    // Verrou consultatif exclusif sur le schéma (symétrique à `f_exclusively`).
    await client.query(`SELECT pg_advisory_xact_lock(hashtext('m_desinstaller:' || $1))`, [targetSchema]);

    const { rows: [present] } = await client.query(
      `SELECT (
         EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                 WHERE n.nspname = $1 AND c.relname IN ('M_tables', 'M_store', 'M_procedures', 'M_objets_sql'))
         OR EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                    WHERE n.nspname = $1 AND p.proname = 'M_FUNC_version_code')
       ) AS oui`,
      [targetSchema],
    );
    if (!present.oui) {
      if (transaction) await client.query('COMMIT');
      return { desinstalle: false, schema: targetSchema, data, schemaSupprime: false, triggers: 0, procedures: 0, fonctions: 0, vues: 0, tables: 0 };
    }

    // 0. Inventaire dynamique des objets enregistrés dans les catalogues moteur (si présents).
    const nomsProcedures = new Set();
    const nomsFonctions = new Set();
    const nomsVues = new Set();
    const tablesCache = new Set();
    /** @type {Array<{ schema: string, table: string }>} */
    const tablesEntites = [];
    const schemaParTable = new Map();
    const schemasSecondaires = new Set();
    const tablesDetails = new Set();
    const relationsFks = [];

    if (await tableExisteDans(client, targetSchema, 'M_tables')) {
      const { rows } = await client.query(`SELECT table_name, schema_name FROM ${qual(targetSchema, 'M_tables')}`);
      for (const r of rows) {
        const sch = r.schema_name || targetSchema;
        schemaParTable.set(r.table_name, sch);
        if (sch !== targetSchema) schemasSecondaires.add(sch);
        if (data) tablesEntites.push({ schema: sch, table: r.table_name });
      }
    }
    if (await tableExisteDans(client, targetSchema, 'M_procedures')) {
      const { rows } = await client.query(`SELECT nom, section, "fonctionCalcul", "tableResultat" FROM ${qual(targetSchema, 'M_procedures')}`);
      for (const r of rows) {
        nomsProcedures.add(r.nom);
        if (r.section) nomsProcedures.add(`PROC_${r.section}_lot`);
        if (r.fonctionCalcul) nomsFonctions.add(r.fonctionCalcul);
        if (r.tableResultat) tablesCache.add(r.tableResultat);
      }
    }
    if (await tableExisteDans(client, targetSchema, 'M_traitements')) {
      const { rows } = await client.query(`SELECT nom FROM ${qual(targetSchema, 'M_traitements')}`);
      for (const r of rows) nomsFonctions.add(r.nom);
    }
    if (await tableExisteDans(client, targetSchema, 'M_objets_sql')) {
      const { rows } = await client.query(`SELECT nom, sorte FROM ${qual(targetSchema, 'M_objets_sql')}`);
      for (const r of rows) {
        if (r.sorte === 'procedure') nomsProcedures.add(r.nom);
        else if (r.sorte === 'fonction') nomsFonctions.add(r.nom);
        else if (r.sorte === 'vue') nomsVues.add(r.nom);
        else if (r.sorte === 'table') tablesCache.add(r.nom);
      }
    }
    if (data) {
      if (await tableExisteDans(client, targetSchema, 'M_relations')) {
        const { rows } = await client.query(`SELECT nom, table_name FROM ${qual(targetSchema, 'M_relations')}`);
        for (const r of rows) relationsFks.push({ ...r, schema: schemaParTable.get(r.table_name) || targetSchema });
      }
      if (await tableExisteDans(client, targetSchema, 'M_details')) {
        const { rows } = await client.query(`SELECT detail_table FROM ${qual(targetSchema, 'M_details')}`);
        for (const r of rows) tablesDetails.add(r.detail_table);
      }
    }

    // 1. Retrait des triggers moteur (`M_TRIG_*`) sur toutes les tables du schéma principal et des tables secondaires gérées.
    const secondaryPairs = [...schemaParTable.entries()].filter(([, sch]) => sch !== targetSchema);
    const secondarySchemasArr = secondaryPairs.map(([, sch]) => sch);
    const secondaryTablesArr = secondaryPairs.map(([tab]) => tab);
    const { rows: trigs } = await client.query(
      `SELECT n.nspname AS sch, c.relname AS tab, tg.tgname AS trg
       FROM pg_trigger tg
       JOIN pg_class c ON c.oid = tg.tgrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE NOT tg.tgisinternal AND tg.tgname LIKE 'M\\_TRIG\\_%'
         AND (
           n.nspname = $1
           OR (n.nspname, c.relname) IN (
             SELECT s, t FROM unnest($2::text[], $3::text[]) AS p(s, t)
           )
         )
       ORDER BY n.nspname, c.relname, tg.tgname`,
      [targetSchema, secondarySchemasArr, secondaryTablesArr],
    );
    for (const { sch, tab, trg } of trigs) {
      await client.query(`DROP TRIGGER IF EXISTS ${q(trg)} ON ${qual(sch, tab)}`);
    }

    // 2. Retrait des procédures moteur et générées (sans CASCADE).
    const { rows: procsDb } = await client.query(
      `SELECT p.proname AS nom, pg_get_function_identity_arguments(p.oid) AS args
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = $1 AND p.prokind = 'p'
         AND (p.proname LIKE 'M\\_PROC\\_%' OR p.proname = ANY($2::text[]))
       ORDER BY p.proname`,
      [targetSchema, [...nomsProcedures]],
    );
    const procedures = await supprimerSansCascade(
      client,
      procsDb.map((p) => ({ sql: `DROP PROCEDURE ${qual(targetSchema, p.nom)}(${p.args})` })),
    );

    // 3. Retrait des vues et fonctions moteur (sans CASCADE, résolution topologique par SAVEPOINT).
    //    On rassemble vues + fonctions ensemble car une fonction SQL peut référencer une vue (ex. M_EXT_0_*)
    //    et une vue peut appeler une fonction SQL (ex. M_VIEW_orphelins ou vue métier).
    const { rows: vuesDb } = await client.query(
      `SELECT c.relname AS nom
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = $1 AND c.relkind = 'v'
         AND (c.relname LIKE 'M\\_VIEW\\_%' OR c.relname LIKE 'M\\_EXT\\_%' OR c.relname = ANY($2::text[]))
       ORDER BY c.relname`,
      [targetSchema, [...nomsVues]],
    );
    const { rows: funcsDb } = await client.query(
      `SELECT p.proname AS nom, pg_get_function_identity_arguments(p.oid) AS args
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = $1 AND p.prokind = 'f'
         AND (p.proname LIKE 'M\\_FUNC\\_%' OR p.proname LIKE 'M\\_EXT\\_%' OR p.proname = ANY($2::text[]))
       ORDER BY p.proname`,
      [targetSchema, [...nomsFonctions]],
    );
    const codeItems = [
      ...vuesDb.map((v) => ({ sorte: 'vue', sql: `DROP VIEW ${qual(targetSchema, v.nom)}` })),
      ...funcsDb.map((f) => ({ sorte: 'fonction', sql: `DROP FUNCTION ${qual(targetSchema, f.nom)}(${f.args})` })),
    ];
    await supprimerSansCascade(client, codeItems);
    const vues = vuesDb.length;
    const fonctions = funcsDb.length;

    // 4. Retrait des tables : cache + code seul (`data: false`), ou toutes les tables + données (`data: true`).
    let tables = 0;
    if (!data) {
      // Préserver 100 % des données, retirer uniquement les tables de cache/code et la marque `@installation`.
      const { rows: resExtra } = await client.query(
        `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename ~ '^[A-Z]+_(ent|res)_'`,
        [targetSchema],
      );
      for (const r of resExtra) tablesCache.add(r.tablename);
      const aSupprimer = [...new Set([...tablesCache, ...M_TABLES_CODE_SEUL])];
      const existantes = [];
      for (const nom of aSupprimer) {
        if (await tableExisteDans(client, targetSchema, nom)) existantes.push({ sql: `DROP TABLE ${qual(targetSchema, nom)}` });
      }
      tables = await supprimerSansCascade(client, existantes);
      if (await tableExisteDans(client, targetSchema, 'M_store')) {
        await client.query(`DELETE FROM ${qual(targetSchema, 'M_store')} WHERE key = $1`, [CLE_VERSION]);
      }
    } else {
      // Retirer les FK déclarées entre tables d'entités du moteur (les FK externes éventuelles continuent de bloquer en 2BP01).
      for (const fk of relationsFks) {
        if (await tableExisteDans(client, fk.schema, fk.table_name)) {
          await client.query(`ALTER TABLE ${qual(fk.schema, fk.table_name)} DROP CONSTRAINT IF EXISTS ${q(fk.nom)}`);
        }
      }
      const { rows: resExtra } = await client.query(
        `SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename ~ '^[A-Z]+_(ent|res)_'`,
        [targetSchema],
      );
      for (const r of resExtra) tablesCache.add(r.tablename);
      const aSupprimerMap = new Map();
      for (const nom of [...tablesCache, ...tablesDetails, ...M_TABLES_TECHNIQUES_TOUTES]) {
        aSupprimerMap.set(`${targetSchema}.${nom}`, { schema: targetSchema, table: nom });
      }
      for (const t of tablesEntites) {
        aSupprimerMap.set(`${t.schema}.${t.table}`, t);
      }
      const existantes = [];
      for (const { schema: sch, table: nom } of aSupprimerMap.values()) {
        if (await tableExisteDans(client, sch, nom)) existantes.push({ sql: `DROP TABLE ${qual(sch, nom)}` });
      }
      tables = await supprimerSansCascade(client, existantes);
    }

    // 5. Si `data: true` et schéma vide (hors `public`), suppression propre du schéma principal et des schémas secondaires vides (sans CASCADE).
    let schemaSupprime = false;
    const schemasSecondairesSupprimes = [];
    const supprimerSiVide = async (sch) => {
      if (sch === 'public') return false;
      const { rows: [reste] } = await client.query(
        `SELECT (
           EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = $1)
           OR EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = $1)
         ) AS oui`,
        [sch],
      );
      if (!reste.oui) {
        await client.query(`DROP SCHEMA ${q(sch)}`);
        return true;
      }
      return false;
    };
    if (data && supprimerSchema) {
      for (const sch of schemasSecondaires) {
        if (await supprimerSiVide(sch)) schemasSecondairesSupprimes.push(sch);
      }
      schemaSupprime = await supprimerSiVide(targetSchema);
    }

    if (transaction) await client.query('COMMIT');
    return {
      desinstalle: true,
      schema: targetSchema,
      data,
      schemaSupprime,
      ...(schemasSecondairesSupprimes.length ? { schemasSecondairesSupprimes } : {}),
      triggers: trigs.length,
      procedures,
      fonctions,
      vues,
      tables,
    };
  } catch (err) {
    if (transaction) await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    if (autonome) await client.end();
  }
}

/** Alias court symétrique à `f_uninstall`. */
export const m_desinstaller = m_desinstallerAutonome;
