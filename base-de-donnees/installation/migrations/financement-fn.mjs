// CODE D'INSTALLATION DE LA BASE — Migration Financement (`FN_*`, Jalons F1–F5).
// Déclare ses tables/colonnes historiques migrées et exécute, de manière idempotente :
//   1. peuplerFinancement : enveloppes, descente projet, jauges tâches, dépassements, demandes, retours ;
//   2. migrerRecusFinancement : réalignement des reçus SY_creation_requests (`dmt_` → `fnr_`, `ovr_` → `fno_`) ;
//   3. migrerFormulesFinancement : déplacement pérenne `projets.*` → `financement.*` dans REG_*.
import { COMPORTEMENTS_PAR_DEFAUT } from '../../schema/details.mjs';
import { q } from '../../../api/src/moteur/m_stockage/m_tables_noms.mjs';
import { CLES_FORMULES_MIGREES_DEPUIS_PROJETS } from '../../../api/src/produit/calculs/financement.mjs';
import { FORMULES_REPRISES_PAR_FINANCEMENT } from '../../../api/src/produit/calculs/famille.mjs';
import { colonnes, existe } from './introspection.mjs';

const TABLES_MIGREES_VERS_FN = new Set(['MP_project_overruns', 'MP_task_budget_requests']);
const COLONNES_MIGREES_VERS_FN = new Map([
  ['MB_budgets', new Set([
    'allocationCents', 'allocationDate', 'fundingSource', 'taskFundingRequired',
    'taskCostMode', 'hourlyRateCents', 'essential',
    'taskSharesCents', 'taskReturns',
    'abandonedAt', 'abandonReason', 'abandonment',
    'taskBudgetMode', 'projectFunding',
  ])],
]);

/**
 * Peuplement initial déterministe de la zone Financement (`FN_*`) lors du rechargement d'une base antérieure à
 * l'introduction de `M_envelopes` (sauvegardes pre-F1) : lit directement depuis `ancienne` (où vivent encore les
 * anciennes colonnes `MB_budgets` et tables `MP_project_overruns` / `MP_task_budget_requests`) et peuple la base neuve.
 * Idempotent : ne tourne que si `M_envelopes` était absente de l'ancienne base.
 */
