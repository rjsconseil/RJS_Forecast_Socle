// Chargement unique des catalogues `PARAM_*` depuis PostgreSQL à l'ouverture (`SgbdEngine.open()`).
// Inverse le sens de vérité (Lot B.6) : PostgreSQL est la source de vérité vivante lue au démarrage en une seule
// transaction `REPEATABLE READ READ ONLY`, puis figée dans `runtime.catalogues` pour toute la durée de vie de
// l'instance. Les fichiers `shared/` restent la source d'installation (`installer.mjs`) et le repli `sansBase`.
import { construireIndexEtats } from '../../../../shared/etats.mjs';
import { construireIndexDiagnostics } from '../../../../shared/diagnostics.mjs';
import { listesDepuisLignes } from '../../../../shared/listes.mjs';
import { parseFormula } from '../calc/formula.mjs';

function indexerDependancesLectures(rows) {
  const graphe = {};
  const parTable = new Map();
  for (const row of rows) {
    const tablesLues = Object.freeze([...(row.tablesLues ?? [])].sort());
    const formulesLues = Object.freeze([...(row.formulesLues ?? [])].sort());
    const reglagesLus = Object.freeze([...(row.reglagesLus ?? [])].sort());
    graphe[row.nom] = Object.freeze({
      procedure: row.procedure ?? null,
      tablesLues,
      formulesLues,
      reglagesLus,
    });
    for (const table of tablesLues) {
      if (!parTable.has(table)) parTable.set(table, []);
      parTable.get(table).push(row.nom);
    }
  }
  const tablesConnues = new Set(parTable.keys());
  for (const [table, lectures] of parTable) parTable.set(table, Object.freeze([...new Set(lectures)].sort()));
  return Object.freeze({
    graphe: Object.freeze(graphe),
    parTable,
    tablesConnues,
  });
}

/**
 * Charge l'ensemble des catalogues `PARAM_*` en un instantané cohérent (`REPEATABLE READ READ ONLY`).
 * Tolère les bases partielles (ex. sous-ensemble de modules sans procédures ni lectures nommées).
 */
export async function chargerCataloguesBase(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const etatsRes = await client.query('SELECT entite, "table", champ, code, "cleListe", libelle, groupes, ordre, initial, terminal FROM "PARAM_etats" ORDER BY "table", champ, ordre');
    const transitionsRes = await client.query('SELECT "table", champ, depuis, vers, condition FROM "PARAM_transitions" ORDER BY "table", champ, depuis, vers');
    const diagnosticsRes = await client.query('SELECT cle, domaine, famille, titre, ou, priorite, ton, "cleTexte", cible, quand, formule, reglage, source, actif FROM "PARAM_diagnostics" ORDER BY domaine, priorite');
    const formulesRes = await client.query('SELECT cle, formule, "sql", origine, sorte, decimales, entrees FROM "PARAM_formules" WHERE origine ORDER BY cle');
    const reglagesRes = await client.query('SELECT cle, type, portee, origine FROM "PARAM_reglages" ORDER BY cle');
    const listesRes = await client.query('SELECT cle, famille, libelle_liste, ordre_liste, code, libelle, ordre, table_etat, champ_etat, application FROM "PARAM_listes" ORDER BY ordre_liste, ordre');
    const entitesRes = await client.query('SELECT table_name, obligatoires, parent FROM "PARAM_entites" ORDER BY table_name');
    const relationsRes = await client.query('SELECT nom, table_name, field_key, column_name, target_table FROM "PARAM_relations" ORDER BY nom');
    const grapheCapRes = await client.query(`SELECT
      to_regprocedure('outils."FUNC_graphe_sql"(text)') IS NOT NULL AS has_graphe,
      to_regclass('"PARAM_procedures"') IS NOT NULL AS has_procs,
      EXISTS (SELECT 1 FROM "PARAM_lectures" LIMIT 1) AS has_lectures`);

    let dependancesLectures = null;
    const cap = grapheCapRes.rows[0];
    if (cap?.has_graphe && cap?.has_procs && cap?.has_lectures) {
      const { rows: depRows } = await client.query(`
        SELECT l.nom, l.procedure,
               CASE WHEN l.procedure IS NULL THEN g.tables_lues ELSE p."tablesLues" END AS "tablesLues",
               CASE WHEN l.procedure IS NULL THEN g.formules_lues ELSE p."formulesLues" END AS "formulesLues",
               CASE WHEN l.procedure IS NULL THEN g.reglages_lus ELSE p."reglagesLus" END AS "reglagesLus"
        FROM "PARAM_lectures" l
        LEFT JOIN "PARAM_procedures" p ON p.nom = l.procedure
        LEFT JOIN LATERAL outils."FUNC_graphe_sql"(l.texte) g ON l.procedure IS NULL
        ORDER BY l.nom COLLATE "C"
      `);
      if (depRows.length && depRows.every((r) => r.tablesLues?.length)) {
        dependancesLectures = indexerDependancesLectures(depRows);
      }
    }
    await client.query('COMMIT');

    const etats = etatsRes.rows.length ? construireIndexEtats(etatsRes.rows, transitionsRes.rows) : null;
    const diagnostics = diagnosticsRes.rows.length ? construireIndexDiagnostics(diagnosticsRes.rows) : null;

    const formulesOrigine = new Map();
    for (const r of formulesRes.rows) {
      let ast = null;
      try { ast = parseFormula(r.formule); } catch { /* formule invalide ignorée */ }
      formulesOrigine.set(r.cle, Object.freeze({
        cle: r.cle,
        formule: r.formule,
        sql: r.sql,
        sorte: r.sorte,
        decimales: r.decimales === null ? null : Number(r.decimales),
        entrees: Object.freeze([...(r.entrees ?? [])]),
        ast,
      }));
    }

    const reglages = new Map(
      reglagesRes.rows.map((r) => [r.cle, Object.freeze({ cle: r.cle, type: r.type, portee: r.portee, origine: r.origine })]),
    );

    const listes = listesRes.rows.length ? listesDepuisLignes(listesRes.rows) : null;
    const listesParCle = listes ? new Map(listes.map((l) => [l.key, l])) : null;
    const tablesListesOrigine = listes
      ? new Map(listes.map((l) => [l.key, Object.freeze(Object.fromEntries(l.valeurs.map((x) => [x.cle, x.libelle])))]))
      : null;

    const entites = new Map(
      entitesRes.rows.map((r) => [r.table_name, Object.freeze({ table: r.table_name, obligatoires: Object.freeze([...(r.obligatoires ?? [])]), parent: Boolean(r.parent) })]),
    );
    const relations = Object.freeze(relationsRes.rows.map((r) => Object.freeze({ ...r })));

    return Object.freeze({
      etats,
      diagnostics,
      formulesOrigine,
      reglages,
      listes,
      listesParCle,
      tablesListesOrigine,
      entites,
      relations,
      dependancesLectures,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
