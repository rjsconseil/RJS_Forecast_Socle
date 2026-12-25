// CODE D'INSTALLATION DE LA BASE — Migration Pureté Moteur V3+ :
//   1. M_envelopes.{taskFundingRequired, taskCostMode, hourlyRateCents, essential} → table détail N2 `FN_envelope_rules`.
//   2. M_closures.{patrimoineId, capitalizationId} retirés du schéma moteur : lien canonique porté par
//      `PT_capitalizations` (sourceKind = 'closure', sourceId = closure.id) et historisé dans `M_snapshots.payload`.
import { COMPORTEMENTS_PAR_DEFAUT } from '../../schema/details.mjs';
import { colonnes, existe } from './introspection.mjs';
import { q } from '../../../api/src/moteur/m_stockage/m_tables_noms.mjs';

const COLONNES_V3_PURETE = new Map([
  ['M_closures', new Set(['patrimoineId', 'capitalizationId'])],
  ['CL_closures', new Set(['patrimoineId', 'capitalizationId'])],
  ['M_envelopes', new Set(['taskFundingRequired', 'taskCostMode', 'hourlyRateCents', 'essential'])],
  ['FN_envelopes', new Set(['taskFundingRequired', 'taskCostMode', 'hourlyRateCents', 'essential'])],
]);

async function executerPureteMoteur({ ancienne, neuve, plan, releve }) {
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  const stats = {};
  const estAbsente = (table) => Boolean(releve.tables.find((t) => t.table === table)?.absente);
  const colsDe = async (table) => (table && (await existe(ancienne, table)) ? new Set((await colonnes(ancienne, table)).map((c) => c.col)) : new Set());
  const sourceDe = async (...noms) => {
    for (const n of noms) if (await existe(ancienne, n)) return n;
    return null;
  };

  // 1. M_envelopes.{taskFundingRequired, taskCostMode, hourlyRateCents, essential} → FN_envelope_rules.
  if (tablesDuPlan.has('M_envelopes') && estAbsente('FN_envelope_rules')) {
    const srcEnv = await sourceDe('M_envelopes', 'FN_envelopes');
    if (srcEnv) {
      const colsE = await colsDe(srcEnv);
      if (colsE.has('taskFundingRequired') || colsE.has('taskCostMode') || colsE.has('hourlyRateCents') || colsE.has('essential')) {
        const expr = (col, fallback) => (colsE.has(col) ? q(col) : fallback);
        const { rows } = await ancienne.query(`
          SELECT id,
                 coalesce(${expr('taskFundingRequired', 'false')}, false) AS "taskFundingRequired",
                 CASE WHEN ${expr('taskCostMode', 'NULL::text')} = 'time-spent' THEN 'time-spent' ELSE 'time-left' END AS "taskCostMode",
                 ${expr('hourlyRateCents', 'NULL::bigint')} AS "hourlyRateCents",
                 coalesce(${expr('essential', 'false')}, false) AS essential
          FROM ${q(srcEnv)}
          ORDER BY ord
        `);
        if (rows.length) {
          const ids = rows.map((r) => r.id);
          const vals = rows.map((r) => ({
            taskFundingRequired: Boolean(r.taskFundingRequired),
            taskCostMode: r.taskCostMode,
            hourlyRateCents: r.hourlyRateCents != null ? Number(r.hourlyRateCents) : null,
            essential: Boolean(r.essential),
            projectKind: 'consumption',
            ...COMPORTEMENTS_PAR_DEFAUT,
          }));
          await neuve.query('CALL "PROC_FN_envelope_rules"($1::text[], $2::jsonb)', [ids, JSON.stringify(vals)]);
          stats.envelopeRules = rows.length;
        }
      }
    }
  }

  // 2. Enrichir M_snapshots.payload avec patrimoineId / capitalizationId historiques si présents dans l'ancienne clôture.
  if (tablesDuPlan.has('M_closures')) {
    const srcClo = await sourceDe('M_closures', 'CL_closures');
    if (srcClo) {
      const colsC = await colsDe(srcClo);
      if (colsC.has('patrimoineId') || colsC.has('capitalizationId')) {
        const exprP = colsC.has('patrimoineId') ? '"patrimoineId"' : 'NULL::text';
        const exprK = colsC.has('capitalizationId') ? '"capitalizationId"' : 'NULL::text';
        const { rows } = await ancienne.query(`
          SELECT id, ${exprP} AS "patrimoineId", ${exprK} AS "capitalizationId"
          FROM ${q(srcClo)}
          WHERE ${exprP} IS NOT NULL OR ${exprK} IS NOT NULL
        `);
        if (rows.length) {
          const upd = await neuve.query(`
            UPDATE "M_snapshots" s
            SET payload = jsonb_strip_nulls(jsonb_build_object(
              'patrimoineId', x."patrimoineId",
              'capitalizationId', x."capitalizationId"
            )) || s.payload
            FROM jsonb_to_recordset($1::jsonb) AS x(id text, "patrimoineId" text, "capitalizationId" text)
            WHERE s.id = x.id
          `, [JSON.stringify(rows)]);
          stats.closuresSnapshotsEnrichis = upd.rowCount;
        }
      }
    }
  }

  return Object.keys(stats).length ? { pureteMoteurV3: stats } : null;
}

export const MIGRATION_V3_PURETE_MOTEUR = Object.freeze({
  id: 'v3-purete-moteur',
  estActive: (tablesDuPlan) => tablesDuPlan.has('M_envelopes') || tablesDuPlan.has('M_closures'),
  tablesMigrees: new Set(),
  colonnesMigrees: COLONNES_V3_PURETE,
  executer: executerPureteMoteur,
});