async function peuplerFinancement(ancienne, neuve, plan, releve) {
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  const requisesNeuve = [
    'M_envelopes', 'M_envelope_overruns', 'M_envelope_requests', 'M_envelope_returns',
    'MP_core_projects', 'MP_tasks', 'MB_budgets', 'MQ_operations',
  ];
  if (!requisesNeuve.every((t) => tablesDuPlan.has(t))) return null;
  const entreeEnveloppes = releve.tables.find((t) => t.table === 'M_envelopes');
  if (!entreeEnveloppes?.absente) return null;
  if (!(await existe(ancienne, 'MP_core_projects')) || !(await existe(ancienne, 'MB_budgets'))) return null;

  const colsBudget = new Set((await colonnes(ancienne, 'MB_budgets')).map((c) => c.col));
  const colB = (nom, exprSiAbsente) => (colsBudget.has(nom) ? `b.${q(nom)}` : exprSiAbsente);
  const insererMeta = async (tableName, lot) => {
    const rows = lot.filter((r) => r.provenance != null).map((r) => ({ id: r.id, user_id: r.user_id, provenance: r.provenance }));
    if (!rows.length) return;
    await neuve.query(`
      INSERT INTO "M_objet_meta" (table_name, object_id, user_id, provenance)
      SELECT $1, x.id, x.user_id, x.provenance
      FROM jsonb_to_recordset($2::jsonb) AS x(id text, user_id text, provenance jsonb)
      ON CONFLICT (table_name, object_id) DO UPDATE SET user_id = excluded.user_id, provenance = excluded.provenance
    `, [tableName, JSON.stringify(rows)]);
  };

  // 1. Enveloppes : une seule ligne dans M_envelopes pour chaque projet hors racine « Projet de vie » (role = 'life').
  const { rows: [{ lot: envLot }] } = await ancienne.query(`
    SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS lot FROM (
      SELECT
        'env_' || regexp_replace(p.id, '^prj_', '') AS id,
        p.user_id,
        coalesce(b.revision, p.revision) AS revision,
        coalesce(b."createdAt", p."createdAt") AS "createdAt",
        coalesce(b."updatedAt", p."updatedAt") AS "updatedAt",
        jsonb_build_object('source', 'migration:fn-f1', 'originId', coalesce(b.id, p.id)) AS provenance,
        'coreProject'::text AS "targetType",
        CASE WHEN b."parentBudgetId" IS NOT NULL THEN 'budget' ELSE NULL END AS "funderType",
        b."parentBudgetId" AS "funderId",
        coalesce(${colB('fundingSource', 'NULL::text')}, 'cycle') AS "fundingSource",
        ${colB('allocationCents', 'NULL::bigint')} AS "amountCents",
        ${colB('allocationDate', 'NULL::date')} AS "allocationDate",
        coalesce(${colB('taskFundingRequired', 'false')}, false) AS "taskFundingRequired",
        coalesce(${colB('taskCostMode', 'NULL::text')}, 'time-left') AS "taskCostMode",
        ${colB('hourlyRateCents', 'NULL::bigint')} AS "hourlyRateCents",
        coalesce(${colB('essential', 'false')}, false) AS essential,
        CASE WHEN ${colB('abandonedAt', 'NULL::date')} IS NOT NULL THEN 'abandoned' ELSE 'active' END AS status,
        ${colB('abandonedAt', 'NULL::date')} AS "abandonedAt",
        ${colB('abandonReason', 'NULL::text')} AS "abandonReason",
        ${colB('abandonment', 'NULL::jsonb')} AS abandonment
      FROM "MP_core_projects" p
      LEFT JOIN LATERAL (
        SELECT * FROM "MB_budgets" b
        WHERE b.user_id = p.user_id AND b."coreProjectId" = p.id AND b.role = 'standard'
        ORDER BY b.ord ASC LIMIT 1
      ) b ON true
      WHERE p.user_id IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM "MB_budgets" lb
          WHERE lb.user_id = p.user_id AND lb."coreProjectId" = p.id AND lb.role = 'life'
        )
      ORDER BY p.ord
    ) t
  `);
  const envCols = `id, user_id, revision, "createdAt", "updatedAt",
    "targetType", "funderType", "funderId", "fundingSource", "amountCents", "allocationDate",
    status, "abandonedAt", "abandonReason"`;
  const envIns = envLot.length
    ? await neuve.query(`INSERT INTO "M_envelopes" (${envCols}) SELECT ${envCols} FROM jsonb_populate_recordset(NULL::"M_envelopes", $1::jsonb)`, [JSON.stringify(envLot)])
    : { rowCount: 0 };
  if (envLot.length) {
    await insererMeta('M_envelopes', envLot);
    const regles = envLot.map((e) => ({
      taskFundingRequired: Boolean(e.taskFundingRequired),
      taskCostMode: e.taskCostMode === 'time-spent' ? 'time-spent' : 'time-left',
      hourlyRateCents: e.hourlyRateCents ?? null,
      essential: Boolean(e.essential),
      projectKind: 'consumption',
      ...COMPORTEMENTS_PAR_DEFAUT,
    }));
    await neuve.query('CALL "PROC_FN_envelope_rules"($1::text[], $2::jsonb)', [envLot.map((e) => e.id), JSON.stringify(regles)]);
    const avecAbandon = envLot.filter((e) => e.abandonment != null);
    if (avecAbandon.length) {
      await neuve.query('CALL "M_PROC_envelope_abandonments"($1::text[], $2::jsonb)', [avecAbandon.map((e) => e.id), JSON.stringify(avecAbandon.map((e) => e.abandonment))]);
    }
  }

  // 2. Descente de la référence `envelopeId` et du montant `envelopeAmountCents` sur `MP_core_projects`.
  const projUpd = await neuve.query(`
    UPDATE "MP_core_projects" p
    SET "envelopeId" = e.id,
        "envelopeAmountCents" = e."amountCents"
    FROM "M_envelopes" e
    WHERE e.user_id = p.user_id
      AND e.id = 'env_' || regexp_replace(p.id, '^prj_', '')
      AND e."targetType" = 'coreProject'
  `);

  // 3. Ventilation et jauge sur `MP_tasks` (allocatedShareCents, effectiveSpentCents, budgetGaugeCents sans borne basse).
  let tasksUpdated = 0;
  if (colsBudget.has('allocationCents') && colsBudget.has('allocationDate') && colsBudget.has('taskSharesCents') && (await existe(ancienne, 'MP_tasks'))) {
    const { rows: [{ lot: tasksLot }] } = await ancienne.query(`
      WITH std AS (
        SELECT b.user_id, b.id AS budget_id, b."coreProjectId", b."allocationCents", b."allocationDate", b."taskSharesCents",
               (b."allocationCents" IS NOT NULL AND b."allocationDate" IS NOT NULL) AS regime
        FROM "MB_budgets" b
        WHERE b.role = 'standard'
      ),
      spent AS (
        SELECT o.user_id, o."taskId",
               coalesce(sum(CASE WHEN o.direction = 'income' THEN -o."realizedAmountCents" ELSE o."realizedAmountCents" END), 0)::bigint AS net_cents
        FROM "MQ_operations" o
        JOIN std b ON b.user_id = o.user_id AND b.budget_id = o."budgetId"
        WHERE o."taskId" IS NOT NULL
          AND o.status = 'realized'
          AND (
            (b.regime AND o.direction = 'charge' AND coalesce(o."accountingDate", o."realizedDate") >= b."allocationDate")
            OR (o.direction = 'income' AND (
              (b.regime AND coalesce(o."accountingDate", o."realizedDate") >= b."allocationDate")
              OR coalesce(o."independentIncome", false)
            ))
          )
        GROUP BY o.user_id, o."taskId"
      ),
      calc AS (
        SELECT t.user_id, t.id,
               CASE WHEN b."taskSharesCents" ? t.id THEN (b."taskSharesCents" ->> t.id)::bigint ELSE NULL END AS share_cents,
               coalesce(s.net_cents, 0)::bigint AS spent_cents,
               (s."taskId" IS NOT NULL) AS has_spent
        FROM "MP_tasks" t
        JOIN std b ON b.user_id = t.user_id AND b."coreProjectId" = t."projectId"
        LEFT JOIN spent s ON s.user_id = t.user_id AND s."taskId" = t.id
      )
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'user_id', c.user_id, 'id', c.id,
        'share_cents', c.share_cents, 'spent_cents', c.spent_cents,
        'gauge_cents', coalesce(c.share_cents, 0) - c.spent_cents
      )), '[]'::jsonb) AS lot
      FROM calc c
      WHERE c.share_cents IS NOT NULL OR c.has_spent
    `);
    if (tasksLot.length) {
      const tasksUpd = await neuve.query(`
        UPDATE "MP_tasks" t
        SET "allocatedShareCents" = c.share_cents,
            "effectiveSpentCents" = c.spent_cents,
            "budgetGaugeCents" = c.gauge_cents
        FROM jsonb_to_recordset($1::jsonb) AS c(user_id text, id text, share_cents bigint, spent_cents bigint, gauge_cents bigint)
        WHERE t.user_id = c.user_id AND t.id = c.id
      `, [JSON.stringify(tasksLot)]);
      tasksUpdated = tasksUpd.rowCount;
    }
  }

  // 4. Dépassements : MP_project_overruns (ancienne) → M_envelope_overruns (neuve).
  let overrunsCount = 0;
  const hasOldOverruns = await existe(ancienne, 'MP_project_overruns');
  const hasOldRequests = await existe(ancienne, 'MP_task_budget_requests');
  if (hasOldOverruns) {
    const reqCheck = hasOldRequests
      ? `CASE WHEN o."taskBudgetRequestId" IS NOT NULL AND EXISTS (
          SELECT 1 FROM "MP_task_budget_requests" tr WHERE tr.user_id = o.user_id AND tr.id = o."taskBudgetRequestId"
        ) THEN 'fnr_' || regexp_replace(o."taskBudgetRequestId", '^dmt_', '') ELSE NULL END`
      : 'NULL::text';
    const { rows: [{ lot: ovrLot }] } = await ancienne.query(`
      SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS lot FROM (
        SELECT
          'fno_' || regexp_replace(o.id, '^ovr_', '') AS id,
          o.user_id,
          o.revision,
          o."createdAt",
          o."updatedAt",
          coalesce(o.provenance, jsonb_build_object('source', 'migration:fn-f1', 'originId', o.id)) AS provenance,
          'env_' || regexp_replace(p.id, '^prj_', '') AS "envelopeId",
          ${reqCheck} AS "requestId",
          CASE WHEN o."taskId" IS NOT NULL THEN 'task' ELSE NULL END AS "requesterType",
          o."taskId" AS "requesterId",
          o."periodKey",
          o."amountCents",
          o.status,
          o.reason,
          o.note,
          o."requestedAt",
          o."decidedAt",
          o."billingDate",
          o."billedAt",
          CASE WHEN o.status = 'cancelled' THEN coalesce(o."decidedAt", o."updatedAt"::date) ELSE NULL END AS "cancelledAt"
        FROM "MP_project_overruns" o
        JOIN "MB_budgets" b ON b.user_id = o.user_id AND b.id = o."budgetId"
        JOIN "MP_core_projects" p ON p.user_id = b.user_id AND p.id = b."coreProjectId"
        WHERE NOT EXISTS (
          SELECT 1 FROM "MB_budgets" lb WHERE lb.user_id = p.user_id AND lb."coreProjectId" = p.id AND lb.role = 'life'
        )
        ORDER BY o.ord
      ) t
    `);
    const ovrCols = `id, user_id, revision, "createdAt", "updatedAt",
      "envelopeId", "requestId", "requesterType", "requesterId", "periodKey",
      "amountCents", status, reason, note, "requestedAt", "decidedAt", "billingDate", "billedAt", "cancelledAt"`;
    if (ovrLot.length) {
      const ovrIns = await neuve.query(
        `INSERT INTO "M_envelope_overruns" (${ovrCols}) SELECT ${ovrCols} FROM jsonb_populate_recordset(NULL::"M_envelope_overruns", $1::jsonb)`,
        [JSON.stringify(ovrLot)],
      );
      await insererMeta('M_envelope_overruns', ovrLot);
      overrunsCount = ovrIns.rowCount;
    }
  }

  // 5. Demandes : MP_task_budget_requests (ancienne) → M_envelope_requests (neuve).
  let requestsCount = 0;
  if (hasOldRequests) {
    const ovrCheck = hasOldOverruns
      ? `CASE WHEN r."overrunId" IS NOT NULL AND EXISTS (
          SELECT 1 FROM "MP_project_overruns" po WHERE po.user_id = r.user_id AND po.id = r."overrunId"
        ) THEN 'fno_' || regexp_replace(r."overrunId", '^ovr_', '') ELSE NULL END`
      : 'NULL::text';
    const { rows: [{ lot: reqLot }] } = await ancienne.query(`
      SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS lot FROM (
        SELECT
          'fnr_' || regexp_replace(r.id, '^dmt_', '') AS id,
          r.user_id,
          r.revision,
          r."createdAt",
          r."updatedAt",
          coalesce(r.provenance, jsonb_build_object('source', 'migration:fn-f1', 'originId', r.id)) AS provenance,
          'env_' || regexp_replace(p.id, '^prj_', '') AS "envelopeId",
          ${ovrCheck} AS "overrunId",
          'task'::text AS "requesterType",
          r."taskId" AS "requesterId",
          r."amountCents",
          r.status,
          r.reason,
          r.note,
          r."requestedAt",
          r."decidedAt"
        FROM "MP_task_budget_requests" r
        JOIN "MB_budgets" b ON b.user_id = r.user_id AND b.id = r."budgetId"
        JOIN "MP_core_projects" p ON p.user_id = b.user_id AND p.id = b."coreProjectId"
        WHERE NOT EXISTS (
          SELECT 1 FROM "MB_budgets" lb WHERE lb.user_id = p.user_id AND lb."coreProjectId" = p.id AND lb.role = 'life'
        )
        ORDER BY r.ord
      ) t
    `);
    const reqCols = `id, user_id, revision, "createdAt", "updatedAt",
      "envelopeId", "overrunId", "requesterType", "requesterId",
      "amountCents", status, reason, note, "requestedAt", "decidedAt"`;
    if (reqLot.length) {
      const reqIns = await neuve.query(
        `INSERT INTO "M_envelope_requests" (${reqCols}) SELECT ${reqCols} FROM jsonb_populate_recordset(NULL::"M_envelope_requests", $1::jsonb)`,
        [JSON.stringify(reqLot)],
      );
      await insererMeta('M_envelope_requests', reqLot);
      requestsCount = reqIns.rowCount;
    }
  }

  // 6. Retours financés : JSONB MB_budgets.taskReturns (ancienne) → M_envelope_returns (neuve).
  let returnsCount = 0;
  if (colsBudget.has('taskReturns')) {
    const { rows: [{ lot: retLot }] } = await ancienne.query(`
      SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS lot FROM (
        SELECT
          'fnx_' || md5(b.user_id || '|' || ('env_' || regexp_replace(p.id, '^prj_', '')) || '|' || kv.key) AS id,
          b.user_id,
          b.revision,
          b."createdAt",
          b."updatedAt",
          jsonb_build_object('source', 'migration:fn-f1', 'originId', b.id) AS provenance,
          'env_' || regexp_replace(p.id, '^prj_', '') AS "envelopeId",
          'task'::text AS "sourceType",
          kv.key AS "sourceId",
          coalesce(kv.value ->> 'label', 'Retour financé') AS label,
          (kv.value ->> 'amountCents')::bigint AS "amountCents",
          coalesce(kv.value ->> 'cadence', 'once') AS cadence,
          kv.value ->> 'entryKind' AS "createdEntryType",
          kv.value ->> 'entryId' AS "createdEntryId",
          NULLIF(kv.value ->> 'triggeredAt', '')::date AS "triggeredAt"
        FROM "MB_budgets" b
        JOIN "MP_core_projects" p ON p.user_id = b.user_id AND p.id = b."coreProjectId"
        CROSS JOIN LATERAL jsonb_each(b."taskReturns") AS kv(key, value)
        WHERE b.role = 'standard'
          AND jsonb_typeof(b."taskReturns") = 'object'
          AND jsonb_typeof(kv.value) = 'object'
          AND (kv.value ->> 'amountCents') IS NOT NULL
        ORDER BY b.ord, kv.key
      ) t
    `);
    const retCols = `id, user_id, revision, "createdAt", "updatedAt",
      "envelopeId", "sourceType", "sourceId", label, "amountCents", cadence,
      "createdEntryType", "createdEntryId", "triggeredAt"`;
    if (retLot.length) {
      const retIns = await neuve.query(
        `INSERT INTO "M_envelope_returns" (${retCols}) SELECT ${retCols} FROM jsonb_populate_recordset(NULL::"M_envelope_returns", $1::jsonb)`,
        [JSON.stringify(retLot)],
      );
      await insererMeta('M_envelope_returns', retLot);
      returnsCount = retIns.rowCount;
    }
  }

  return {
    envelopes: envIns.rowCount,
    projectsLinked: projUpd.rowCount,
    tasksUpdated,
    overruns: overrunsCount,
    requests: requestsCount,
    returns: returnsCount,
  };
}

