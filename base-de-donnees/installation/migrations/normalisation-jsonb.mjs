// CODE D'INSTALLATION DE LA BASE — Migration Normalisation JSONB + Instantanés M7 (`M_snapshots` / `M_snapshot_items`).
// Déclare ses tables/colonnes historiques remplacées et peuple les structures cibles de manière déterministe et idempotente.
import { colonnes, existe } from './introspection.mjs';
import { q } from '../../../m_moteur/api/m_storage/m_table_names.mjs';

const COLONNES_NORMALISEES_JSONB = new Map([
  ['MB_budgets', new Set(['capsCents', 'pendingCapRefs', 'removedCapRefs', 'objectives', 'targetSavingsCents'])],
  ['CL_closures', new Set([
    'capsCents', 'summary', 'highlights', 'targetSavingsCents',
    'calculation', 'figures', 'bilan', 'journey', 'projectChargesCents',
    'stockBeforeCents', 'stockAfterCents', 'projectsCents', 'withdrawnCents',
  ])],
  ['M_closures', new Set([
    'capsCents', 'summary', 'highlights', 'targetSavingsCents',
    'calculation', 'figures', 'bilan', 'journey', 'projectChargesCents',
    'stockBeforeCents', 'stockAfterCents', 'projectsCents', 'withdrawnCents',
  ])],
  ['CL_cycle_links', new Set(['closingPlan', 'bpmCompositionId', 'patrimoineId', 'cycleId'])],
  ['M_cycle_links', new Set(['closingPlan', 'bpmCompositionId', 'patrimoineId', 'cycleId'])],
  ['CL_bpm_compositions', new Set(['projectLinks'])],
  ['CL_cycles', new Set(['timezone'])],
  ['M_cycles', new Set(['timezone'])],
  ['MB_recurrences', new Set(['dayOfMonth'])],
  ['MQ_operations', new Set(['carriedFrom', 'carriedTo', 'announcedPeriodKey', 'expectedAmountCents', 'expectedDate', 'paidPeriodKey', 'paymentDate'])],
  ['PT_patrimoines', new Set(['projectionSettings', 'annualYieldPercent', 'annualInflationPercent', 'openingStockKnown'])],
  ['PT_capitalizations', new Set(['source'])],
]);

/**
 * Peuplement déterministe et idempotent des tables normalisées, instantanés figés M7 (`M_snapshots`,
 * `M_snapshot_items`) et colonnes scalaires typées (`MB_budget_caps`, `M_closing_decisions`, `M_closures`, …).
 */
