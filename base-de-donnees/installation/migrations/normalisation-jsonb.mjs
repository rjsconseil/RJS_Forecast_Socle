// CODE D'INSTALLATION DE LA BASE — Migration Normalisation JSONB (tables relationnelles et scalaires typés).
// Déclare ses colonnes JSONB/historiques remplacées et peuple les structures cibles de manière déterministe et idempotente.
import { colonnes, existe } from './introspection.mjs';

const COLONNES_NORMALISEES_JSONB = new Map([
  ['MB_budgets', new Set(['capsCents', 'pendingCapRefs', 'removedCapRefs', 'objectives', 'targetSavingsCents'])],
  ['CL_closures', new Set(['capsCents', 'summary', 'highlights', 'targetSavingsCents'])],
  ['CL_cycle_links', new Set(['closingPlan'])],
  ['CL_bpm_compositions', new Set(['projectLinks'])],
  ['CL_cycles', new Set(['timezone'])],
  ['MB_recurrences', new Set(['dayOfMonth'])],
  ['MQ_operations', new Set(['carriedFrom', 'carriedTo', 'announcedPeriodKey', 'expectedAmountCents', 'expectedDate', 'paidPeriodKey', 'paymentDate'])],
  ['PT_patrimoines', new Set(['projectionSettings', 'annualYieldPercent', 'annualInflationPercent', 'openingStockKnown'])],
  ['PT_capitalizations', new Set(['source'])],
]);

/**
 * Peuplement déterministe et idempotent des tables et colonnes scalaires issues de la normalisation des JSONB
 * structurés (`MB_budget_caps`, `CL_closure_caps`, `CL_closure_projects`, `CL_closing_decisions` et scalaires typés).
 */