/**
 * Réaligne les reçus d'idempotence historiques (`SY_creation_requests`) créés avant le Jalon F5 :
 * `taskBudgetRequest` (`dmt_<uuid>`) → `envelopeRequest` (`fnr_<uuid>`) et
 * `projectOverrun` (`ovr_<uuid>`) → `envelopeOverrun` (`fno_<uuid>`).
 */
async function migrerRecusFinancement(neuve, plan) {
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  if (!tablesDuPlan.has('SY_creation_requests') || !tablesDuPlan.has('M_envelope_requests') || !tablesDuPlan.has('M_envelope_overruns')) {
    return null;
  }
  const { rows } = await neuve.query(`
    SELECT id, "createdObjects", result
    FROM "SY_creation_requests"
    WHERE "createdObjects"::text LIKE '%dmt_%'
       OR "createdObjects"::text LIKE '%ovr_%'
       OR result::text LIKE '%dmt_%'
       OR result::text LIKE '%ovr_%'
    ORDER BY id
  `);
  if (!rows.length) return null;
  let misAJour = 0;
  for (const row of rows) {
    const seen = new Set();
    const nextCreated = [];
    for (const item of Array.isArray(row.createdObjects) ? row.createdObjects : []) {
      let mapped = item;
      if (item && typeof item === 'object') {
        if (item.kind === 'taskBudgetRequest' || (typeof item.id === 'string' && item.id.startsWith('dmt_'))) {
          mapped = { ...item, id: String(item.id).replace(/^dmt_/, 'fnr_'), kind: 'envelopeRequest' };
        } else if (item.kind === 'projectOverrun' || (typeof item.id === 'string' && item.id.startsWith('ovr_'))) {
          mapped = { ...item, id: String(item.id).replace(/^ovr_/, 'fno_'), kind: 'envelopeOverrun' };
        }
      }
      const key = mapped?.id ?? JSON.stringify(mapped);
      if (seen.has(key)) continue;
      seen.add(key);
      nextCreated.push(mapped);
    }
    let nextResult = row.result;
    if (nextResult && typeof nextResult === 'object' && !Array.isArray(nextResult)) {
      nextResult = { ...nextResult };
      if (typeof nextResult.requestId === 'string' && nextResult.requestId.startsWith('dmt_')) {
        nextResult.requestId = nextResult.requestId.replace(/^dmt_/, 'fnr_');
      }
      if (typeof nextResult.overrunId === 'string' && nextResult.overrunId.startsWith('ovr_')) {
        nextResult.overrunId = nextResult.overrunId.replace(/^ovr_/, 'fno_');
      }
    }
    await neuve.query(
      `UPDATE "SY_creation_requests" SET "createdObjects" = $2::jsonb, result = $3::jsonb WHERE id = $1`,
      [row.id, JSON.stringify(nextCreated), nextResult === null ? null : JSON.stringify(nextResult)],
    );
    misAJour += 1;
  }
  return { recus: misAJour };
}