async function peuplerNormalisationJsonb(ancienne, neuve, plan, releve) {
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  const stats = {};
  const estAbsente = (table) => Boolean(releve.tables.find((t) => t.table === table)?.absente);
  const colsDe = async (table) => (table && (await existe(ancienne, table)) ? new Set((await colonnes(ancienne, table)).map((c) => c.col)) : new Set());
  const sourceDe = async (...noms) => {
    for (const n of noms) if (await existe(ancienne, n)) return n;
    return null;
  };
  const insererMeta = async (tableName, lot) => {
    const rows = lot.filter((r) => r.provenance != null).map((r) => ({ id: r.id, user_id: r.user_id, provenance: r.provenance }));
    if (!rows.length) return;
    await neuve.query(`
      INSERT INTO "M_object_meta" (table_name, object_id, user_id, provenance)
      SELECT $1, x.id, x.user_id, x.provenance
      FROM jsonb_to_recordset($2::jsonb) AS x(id text, user_id text, provenance jsonb)
      ON CONFLICT (table_name, object_id) DO UPDATE SET user_id = excluded.user_id, provenance = excluded.provenance
    `, [tableName, JSON.stringify(rows)]);
  };

  // 1. Plafonds de budget : MB_budgets.{capsCents, pendingCapRefs, removedCapRefs} → MB_budget_caps / M_budget_caps.
  const cibleCaps = tablesDuPlan.has('M_budget_caps') ? 'M_budget_caps' : (tablesDuPlan.has('MB_budget_caps') ? 'MB_budget_caps' : null);
  if (cibleCaps && estAbsente(cibleCaps)) {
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
          `INSERT INTO ${q(cibleCaps)} (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::${q(cibleCaps)}, $1::jsonb)`,
          [JSON.stringify(lot)],
        );
        await insererMeta(cibleCaps, lot);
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

  // 3 & 4. Instantanés figés de clôture → M_snapshots + M_snapshot_items (depuis CL_closure_caps/CL_closure_projects ou pré-normalisation JSONB).
  const srcClosures = await sourceDe('M_closures', 'CL_closures');
  if (tablesDuPlan.has('M_closures') && srcClosures) {
    const colsC = await colsDe(srcClosures);
    const hasLegacyCapsTable = await existe(ancienne, 'CL_closure_caps');
    const hasLegacyProjTable = await existe(ancienne, 'CL_closure_projects');

    // Créer les en-têtes M_snapshots manquants pour toute clôture portant des plafonds/projets figés.
    const { rows: closuresToSnap } = await neuve.query(`
      SELECT k.id, k.user_id, k."cycleLinkId", k."periodKey", k."resultCents", k."createdAt"
      FROM "M_closures" k
      WHERE k.user_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM "M_snapshots" s WHERE s.id = k.id)
    `);
    const existingSnapIds = new Set((await neuve.query('SELECT id FROM "M_snapshots"')).rows.map((r) => r.id));

    const capItems = [];
    if (hasLegacyCapsTable) {
      const { rows } = await ancienne.query(`
        SELECT c."closureId", c.user_id, c."costCenterRef", c."capCents",
               row_number() OVER (PARTITION BY c."closureId" ORDER BY c."costCenterRef")::integer AS rang
        FROM "CL_closure_caps" c
        WHERE c.user_id IS NOT NULL AND c."capCents" IS NOT NULL
        ORDER BY c."closureId", c."costCenterRef"
      `);
      for (const r of rows) {
        if (existingSnapIds.has(r.closureId)) continue;
        capItems.push({ snapshot_id: r.closureId, user_id: r.user_id, kind: 'cap', item_key: r.costCenterRef, rang: r.rang, payload: { capCents: Number(r.capCents) } });
      }
    } else if (colsC.has('capsCents')) {
      const { rows } = await ancienne.query(`
        SELECT k.id AS "closureId", k.user_id, kv.key AS "costCenterRef", (kv.value)::bigint AS "capCents",
               row_number() OVER (PARTITION BY k.id ORDER BY kv.key)::integer AS rang
        FROM ${q(srcClosures)} k
        CROSS JOIN LATERAL jsonb_each_text(k."capsCents") AS kv(key, value)
        WHERE k.user_id IS NOT NULL AND jsonb_typeof(k."capsCents") = 'object' AND kv.value IS NOT NULL
        ORDER BY k.ord, kv.key
      `);
      for (const r of rows) {
        if (existingSnapIds.has(r.closureId)) continue;
        capItems.push({ snapshot_id: r.closureId, user_id: r.user_id, kind: 'cap', item_key: r.costCenterRef, rang: r.rang, payload: { capCents: Number(r.capCents) } });
      }
    }

    const projItems = [];
    if (hasLegacyProjTable) {
      const { rows } = await ancienne.query(`
        SELECT p."closureId", p.user_id, p.rang, coalesce(p."fundingSource", 'cycle') AS "fundingSource",
               p."budgetId", p."coreProjectId", coalesce(p.name, '') AS name,
               p."paidCents", p."paymentCount", p."allocationCents", to_char(p."allocationDate", 'YYYY-MM-DD') AS "allocationDate",
               coalesce(p."allocatedInPeriod", false) AS "allocatedInPeriod", p."paidToDateCents"
        FROM "CL_closure_projects" p
        WHERE p.user_id IS NOT NULL
        ORDER BY p."closureId", p.rang
      `);
      for (const r of rows) {
        if (existingSnapIds.has(r.closureId)) continue;
        projItems.push({
          snapshot_id: r.closureId,
          user_id: r.user_id,
          kind: 'project',
          item_key: `${r.rang}:${r.budgetId ?? ''}`,
          rang: r.rang,
          payload: {
            fundingSource: r.fundingSource,
            budgetId: r.budgetId,
            coreProjectId: r.coreProjectId,
            name: r.name,
            paidCents: r.paidCents != null ? Number(r.paidCents) : 0,
            paymentCount: r.paymentCount != null ? Number(r.paymentCount) : 0,
            allocationCents: r.allocationCents != null ? Number(r.allocationCents) : null,
            allocationDate: r.allocationDate ?? null,
            allocatedInPeriod: Boolean(r.allocatedInPeriod),
            paidToDateCents: r.paidToDateCents != null ? Number(r.paidToDateCents) : 0,
          },
        });
      }
    } else if (colsC.has('bilan')) {
      const { rows } = await ancienne.query(`
        SELECT k.id AS "closureId", k.user_id, x.n::integer AS rang,
               coalesce(x.v ->> 'fundingSource', 'cycle') AS "fundingSource",
               x.v ->> 'budgetId' AS "budgetId",
               x.v ->> 'coreProjectId' AS "coreProjectId",
               coalesce(x.v ->> 'name', '') AS name,
               (x.v ->> 'paidCents')::bigint AS "paidCents",
               (x.v ->> 'paymentCount')::integer AS "paymentCount",
               (x.v ->> 'allocationCents')::bigint AS "allocationCents",
               NULLIF(x.v ->> 'allocationDate', '') AS "allocationDate",
               coalesce((x.v ->> 'allocatedInPeriod')::boolean, false) AS "allocatedInPeriod",
               (x.v ->> 'paidToDateCents')::bigint AS "paidToDateCents"
        FROM ${q(srcClosures)} k
        CROSS JOIN LATERAL jsonb_array_elements(
          CASE WHEN jsonb_typeof(k.bilan -> 'projects') = 'array' THEN k.bilan -> 'projects' ELSE '[]'::jsonb END
        ) WITH ORDINALITY AS x(v, n)
        WHERE k.user_id IS NOT NULL AND k.bilan IS NOT NULL
        ORDER BY k.ord, x.n
      `);
      for (const r of rows) {
        if (existingSnapIds.has(r.closureId)) continue;
        projItems.push({
          snapshot_id: r.closureId,
          user_id: r.user_id,
          kind: 'project',
          item_key: `${r.rang}:${r.budgetId ?? ''}`,
          rang: r.rang,
          payload: {
            fundingSource: r.fundingSource,
            budgetId: r.budgetId,
            coreProjectId: r.coreProjectId,
            name: r.name,
            paidCents: r.paidCents != null ? Number(r.paidCents) : 0,
            paymentCount: r.paymentCount != null ? Number(r.paymentCount) : 0,
            allocationCents: r.allocationCents != null ? Number(r.allocationCents) : null,
            allocationDate: r.allocationDate ?? null,
            allocatedInPeriod: Boolean(r.allocatedInPeriod),
            paidToDateCents: r.paidToDateCents != null ? Number(r.paidToDateCents) : 0,
          },
        });
      }
    }

    const allItems = [...capItems, ...projItems];
    if (allItems.length) {
      const neededIds = new Set(allItems.map((it) => it.snapshot_id));
      const headers = closuresToSnap
        .filter((k) => neededIds.has(k.id))
        .map((k) => ({
          id: k.id,
          user_id: k.user_id,
          scope: 'closure',
          entity_id: k.id,
          frozen_at: k.createdAt ?? new Date().toISOString(),
          payload: { cycleLinkId: k.cycleLinkId, periodKey: k.periodKey, resultCents: k.resultCents != null ? Number(k.resultCents) : null },
        }));
      if (headers.length) {
        await neuve.query(`
          INSERT INTO "M_snapshots" (id, user_id, scope, entity_id, frozen_at, payload)
          SELECT x.id, x.user_id, x.scope, x.entity_id, x.frozen_at, x.payload
          FROM jsonb_to_recordset($1::jsonb) AS x(id text, user_id text, scope text, entity_id text, frozen_at timestamptz, payload jsonb)
          ON CONFLICT (user_id, scope, entity_id) DO NOTHING
        `, [JSON.stringify(headers)]);
      }
      await neuve.query(`
        INSERT INTO "M_snapshot_items" (snapshot_id, user_id, kind, item_key, rang, payload)
        SELECT x.snapshot_id, x.user_id, x.kind, x.item_key, x.rang, x.payload
        FROM jsonb_to_recordset($1::jsonb) AS x(snapshot_id text, user_id text, kind text, item_key text, rang integer, payload jsonb)
        ON CONFLICT (snapshot_id, kind, item_key) DO NOTHING
      `, [JSON.stringify(allItems)]);
      if (capItems.length) stats.closureCaps = capItems.length;
      if (projItems.length) stats.closureProjects = projItems.length;
    }

    // Transfert sans perte des anciens blobs/colonnes métier de M_closures/CL_closures vers M_snapshots.payload (V3-L2).
    const colsPayloadV3 = ['calculation', 'figures', 'bilan', 'journey', 'stockBeforeCents', 'stockAfterCents', 'projectsCents', 'withdrawnCents'];
    if (colsPayloadV3.some((c) => colsC.has(c))) {
      const colExpr = (c, fallback) => (colsC.has(c) ? `k.${q(c)}` : fallback);
      const projExpr = colsC.has('projectsCents')
        ? `coalesce(k."projectsCents", ${colsC.has('bilan') ? `(k.bilan #>> '{patrimoine,projectsCents}')::bigint` : 'NULL::bigint'})`
        : (colsC.has('bilan') ? `(k.bilan #>> '{patrimoine,projectsCents}')::bigint` : 'NULL::bigint');
      const withdExpr = colsC.has('withdrawnCents')
        ? `coalesce(k."withdrawnCents", ${colsC.has('bilan') ? `(k.bilan #>> '{patrimoine,withdrawnCents}')::bigint` : 'NULL::bigint'})`
        : (colsC.has('bilan') ? `(k.bilan #>> '{patrimoine,withdrawnCents}')::bigint` : 'NULL::bigint');
      const afterExpr = colsC.has('stockAfterCents')
        ? `coalesce(k."stockAfterCents", ${colsC.has('bilan') ? `(k.bilan #>> '{patrimoine,stockAfterCents}')::bigint` : 'NULL::bigint'})`
        : (colsC.has('bilan') ? `(k.bilan #>> '{patrimoine,stockAfterCents}')::bigint` : 'NULL::bigint');
      const { rows: [{ lot: snapPayloads }] } = await ancienne.query(`
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id', k.id,
          'user_id', k.user_id,
          'frozen_at', coalesce(k."createdAt", now()),
          'payload', jsonb_strip_nulls(jsonb_build_object(
            'cycleLinkId', k."cycleLinkId",
            'periodKey', k."periodKey",
            'resultCents', k."resultCents",
            'calculation', ${colExpr('calculation', 'NULL::jsonb')},
            'figures', ${colExpr('figures', 'NULL::jsonb')},
            'bilan', ${colExpr('bilan', 'NULL::jsonb')},
            'journey', ${colExpr('journey', 'NULL::jsonb')},
            'stockBeforeCents', ${colExpr('stockBeforeCents', 'NULL::bigint')},
            'stockAfterCents', ${afterExpr},
            'projectsCents', ${projExpr},
            'withdrawnCents', ${withdExpr}
          ))
        )), '[]'::jsonb) AS lot
        FROM ${q(srcClosures)} k
        WHERE k.user_id IS NOT NULL
      `);
      if (snapPayloads.length) {
        const upSnap = await neuve.query(`
          INSERT INTO "M_snapshots" (id, user_id, scope, entity_id, frozen_at, payload)
          SELECT x.id, x.user_id, 'closure', x.id, x.frozen_at, x.payload
          FROM jsonb_to_recordset($1::jsonb) AS x(id text, user_id text, frozen_at timestamptz, payload jsonb)
          ON CONFLICT (user_id, scope, entity_id) DO UPDATE
            SET payload = "M_snapshots".payload || EXCLUDED.payload
        `, [JSON.stringify(snapPayloads)]);
        if (upSnap.rowCount) stats.closurePayloads = upSnap.rowCount;
      }
    }

    // Backfill scalaires de synthèse sur M_closures depuis une base pré-normalisation (où bilanRecorded n'existait pas).
    if (colsC.has('bilan') && !colsC.has('bilanRecorded')) {
      const hasJourney = colsC.has('journey');
      const hasCaps = colsC.has('capsCents');
      const { rows: [{ lot: sumLot }] } = await ancienne.query(`
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id', k.id,
          'user_id', k.user_id,
          'capsFrozen', ${hasCaps ? `(k."capsCents" IS NOT NULL)` : 'true'},
          'bilanRecorded', (k.bilan IS NOT NULL),
          'capitalizedCents', (k.bilan #>> '{patrimoine,capitalizedCents}')::bigint,
          'receivedCents', (k.bilan #>> '{flows,receivedCents}')::bigint,
          'spentCents', (k.bilan #>> '{flows,spentCents}')::bigint,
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
        FROM ${q(srcClosures)} k
      `);
      if (sumLot.length) {
        const upd = await neuve.query(`
          UPDATE "M_closures" k
          SET "capsFrozen" = x."capsFrozen",
              "bilanRecorded" = x."bilanRecorded",
              "capitalizedCents" = x."capitalizedCents",
              "receivedCents" = x."receivedCents",
              "spentCents" = x."spentCents",
              "deferredCount" = x."deferredCount",
              "savingsTargetCents" = CASE
                WHEN k."savingsTargetCents" IS NOT NULL
                  OR EXISTS (SELECT 1 FROM "M_object_meta" km WHERE km.table_name = 'M_closures' AND km.object_id = k.id AND 'savingsTargetCents' = ANY(km.null_fields))
                THEN k."savingsTargetCents"
                ELSE x."bilanSavingsTarget" END
          FROM jsonb_to_recordset($1::jsonb) AS x(
            id text, user_id text, "capsFrozen" boolean, "bilanRecorded" boolean, "capitalizedCents" bigint,
            "receivedCents" bigint, "spentCents" bigint,
            "deferredCount" integer, "bilanSavingsTarget" bigint, "bilanSavingsNull" boolean
          )
          WHERE k.id = x.id
        `, [JSON.stringify(sumLot)]);
        const savingsNulls = sumLot.filter((r) => r.bilanSavingsNull);
        if (savingsNulls.length) {
          await neuve.query(`
            INSERT INTO "M_object_meta" (table_name, object_id, user_id, null_fields)
            SELECT 'M_closures', x.id, x.user_id, ARRAY['savingsTargetCents']::text[]
            FROM jsonb_to_recordset($1::jsonb) AS x(id text, user_id text)
            JOIN "M_closures" k ON k.id = x.id AND k."savingsTargetCents" IS NULL
            ON CONFLICT (table_name, object_id) DO UPDATE
              SET null_fields = CASE
                WHEN 'savingsTargetCents' = ANY("M_object_meta".null_fields) THEN "M_object_meta".null_fields
                ELSE array_append("M_object_meta".null_fields, 'savingsTargetCents') END
          `, [JSON.stringify(savingsNulls)]);
        }
        stats.closureSnapshots = upd.rowCount;
      }
    }
  }

  // 4b. Rattachement M_cycle_links.budgetId depuis bpmCompositionId (V3-L2 : suppression de bpmCompositionId sur M_cycle_links).
  const srcCycleLinks = await sourceDe('M_cycle_links', 'CL_cycle_links');
  if (tablesDuPlan.has('M_cycle_links') && srcCycleLinks) {
    const colsL = await colsDe(srcCycleLinks);
    if (colsL.has('bpmCompositionId') && (await existe(ancienne, 'CL_bpm_compositions'))) {
      const { rows: [{ lot: linkLot }] } = await ancienne.query(`
        SELECT coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'budgetId', m."budgetId")), '[]'::jsonb) AS lot
        FROM ${q(srcCycleLinks)} l
        JOIN "CL_bpm_compositions" m ON (m.user_id, m.id) = (l.user_id, l."bpmCompositionId")
        WHERE l."bpmCompositionId" IS NOT NULL AND m."budgetId" IS NOT NULL
      `);
      if (linkLot.length) {
        const upd = await neuve.query(`
          UPDATE "M_cycle_links" l
          SET "budgetId" = x."budgetId"
          FROM jsonb_to_recordset($1::jsonb) AS x(id text, "budgetId" text)
          WHERE l.id = x.id AND l."budgetId" IS NULL
        `, [JSON.stringify(linkLot)]);
        if (upd.rowCount) stats.cycleLinksBudget = upd.rowCount;
      }
    }
  }

  // 5. Décisions de clôture en cours : M_cycle_links/CL_cycle_links.closingPlan → M_closing_decisions.
  if (tablesDuPlan.has('M_closing_decisions') && estAbsente('M_closing_decisions') && srcCycleLinks) {
    const colsL = await colsDe(srcCycleLinks);
    if (colsL.has('closingPlan')) {
      const { rows: [{ lot }] } = await ancienne.query(`
        WITH plans AS (
          SELECT l.user_id, l.id AS link_id, l.revision, l."createdAt", l."updatedAt",
                 l."closingPlan" ->> 'periodKey' AS period_key,
                 l."closingPlan" -> 'defer' AS defer_map,
                 l."closingPlan" -> 'carry' AS carry_arr
          FROM ${q(srcCycleLinks)} l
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
          `INSERT INTO "M_closing_decisions" (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::"M_closing_decisions", $1::jsonb)`,
          [JSON.stringify(lot)],
        );
        await insererMeta('M_closing_decisions', lot);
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
  estActive: (tablesDuPlan) => tablesDuPlan.has('MB_budget_caps') || tablesDuPlan.has('M_budget_caps') || tablesDuPlan.has('M_closures'),
  tablesMigrees: new Set(['CL_closure_caps', 'CL_closure_projects']),
  colonnesMigrees: COLONNES_NORMALISEES_JSONB,
  async executer({ ancienne, neuve, plan, releve }) {
    const normalisation = await peuplerNormalisationJsonb(ancienne, neuve, plan, releve);
    return normalisation ? { normalisationJsonb: normalisation } : {};
  },
};