async function peuplerNormalisationJsonb(ancienne, neuve, plan, releve) {
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  const stats = {};
  const estAbsente = (table) => Boolean(releve.tables.find((t) => t.table === table)?.absente);
  const colsDe = async (table) => ((await existe(ancienne, table)) ? new Set((await colonnes(ancienne, table)).map((c) => c.col)) : new Set());
  const insererMeta = async (tableName, lot) => {
    const rows = lot.filter((r) => r.provenance != null).map((r) => ({ id: r.id, user_id: r.user_id, provenance: r.provenance }));
    if (!rows.length) return;
    await neuve.query(`
      INSERT INTO "PARAM_objet_meta" (table_name, object_id, user_id, provenance)
      SELECT $1, x.id, x.user_id, x.provenance
      FROM jsonb_to_recordset($2::jsonb) AS x(id text, user_id text, provenance jsonb)
      ON CONFLICT (table_name, object_id) DO UPDATE SET user_id = excluded.user_id, provenance = excluded.provenance
    `, [tableName, JSON.stringify(rows)]);
  };

  // 1. Plafonds de budget : MB_budgets.{capsCents, pendingCapRefs, removedCapRefs} → MB_budget_caps.
  if (tablesDuPlan.has('MB_budget_caps') && estAbsente('MB_budget_caps')) {
    const colsB = await colsDe('MB_budgets');
    if (colsB.has('capsCents') || colsB.has('pendingCapRefs') || colsB.has('removedCapRefs')) {
      const hasCaps = colsB.has('capsCents');
      const hasPending = colsB.has('pendingCapRefs');
      const hasRemoved = colsB.has('removedCapRefs');
      const { rows: [{ lot }] } = await ancienne.query(`
        WITH sources AS (
          ${hasCaps ? `
            SELECT b.user_id, b.id AS budget_id, b.revision, b."createdAt", b."updatedAt", kv.key AS ref,
                   (kv.value)::bigint AS cap_cents, 'active'::text AS state, 1 AS prio
            FROM "MB_budgets" b
            CROSS JOIN LATERAL jsonb_each_text(b."capsCents") AS kv(key, value)
            WHERE b.user_id IS NOT NULL AND jsonb_typeof(b."capsCents") = 'object' AND kv.value IS NOT NULL
          ` : `SELECT NULL::text AS user_id, NULL::text AS budget_id, NULL::bigint AS revision, NULL::timestamptz AS "createdAt", NULL::timestamptz AS "updatedAt", NULL::text AS ref, NULL::bigint AS cap_cents, NULL::text AS state, 1 AS prio WHERE false`}
          ${hasPending ? `
            UNION ALL
            SELECT b.user_id, b.id, b.revision, b."createdAt", b."updatedAt", x.ref, NULL::bigint, 'pending'::text, 2
            FROM "MB_budgets" b
            CROSS JOIN LATERAL jsonb_array_elements_text(b."pendingCapRefs") AS x(ref)
            WHERE b.user_id IS NOT NULL AND jsonb_typeof(b."pendingCapRefs") = 'array'
          ` : ''}
          ${hasRemoved ? `
            UNION ALL
            SELECT b.user_id, b.id, b.revision, b."createdAt", b."updatedAt", x.ref, NULL::bigint, 'removed'::text, 3
            FROM "MB_budgets" b
            CROSS JOIN LATERAL jsonb_array_elements_text(b."removedCapRefs") AS x(ref)
            WHERE b.user_id IS NOT NULL AND jsonb_typeof(b."removedCapRefs") = 'array'
          ` : ''}
        ),
        dedup AS (
          SELECT DISTINCT ON (user_id, budget_id, ref)
            user_id, budget_id, revision, "createdAt", "updatedAt", ref, cap_cents, state
          FROM sources
          WHERE ref IS NOT NULL AND ref <> ''
          ORDER BY user_id, budget_id, ref, prio
        )
        SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS lot FROM (
          SELECT
            'bcap_' || md5(d.user_id || '|' || d.budget_id || '|' || d.ref) AS id,
            d.user_id,
            coalesce(d.revision, 1) AS revision,
            d."createdAt",
            d."updatedAt",
            jsonb_build_object('source', 'migration:norm-jsonb', 'originId', d.budget_id) AS provenance,
            d.budget_id AS "budgetId",
            d.ref AS "costCenterRef",
            d.cap_cents AS "capCents",
            d.state
          FROM dedup d
          ORDER BY d.user_id, d.budget_id, d.ref
        ) t
      `);
      if (lot.length) {
        const cols = `id, user_id, revision, "createdAt", "updatedAt",
          "budgetId", "costCenterRef", "capCents", state`;
        const ins = await neuve.query(
          `INSERT INTO "MB_budget_caps" (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::"MB_budget_caps", $1::jsonb)`,
          [JSON.stringify(lot)],
        );
        await insererMeta('MB_budget_caps', lot);
        stats.budgetCaps = ins.rowCount;
      }
    }
  }

  // 2. Objectifs du budget : MB_budgets.objectives → 4 scalaires typés.
  if (tablesDuPlan.has('MB_budgets')) {
    const colsB = await colsDe('MB_budgets');
    if (colsB.has('objectives')) {
      const { rows: [{ lot }] } = await ancienne.query(`
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id', b.id,
          'savings', (b.objectives ->> 'savingsTargetCents')::bigint,
          'surplusTarget', (b.objectives #>> '{surplus,targetCents}')::bigint,
          'surplusPeriods', (b.objectives #>> '{surplus,periods}')::integer,
          'surplusStartKey', b.objectives #>> '{surplus,startKey}'
        )), '[]'::jsonb) AS lot
        FROM "MB_budgets" b
        WHERE jsonb_typeof(b.objectives) = 'object'
      `);
      if (lot.length) {
        const upd = await neuve.query(`
          UPDATE "MB_budgets" b
          SET "savingsTargetCents" = x.savings,
              "surplusTargetCents" = x."surplusTarget",
              "surplusPeriods" = x."surplusPeriods",
              "surplusStartKey" = x."surplusStartKey"
          FROM jsonb_to_recordset($1::jsonb) AS x(id text, savings bigint, "surplusTarget" bigint, "surplusPeriods" integer, "surplusStartKey" text)
          WHERE b.id = x.id
        `, [JSON.stringify(lot)]);
        stats.budgetObjectives = upd.rowCount;
      }
    }
  }

  // 3. Plafonds figés à la clôture : CL_closures.capsCents → CL_closure_caps.
  if (tablesDuPlan.has('CL_closure_caps') && estAbsente('CL_closure_caps')) {
    const colsC = await colsDe('CL_closures');
    if (colsC.has('capsCents')) {
      const { rows: [{ lot }] } = await ancienne.query(`
        SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS lot FROM (
          SELECT
            'clcp_' || md5(k.user_id || '|' || k.id || '|' || kv.key) AS id,
            k.user_id,
            coalesce(k.revision, 1) AS revision,
            k."createdAt",
            k."updatedAt",
            jsonb_build_object('source', 'migration:norm-jsonb', 'originId', k.id) AS provenance,
            k.id AS "closureId",
            kv.key AS "costCenterRef",
            (kv.value)::bigint AS "capCents"
          FROM "CL_closures" k
          CROSS JOIN LATERAL jsonb_each_text(k."capsCents") AS kv(key, value)
          WHERE k.user_id IS NOT NULL AND jsonb_typeof(k."capsCents") = 'object' AND kv.value IS NOT NULL
          ORDER BY k.ord, kv.key
        ) t
      `);
      if (lot.length) {
        const cols = `id, user_id, revision, "createdAt", "updatedAt",
          "closureId", "costCenterRef", "capCents"`;
        const ins = await neuve.query(
          `INSERT INTO "CL_closure_caps" (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::"CL_closure_caps", $1::jsonb)`,
          [JSON.stringify(lot)],
        );
        await insererMeta('CL_closure_caps', lot);
        stats.closureCaps = ins.rowCount;
      }
    }
  }

  // 4. Projets et synthèses figés à la clôture : CL_closures.bilan/journey → CL_closure_projects + scalaires CL_closures.
  if (tablesDuPlan.has('CL_closure_projects') && estAbsente('CL_closure_projects') && (await existe(ancienne, 'CL_closures'))) {
    const colsC = await colsDe('CL_closures');
    if (colsC.has('bilan')) {
      const { rows: [{ lot: projLot }] } = await ancienne.query(`
        SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS lot FROM (
          SELECT
            'clpr_' || md5(k.user_id || '|' || k.id || '|' || x.n::text) AS id,
            k.user_id,
            coalesce(k.revision, 1) AS revision,
            k."createdAt",
            k."updatedAt",
            jsonb_build_object('source', 'migration:norm-jsonb', 'originId', k.id) AS provenance,
            k.id AS "closureId",
            x.n::integer AS rang,
            coalesce(x.v ->> 'fundingSource', 'cycle') AS "fundingSource",
            x.v ->> 'budgetId' AS "budgetId",
            x.v ->> 'coreProjectId' AS "coreProjectId",
            x.v ->> 'name' AS name,
            (x.v ->> 'paidCents')::bigint AS "paidCents",
            (x.v ->> 'paymentCount')::integer AS "paymentCount",
            (x.v ->> 'allocationCents')::bigint AS "allocationCents",
            NULLIF(x.v ->> 'allocationDate', '')::date AS "allocationDate",
            coalesce((x.v ->> 'allocatedInPeriod')::boolean, false) AS "allocatedInPeriod",
            (x.v ->> 'paidToDateCents')::bigint AS "paidToDateCents"
          FROM "CL_closures" k
          CROSS JOIN LATERAL jsonb_array_elements(
            CASE WHEN jsonb_typeof(k.bilan -> 'projects') = 'array' THEN k.bilan -> 'projects' ELSE '[]'::jsonb END
          ) WITH ORDINALITY AS x(v, n)
          WHERE k.user_id IS NOT NULL AND k.bilan IS NOT NULL
          ORDER BY k.ord, x.n
        ) t
      `);
      if (projLot.length) {
        const cols = `id, user_id, revision, "createdAt", "updatedAt",
          "closureId", rang, "fundingSource", "budgetId", "coreProjectId", name, "paidCents", "paymentCount",
          "allocationCents", "allocationDate", "allocatedInPeriod", "paidToDateCents"`;
        const ins = await neuve.query(
          `INSERT INTO "CL_closure_projects" (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::"CL_closure_projects", $1::jsonb)`,
          [JSON.stringify(projLot)],
        );
        await insererMeta('CL_closure_projects', projLot);
        stats.closureProjects = ins.rowCount;
      }

      const hasJourney = colsC.has('journey');
      const hasCaps = colsC.has('capsCents');
      const { rows: [{ lot: sumLot }] } = await ancienne.query(`
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id', k.id,
          'user_id', k.user_id,
          'capsFrozen', ${hasCaps ? `(k."capsCents" IS NOT NULL)` : 'true'},
          'bilanRecorded', (k.bilan IS NOT NULL),
          'capitalizedCents', (k.bilan #>> '{patrimoine,capitalizedCents}')::bigint,
          'projectsCents', (k.bilan #>> '{patrimoine,projectsCents}')::bigint,
          'withdrawnCents', (k.bilan #>> '{patrimoine,withdrawnCents}')::bigint,
          'receivedCents', (k.bilan #>> '{flows,receivedCents}')::bigint,
          'spentCents', (k.bilan #>> '{flows,spentCents}')::bigint,
          'stockAfterCents', (k.bilan #>> '{patrimoine,stockAfterCents}')::bigint,
          'deferredCount', ${hasJourney ? `CASE
            WHEN jsonb_typeof(k.journey -> 'deferred') = 'array' THEN jsonb_array_length(k.journey -> 'deferred')
            WHEN jsonb_typeof(k.journey -> 'carried') = 'array' THEN jsonb_array_length(k.journey -> 'carried')
            ELSE 0 END` : '0'},
          'bilanSavingsTarget', CASE
            WHEN jsonb_typeof(k.bilan -> 'flows') = 'object' AND k.bilan -> 'flows' ? 'savingsTargetCents'
            THEN (k.bilan #>> '{flows,savingsTargetCents}')::bigint ELSE NULL END,
          'bilanSavingsNull', CASE
            WHEN jsonb_typeof(k.bilan -> 'flows') = 'object' AND k.bilan -> 'flows' ? 'savingsTargetCents'
                 AND jsonb_typeof(k.bilan -> 'flows' -> 'savingsTargetCents') = 'null'
            THEN true ELSE false END
        )), '[]'::jsonb) AS lot
        FROM "CL_closures" k
      `);
      if (sumLot.length) {
        const upd = await neuve.query(`
          UPDATE "CL_closures" k
          SET "capsFrozen" = x."capsFrozen",
              "bilanRecorded" = x."bilanRecorded",
              "capitalizedCents" = x."capitalizedCents",
              "projectsCents" = x."projectsCents",
              "withdrawnCents" = x."withdrawnCents",
              "receivedCents" = x."receivedCents",
              "spentCents" = x."spentCents",
              "stockAfterCents" = x."stockAfterCents",
              "deferredCount" = x."deferredCount",
              "savingsTargetCents" = CASE
                WHEN k."savingsTargetCents" IS NOT NULL
                  OR EXISTS (SELECT 1 FROM "PARAM_objet_meta" km WHERE km.table_name = 'CL_closures' AND km.object_id = k.id AND 'savingsTargetCents' = ANY(km.null_fields))
                THEN k."savingsTargetCents"
                ELSE x."bilanSavingsTarget" END
          FROM jsonb_to_recordset($1::jsonb) AS x(
            id text, user_id text, "capsFrozen" boolean, "bilanRecorded" boolean, "capitalizedCents" bigint, "projectsCents" bigint,
            "withdrawnCents" bigint, "receivedCents" bigint, "spentCents" bigint, "stockAfterCents" bigint,
            "deferredCount" integer, "bilanSavingsTarget" bigint, "bilanSavingsNull" boolean
          )
          WHERE k.id = x.id
        `, [JSON.stringify(sumLot)]);
        const savingsNulls = sumLot.filter((r) => r.bilanSavingsNull);
        if (savingsNulls.length) {
          await neuve.query(`
            INSERT INTO "PARAM_objet_meta" (table_name, object_id, user_id, null_fields)
            SELECT 'CL_closures', x.id, x.user_id, ARRAY['savingsTargetCents']::text[]
            FROM jsonb_to_recordset($1::jsonb) AS x(id text, user_id text)
            JOIN "CL_closures" k ON k.id = x.id AND k."savingsTargetCents" IS NULL
            ON CONFLICT (table_name, object_id) DO UPDATE
              SET null_fields = CASE
                WHEN 'savingsTargetCents' = ANY("PARAM_objet_meta".null_fields) THEN "PARAM_objet_meta".null_fields
                ELSE array_append("PARAM_objet_meta".null_fields, 'savingsTargetCents') END
          `, [JSON.stringify(savingsNulls)]);
        }
        stats.closureSnapshots = upd.rowCount;
      }
    }
  }

  // 5. Décisions de clôture en cours : CL_cycle_links.closingPlan → CL_closing_decisions.
  if (tablesDuPlan.has('CL_closing_decisions') && estAbsente('CL_closing_decisions')) {
    const colsL = await colsDe('CL_cycle_links');
    if (colsL.has('closingPlan')) {
      const { rows: [{ lot }] } = await ancienne.query(`
        WITH plans AS (
          SELECT l.user_id, l.id AS link_id, l.revision, l."createdAt", l."updatedAt",
                 l."closingPlan" ->> 'periodKey' AS period_key,
                 l."closingPlan" -> 'defer' AS defer_map,
                 l."closingPlan" -> 'carry' AS carry_arr
          FROM "CL_cycle_links" l
          WHERE l.user_id IS NOT NULL
            AND jsonb_typeof(l."closingPlan") = 'object'
            AND (l."closingPlan" ->> 'periodKey') ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'
        ),
        entries AS (
          SELECT p.user_id, p.link_id, p.revision, p."createdAt", p."updatedAt", p.period_key,
                 kv.key AS point_id, kv.value AS target_key, 1 AS prio
          FROM plans p
          CROSS JOIN LATERAL jsonb_each_text(p.defer_map) AS kv(key, value)
          WHERE jsonb_typeof(p.defer_map) = 'object' AND kv.value IS NOT NULL
          UNION ALL
          SELECT p.user_id, p.link_id, p.revision, p."createdAt", p."updatedAt", p.period_key,
                 x.point_id,
                 to_char(to_date(p.period_key || '-01', 'YYYY-MM-DD') + interval '1 month', 'YYYY-MM'),
                 2 AS prio
          FROM plans p
          CROSS JOIN LATERAL jsonb_array_elements_text(p.carry_arr) AS x(point_id)
          WHERE jsonb_typeof(p.carry_arr) = 'array'
        ),
        dedup AS (
          SELECT DISTINCT ON (user_id, link_id, period_key, point_id)
            user_id, link_id, revision, "createdAt", "updatedAt", period_key, point_id, target_key
          FROM entries
          ORDER BY user_id, link_id, period_key, point_id, prio
        )
        SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS lot FROM (
          SELECT
            'cldc_' || md5(d.user_id || '|' || d.link_id || '|' || d.period_key || '|' || d.point_id) AS id,
            d.user_id,
            coalesce(d.revision, 1) AS revision,
            d."createdAt",
            d."updatedAt",
            jsonb_build_object('source', 'migration:norm-jsonb', 'originId', d.link_id) AS provenance,
            d.link_id AS "cycleLinkId",
            d.period_key AS "periodKey",
            d.point_id AS "pointId",
            d.target_key AS "targetPeriodKey",
            'active'::text AS state
          FROM dedup d
          ORDER BY d.user_id, d.link_id, d.period_key, d.point_id
        ) t
      `);
      if (lot.length) {
        const cols = `id, user_id, revision, "createdAt", "updatedAt",
          "cycleLinkId", "periodKey", "pointId", "targetPeriodKey", state`;
        const ins = await neuve.query(
          `INSERT INTO "CL_closing_decisions" (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::"CL_closing_decisions", $1::jsonb)`,
          [JSON.stringify(lot)],
        );
        await insererMeta('CL_closing_decisions', lot);
        stats.closingDecisions = ins.rowCount;
      }
    }
  }

  // 6. Reports d'échéance : MQ_operations.{carriedFrom, carriedTo} → 6 scalaires typés.
  if (tablesDuPlan.has('MQ_operations')) {
    const colsO = await colsDe('MQ_operations');
    if (colsO.has('carriedFrom') || colsO.has('carriedTo')) {
      const hasFrom = colsO.has('carriedFrom');
      const hasTo = colsO.has('carriedTo');
      const { rows: [{ lot }] } = await ancienne.query(`
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id', o.id,
          'fromLineId', ${hasFrom ? `o."carriedFrom" ->> 'lineId'` : 'NULL::text'},
          'fromDate', ${hasFrom ? `NULLIF(o."carriedFrom" ->> 'date', '')::date` : 'NULL::date'},
          'fromPeriodKey', ${hasFrom ? `o."carriedFrom" ->> 'periodKey'` : 'NULL::text'},
          'fromToPeriodKey', ${hasFrom ? `o."carriedFrom" ->> 'toPeriodKey'` : 'NULL::text'},
          'toPeriodKey', ${hasTo ? `o."carriedTo" ->> 'periodKey'` : 'NULL::text'},
          'toDate', ${hasTo ? `NULLIF(o."carriedTo" ->> 'date', '')::date` : 'NULL::date'}
        )), '[]'::jsonb) AS lot
        FROM "MQ_operations" o
        WHERE (${hasFrom ? `o."carriedFrom" IS NOT NULL` : 'false'}) OR (${hasTo ? `o."carriedTo" IS NOT NULL` : 'false'})
      `);
      if (lot.length) {
        const upd = await neuve.query(`
          UPDATE "MQ_operations" o
          SET "carriedFromLineId" = x."fromLineId",
              "carriedFromDate" = x."fromDate",
              "carriedFromPeriodKey" = x."fromPeriodKey",
              "carriedFromToPeriodKey" = x."fromToPeriodKey",
              "carriedToPeriodKey" = x."toPeriodKey",
              "carriedToDate" = x."toDate"
          FROM jsonb_to_recordset($1::jsonb) AS x(
            id text, "fromLineId" text, "fromDate" date, "fromPeriodKey" text,
            "fromToPeriodKey" text, "toPeriodKey" text, "toDate" date
          )
          WHERE o.id = x.id
        `, [JSON.stringify(lot)]);
        stats.operationsCarried = upd.rowCount;
      }
    }
  }

  // 7. Hypothèses de projection : PT_patrimoines.projectionSettings → scalaires typés.
  if (tablesDuPlan.has('PT_patrimoines')) {
    const colsP = await colsDe('PT_patrimoines');
    if (colsP.has('projectionSettings')) {
      const { rows: [{ lot }] } = await ancienne.query(`
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id', p.id,
          'horizonYears', coalesce((p."projectionSettings" ->> 'horizonYears')::integer, p."horizonYears"),
          'annualReturnPct', (p."projectionSettings" ->> 'annualReturnPct')::numeric,
          'inflationPct', (p."projectionSettings" ->> 'inflationPct')::numeric,
          'inflationSource', p."projectionSettings" ->> 'inflationSource',
          'contributionCents', (p."projectionSettings" ->> 'contributionCents')::bigint,
          'contributionCadence', p."projectionSettings" ->> 'contributionCadence'
        )), '[]'::jsonb) AS lot
        FROM "PT_patrimoines" p
        WHERE jsonb_typeof(p."projectionSettings") = 'object'
      `);
      if (lot.length) {
        const upd = await neuve.query(`
          UPDATE "PT_patrimoines" p
          SET "horizonYears" = x."horizonYears",
              "annualReturnPct" = x."annualReturnPct",
              "inflationPct" = x."inflationPct",
              "inflationSource" = x."inflationSource",
              "contributionCents" = x."contributionCents",
              "contributionCadence" = x."contributionCadence"
          FROM jsonb_to_recordset($1::jsonb) AS x(
            id text, "horizonYears" integer, "annualReturnPct" numeric, "inflationPct" numeric,
            "inflationSource" text, "contributionCents" bigint, "contributionCadence" text
          )
          WHERE p.id = x.id
        `, [JSON.stringify(lot)]);
        stats.patrimoineProjection = upd.rowCount;
      }
    }
  }

  // 8. Source de capitalisation : PT_capitalizations.source → sourceKind, sourceId.
  if (tablesDuPlan.has('PT_capitalizations')) {
    const colsK = await colsDe('PT_capitalizations');
    if (colsK.has('source')) {
      const { rows: [{ lot }] } = await ancienne.query(`
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id', k.id,
          'sourceKind', k.source ->> 'kind',
          'sourceId', k.source ->> 'id'
        )), '[]'::jsonb) AS lot
        FROM "PT_capitalizations" k
        WHERE jsonb_typeof(k.source) = 'object'
      `);
      if (lot.length) {
        const upd = await neuve.query(`
          UPDATE "PT_capitalizations" k
          SET "sourceKind" = x."sourceKind",
              "sourceId" = x."sourceId"
          FROM jsonb_to_recordset($1::jsonb) AS x(id text, "sourceKind" text, "sourceId" text)
          WHERE k.id = x.id
        `, [JSON.stringify(lot)]);
        stats.capitalizationSources = upd.rowCount;
      }
    }
  }

  return Object.keys(stats).length ? stats : null;
}

export const MIGRATION_NORMALISATION_JSONB = {
  id: 'normalisation-jsonb',
  estActive: (tablesDuPlan) => tablesDuPlan.has('MB_budget_caps'),
  tablesMigrees: new Set(),
  colonnesMigrees: COLONNES_NORMALISEES_JSONB,
  async executer({ ancienne, neuve, plan, releve }) {
    const normalisation = await peuplerNormalisationJsonb(ancienne, neuve, plan, releve);
    return normalisation ? { normalisationJsonb: normalisation } : {};
  },
};