/**
 * Migration pérenne des réglages de formules déplacés vers `financement.*` : ceux de `projets.*` (Jalon F2 / Q5), puis ceux de
 * `famille.*` quand le financement des projets du foyer a rejoint ce middleware.
 */
async function migrerFormulesFinancement(neuve, plan) {
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  if (!tablesDuPlan.has('REG_parameters')) return null;
  const prefixes = ['calcul.', 'calcul-source.', 'metric-label.'];
  const deplacees = [
    ...CLES_FORMULES_MIGREES_DEPUIS_PROJETS.map((c) => [`projets.${c}`, `financement.${c}`]),
    ...Object.entries(FORMULES_REPRISES_PAR_FINANCEMENT).map(([avant, apres]) => [`famille.${avant}`, `financement.${apres}`]),
  ];
  const paires = prefixes.flatMap((p) => deplacees.map(([ancien, nouveau]) => ({ ancien: p + ancien, nouveau: p + nouveau })));
  const payload = JSON.stringify(paires);

  const paramsUpd = await neuve.query(`
    WITH m AS (SELECT ancien, nouveau FROM jsonb_to_recordset($1::jsonb) AS x(ancien text, nouveau text))
    UPDATE "REG_parameters" p
    SET id = CASE WHEN p.id = m.ancien THEN m.nouveau ELSE p.id END,
        key = m.nouveau
    FROM m
    WHERE p.key = m.ancien
      AND NOT EXISTS (SELECT 1 FROM "REG_parameters" ex WHERE ex.key = m.nouveau OR ex.id = m.nouveau)
  `, [payload]);

  let journal = 0;
  if (tablesDuPlan.has('REG_settings_journal')) {
    const jUpd = await neuve.query(`
      WITH m AS (SELECT ancien, nouveau FROM jsonb_to_recordset($1::jsonb) AS x(ancien text, nouveau text))
      UPDATE "REG_settings_journal" j
      SET key = m.nouveau
      FROM m
      WHERE j.key = m.ancien
    `, [payload]);
    journal = jUpd.rowCount;
  }

  let snapshots = 0;
  if (tablesDuPlan.has('REG_settings_snapshots')) {
    const sUpd = await neuve.query(`
      WITH m AS (SELECT ancien, nouveau FROM jsonb_to_recordset($1::jsonb) AS x(ancien text, nouveau text)),
      cibles AS (
        SELECT s.id,
               jsonb_object_agg(
                 CASE WHEN m.nouveau IS NOT NULL AND NOT (s.values ? m.nouveau) THEN m.nouveau ELSE kv.key END,
                 kv.value
               ) AS nouvelles_valeurs
        FROM "REG_settings_snapshots" s
        CROSS JOIN LATERAL jsonb_each(s.values) AS kv(key, value)
        LEFT JOIN m ON m.ancien = kv.key
        WHERE jsonb_typeof(s.values) = 'object'
          AND EXISTS (SELECT 1 FROM m mm WHERE s.values ? mm.ancien)
        GROUP BY s.id
      )
      UPDATE "REG_settings_snapshots" s
      SET values = c.nouvelles_valeurs
      FROM cibles c
      WHERE s.id = c.id
    `, [payload]);
    snapshots = sUpd.rowCount;
  }

  if (paramsUpd.rowCount === 0 && journal === 0 && snapshots === 0) return null;
  return { parameters: paramsUpd.rowCount, journal, snapshots };
}

export const MIGRATION_FINANCEMENT = {
  id: 'financement-fn',
  estActive: (tablesDuPlan) => tablesDuPlan.has('M_envelopes'),
  tablesMigrees: TABLES_MIGREES_VERS_FN,
  colonnesMigrees: COLONNES_MIGREES_VERS_FN,
  async executer({ ancienne, neuve, plan, releve }) {
    const bilan = {};
    const financement = await peuplerFinancement(ancienne, neuve, plan, releve);
    if (financement) bilan.financement = financement;
    const recusMigres = await migrerRecusFinancement(neuve, plan);
    if (recusMigres) bilan.recusFinancementMigres = recusMigres;
    const formulesMigrees = await migrerFormulesFinancement(neuve, plan);
    if (formulesMigrees) bilan.formulesFinancementMigrees = formulesMigrees;
    return bilan;
  },
};
