// CODE D'INSTALLATION DE LA BASE — la base est-elle installée par les scripts à jour ? Lu par « npm run base:verifier »,
// par la mise à jour de la base et par le travail de la nuit.
import { planDInstallation } from '../moteur/m_installer.mjs';
import { CLE_VERSION, versionInstallation } from '../moteur/m_version.mjs';
import { schemaFinancementDe } from '../installation/financement.mjs';
import { verifierMoteurExploitation } from '../installation/programme-exploitation.mjs';
import { avecClient } from './sauvegarde.mjs';

const q = (nom) => `"${String(nom).replaceAll('"', '""')}"`;

export async function verifier(url) {
  const attendu = versionInstallation();
  const plan = await planDInstallation();
  return avecClient(url, async (c) => {
    const hasM = Boolean((await c.query(`SELECT to_regclass('"M_store"') AS t`)).rows[0].t);
    const hasParam = !hasM && Boolean((await c.query(`SELECT to_regclass('"PARAM_store"') AS t`)).rows[0].t);
    if (!hasM && !hasParam) return { installee: false, message: 'Base non installée.' };
    const p = hasM ? 'M' : 'PARAM';
    const vueGar = hasM ? '"M_VIEW_garanties"' : '"VIEW_PARAM_garanties"';
    const vueOrph = hasM ? '"M_VIEW_orphelins"' : '"VIEW_PARAM_orphelins"';
    const version = (await c.query(`SELECT value FROM "${p}_store" WHERE key = $1`, [CLE_VERSION])).rows[0]?.value;
    const tables = new Set((await c.query(`SELECT table_name FROM "${p}_tables"`)).rows.map((r) => r.table_name));
    const manquantes = hasM ? plan.filter((t) => !tables.has(t.table)).map((t) => t.table) : [];
    const compte = async (sql) => (await c.query(sql)).rows[0].n;
    const { rows: [schRow] } = await c.query('SELECT current_schema() AS sch');
    const schemaFinancement = schemaFinancementDe(schRow?.sch || 'public');
    let financement = { schema: schemaFinancement, installe: false, version: null, anomalies: 0 };
    if (tables.has('M_envelopes')) {
      const fObjs = (await c.query('SELECT to_regclass($1) AS t', [`${q(schemaFinancement)}."F_objects"`])).rows[0]?.t;
      if (fObjs) {
        const fVer = (await c.query(`SELECT ${q(schemaFinancement)}."F_FUNC_version_code"() AS v`)).rows[0]?.v ?? null;
        const fAnom = await compte(`SELECT count(*)::int AS n FROM ${q(schemaFinancement)}."F_VIEW_integrity"`);
        financement = { schema: schemaFinancement, installe: true, version: fVer, anomalies: fAnom };
      }
    }
    const financementOk = !tables.has('M_envelopes') || (financement.installe && financement.anomalies === 0);
    const exploitation = await verifierMoteurExploitation(c, schRow?.sch || 'public');
    const exploitationOk = !exploitation.installe || exploitation.anomalies === 0;
    const { rows: [cacheStat] } = await c.query(`
      SELECT
        (SELECT count(*)::int FROM "${p}_empreintes") AS empreintes,
        (SELECT count(*)::int FROM "${p}_lancements") AS lancements,
        coalesce((SELECT sum(n_dead_tup)::bigint FROM pg_stat_user_tables
          WHERE schemaname = current_schema() AND (relname ~ '^[A-Z]+_(ent|res)_' OR relname IN ('${p}_empreintes', '${p}_lancements', 'M_versions'))), 0) AS "tuplesMorts",
        coalesce((SELECT sum(pg_total_relation_size(relid))::bigint FROM pg_stat_user_tables
          WHERE schemaname = current_schema() AND (relname ~ '^[A-Z]+_(ent|res)_' OR relname IN ('${p}_empreintes', '${p}_lancements', 'M_versions'))), 0) AS "tailleOctets"`);
    return {
      installee: true,
      aJour: hasM && version ? JSON.parse(version) === attendu && financementOk && exploitationOk : false,
      version: version ? JSON.parse(version) : null,
      versionDesScripts: attendu,
      tablesManquantes: manquantes,
      financement,
      exploitation,
      colonnes: await compte(`SELECT count(*)::int AS n FROM "${p}_colonnes"`),
      objetsSql: await compte(`SELECT count(*)::int AS n FROM "${p}_objets_sql"`),
      lectures: await compte(`SELECT count(*)::int AS n FROM "${p}_lectures"`),
      garanties: await compte(`SELECT count(*)::int AS n FROM ${vueGar}`),
      garantiesNonValidees: await compte(`SELECT count(*)::int AS n FROM ${vueGar} WHERE NOT validee`),
      liensCasses: await compte(`SELECT count(*)::int AS n FROM ${vueOrph}`),
      cache: {
        empreintes: cacheStat.empreintes,
        lancements: cacheStat.lancements,
        tuplesMorts: Number(cacheStat.tuplesMorts),
        tailleOctets: Number(cacheStat.tailleOctets),
      },
    };
  });
}
