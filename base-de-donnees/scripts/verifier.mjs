// CODE D'INSTALLATION DE LA BASE — la base est-elle installée par les scripts à jour ? Lu par « npm run base:verifier »,
// par la mise à jour de la base et par le travail de la nuit.
import { planDInstallation } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { CLE_VERSION, versionInstallation } from '../../m_moteur/base-de-donnees/m_version.mjs';
import { schemaFinancementDe, verifierIntegriteFinancement } from '../installation/financement.mjs';
import { verifierMoteurExploitation } from '../installation/programme-exploitation.mjs';
import { avecClient } from './sauvegarde.mjs';

/** Noms du catalogue du moteur, du plus récent au plus ancien : une base d'avant une mise à niveau se vérifie encore. */
const CATALOGUES = [
  { store: 'M_store', tables: 'M_tables', columns: 'M_columns', objects: 'M_sql_objects', readings: 'M_readings',
    fingerprints: 'M_fingerprints', runs: 'M_runs', guarantees: 'M_VIEW_guarantees', orphans: 'M_VIEW_orphans' },
  { store: 'M_store', tables: 'M_tables', columns: 'M_colonnes', objects: 'M_objets_sql', readings: 'M_lectures',
    fingerprints: 'M_empreintes', runs: 'M_lancements', guarantees: 'M_VIEW_garanties', orphans: 'M_VIEW_orphelins' },
  { store: 'PARAM_store', tables: 'PARAM_tables', columns: 'PARAM_colonnes', objects: 'PARAM_objets_sql', readings: 'PARAM_lectures',
    fingerprints: 'PARAM_empreintes', runs: 'PARAM_lancements', guarantees: 'VIEW_PARAM_garanties', orphans: 'VIEW_PARAM_orphelins' },
];

const q = (nom) => `"${String(nom).replaceAll('"', '""')}"`;

export async function verifier(url) {
  const attendu = versionInstallation();
  const plan = await planDInstallation();
  return avecClient(url, async (c) => {
    let noms = null;
    for (const c2 of CATALOGUES) {
      if (!noms && (await c.query('SELECT to_regclass($1) AS s, to_regclass($2) AS t', [q(c2.store), q(c2.columns)])).rows.every((r) => r.s && r.t)) noms = c2;
    }
    if (!noms) return { installee: false, message: 'Base non installée.' };
    const actuelle = noms === CATALOGUES[0];
    const version = (await c.query(`SELECT value FROM ${q(noms.store)} WHERE key = $1`, [CLE_VERSION])).rows[0]?.value;
    const tables = new Set((await c.query(`SELECT table_name FROM ${q(noms.tables)}`)).rows.map((r) => r.table_name));
    const manquantes = actuelle ? plan.filter((t) => !tables.has(t.table)).map((t) => t.table) : [];
    const compte = async (sql) => (await c.query(sql)).rows[0].n;
    const { rows: [schRow] } = await c.query('SELECT current_schema() AS sch');
    const schemaFinancement = schemaFinancementDe(schRow?.sch || 'public');
    let financement = { schema: schemaFinancement, installe: false, version: null, anomalies: 0, dependancesExternesSql: 0, hermetique: false };
    if (actuelle && tables.has('M_envelopes')) {
      financement = await verifierIntegriteFinancement(c, schRow?.sch || 'public');
    }
    const financementOk = !tables.has('M_envelopes') || (financement.installe && financement.anomalies === 0 && financement.hermetique);
    // Les schémas voisins d'une base d'avant la mise à niveau ne se vérifient qu'après elle.
    const exploitation = actuelle ? await verifierMoteurExploitation(c, schRow?.sch || 'public') : { installe: false, anomalies: 0 };
    const exploitationOk = !exploitation.installe || exploitation.anomalies === 0;
    const { rows: [cacheStat] } = await c.query(`
      SELECT
        (SELECT count(*)::int FROM ${q(noms.fingerprints)}) AS empreintes,
        (SELECT count(*)::int FROM ${q(noms.runs)}) AS lancements,
        coalesce((SELECT sum(n_dead_tup)::bigint FROM pg_stat_user_tables
          WHERE schemaname = current_schema() AND (relname ~ '^[A-Z]+_(ent|res)_' OR relname IN ('${noms.fingerprints}', '${noms.runs}', 'M_versions'))), 0) AS "tuplesMorts",
        coalesce((SELECT sum(pg_total_relation_size(relid))::bigint FROM pg_stat_user_tables
          WHERE schemaname = current_schema() AND (relname ~ '^[A-Z]+_(ent|res)_' OR relname IN ('${noms.fingerprints}', '${noms.runs}', 'M_versions'))), 0) AS "tailleOctets"`);
    return {
      installee: true,
      aJour: actuelle && version ? JSON.parse(version) === attendu && financementOk && exploitationOk : false,
      version: version ? JSON.parse(version) : null,
      versionDesScripts: attendu,
      tablesManquantes: manquantes,
      financement,
      exploitation,
      colonnes: await compte(`SELECT count(*)::int AS n FROM ${q(noms.columns)}`),
      objetsSql: await compte(`SELECT count(*)::int AS n FROM ${q(noms.objects)}`),
      lectures: await compte(`SELECT count(*)::int AS n FROM ${q(noms.readings)}`),
      garanties: await compte(`SELECT count(*)::int AS n FROM ${q(noms.guarantees)}`),
      garantiesNonValidees: await compte(`SELECT count(*)::int AS n FROM ${q(noms.guarantees)} WHERE NOT validee`),
      liensCasses: await compte(`SELECT count(*)::int AS n FROM ${q(noms.orphans)}`),
      cache: {
        empreintes: cacheStat.empreintes,
        lancements: cacheStat.lancements,
        tuplesMorts: Number(cacheStat.tuplesMorts),
        tailleOctets: Number(cacheStat.tailleOctets),
      },
    };
  });
}
