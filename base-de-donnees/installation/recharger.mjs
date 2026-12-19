// CODE D'INSTALLATION DE LA BASE — rechargement des données d'une ancienne base dans une base neuve, pendant son
// installation (même transaction : si une seule vérification échoue, la base neuve n'existe pas).
// Ce qui est repris : chaque table de collection du plan, les partitions, le journal des commandes et les valeurs du
// site (PARAM_store, sauf la version de l'installation). Ce qui ne l'est pas : les catalogues que l'installateur
// écrit lui-même (tables, colonnes, objets SQL, lectures), les résultats et empreintes des procédures (recalculés),
// les limites de débit (passagères). Une table de l'ancienne base absente du plan est signalée et reste dans
// l'ancienne base et dans la sauvegarde.
// Précautions : une colonne de l'ancienne base absente de la neuve qui porte une valeur ARRÊTE le rechargement (rien
// ne se perd en silence) ; un champ rangé dans une autre colonne aussi. Après la copie, chaque table est comparée
// ligne à ligne (nombre de lignes et empreinte md5 de toutes les valeurs reprises).
import pg from 'pg';
import { q } from '../../api/src/socle/data/engines/tables.mjs';
import { CLES_FORMULES_MIGREES_DEPUIS_PROJETS } from '../../api/src/socle/calc/catalogue/financement.mjs';

const NON_REPRISES = new Set(['PARAM_tables', 'PARAM_colonnes', 'PARAM_objets_sql', 'PARAM_lectures', 'PARAM_limites',
  'PARAM_empreintes', 'PARAM_lancements', 'PARAM_formules', 'PARAM_reglages']);
const CLES_DE_L_INSTALLATEUR = ['@installation', '@payloadSchemaVersion'];
const PAQUET = 2000;

/**
 * Tables et colonnes historiques migrées vers la zone Financement (`FN_*`, `MP_core_projects`, `MP_tasks`, Jalon F5).
 * Acceptées lors du rechargement d'une base antérieure à F5 (pre-F1 ou F1–F4) dès lors que `FN_envelopes` existe dans
 * la base neuve : toute autre colonne disparue portant une valeur continue d'arrêter le rechargement.
 */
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

async function colonnes(client, table) {
  const { rows } = await client.query(`SELECT a.attname AS col, format_type(a.atttypid, a.atttypmod) AS type
    FROM pg_attribute a WHERE a.attrelid = to_regclass($1) AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum`, [q(table)]);
  return rows;
}

async function existe(client, table) {
  return Boolean((await client.query('SELECT to_regclass($1) AS t', [q(table)])).rows[0].t);
}

async function clePrimaire(client, table) {
  const { rows } = await client.query(`SELECT a.attname AS col FROM pg_index i
    JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
    WHERE i.indrelid = to_regclass($1) AND i.indisprimary ORDER BY array_position(i.indkey, a.attnum)`, [q(table)]);
  return rows.map((r) => r.col);
}

/** Champ → colonne d'une table, d'après le catalogue PARAM_colonnes d'une base. */
async function catalogue(client, table) {
  if (!(await existe(client, 'PARAM_colonnes'))) return new Map();
  const { rows } = await client.query('SELECT field_key, column_name FROM "PARAM_colonnes" WHERE table_name = $1', [table]);
  return new Map(rows.map((r) => [r.column_name, r.field_key]));
}

/** Empreinte des lignes d'une table sur des colonnes données (valeurs converties dans le type de la base neuve). */
async function empreinte(client, table, cols, cle, types) {
  const valeurs = cols.map((c) => `${q(c)}::${types.get(c)}`).join(', ');
  const { rows: [r] } = await client.query(`SELECT count(*)::bigint AS n,
      coalesce(md5(string_agg(md5(jsonb_build_array(${valeurs})::text), '' ORDER BY ${cle.map(q).join(', ')})), '') AS md5
    FROM ${q(table)}`);
  return { n: Number(r.n), md5: r.md5 };
}

/**
 * Recharge dans `neuve` (connexion en transaction, base installée sans données) les données de l'ancienne base.
 * Rend le relevé table par table : lignes reprises, colonnes vides abandonnées, tables laissées de côté.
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
    const aFinancement = tablesDuPlan.has('FN_envelopes');
    const aReprendre = [...plan.map((t) => t.table), 'PARAM_partitions', 'PARAM_journal', 'PARAM_store'];
    const { rows: toutes } = await ancienne.query(`SELECT relname FROM pg_class
      WHERE relnamespace = current_schema()::regnamespace AND relkind = 'r' ORDER BY 1`);
    const prevues = new Set([...aReprendre, ...NON_REPRISES]);
    for (const { relname } of toutes) {
      if (prevues.has(relname) || /^[A-Z]+_(ent|res)_/.test(relname)) continue;
      const { rows: [{ n }] } = await ancienne.query(`SELECT count(*)::int AS n FROM ${q(relname)}`);
      if (aFinancement && TABLES_MIGREES_VERS_FN.has(relname)) {
        tablesMigrees.push({ table: relname, lignes: n });
      } else {
        releve.laissees.push({ table: relname, lignes: n });
      }
    }
    for (const table of aReprendre) {
      if (!(await existe(ancienne, table))) { releve.tables.push({ table, lignes: 0, absente: true }); continue; }
      const avant = await colonnes(ancienne, table);
      const apres = new Map((await colonnes(neuve, table)).map((c) => [c.col, c.type]));
      const communes = avant.map((c) => c.col).filter((c) => apres.has(c));
      const autoriseesFn = aFinancement ? COLONNES_MIGREES_VERS_FN.get(table) : null;
      // Une colonne qui disparaît ne doit rien porter (sauf colonne explicitement migrée vers FN_).
      for (const { col } of avant.filter((c) => !apres.has(c.col))) {
        const { rows: [{ n }] } = await ancienne.query(`SELECT count(*)::int AS n FROM ${q(table)} WHERE ${q(col)} IS NOT NULL`);
        if (n) {
          if (autoriseesFn?.has(col)) {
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
        const { rows } = await ancienne.query(`SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS lot FROM (
          SELECT ${liste} FROM ${q(table)} ${filtre} ORDER BY ${cle.map(q).join(', ')} LIMIT ${PAQUET} OFFSET ${depuis}) t`, params);
        const lot = rows[0].lot;
        if (!lot.length) break;
        await neuve.query(`INSERT INTO ${q(table)} (${liste}) SELECT ${liste} FROM jsonb_populate_recordset(NULL::${q(table)}, $1::jsonb)`, [JSON.stringify(lot)]);
        lignes += lot.length;
      }
      // Compteurs (ord, seq…) : repartent après la plus grande valeur reprise.
      for (const col of communes) {
        const { rows: [s] } = await neuve.query('SELECT pg_get_serial_sequence($1, $2) AS seq', [q(table), col]);
        if (s.seq) await neuve.query(`SELECT setval($1, coalesce((SELECT max(${q(col)}) FROM ${q(table)}), 0) + 1, false)`, [s.seq]);
      }
      // Vérification : mêmes lignes, mêmes valeurs (converties dans le type de la base neuve).
      if (table !== 'PARAM_store') {
        const [a, b] = [await empreinte(ancienne, table, communes, cle, apres), await empreinte(neuve, table, communes, cle, apres)];
        if (a.n !== b.n || a.md5 !== b.md5) throw new Error(`Rechargement arrêté : ${table} diffère après la copie (${a.n} → ${b.n} lignes).`);
      }
      releve.tables.push({ table, lignes });
    }
    if (tablesMigrees.length) releve.tablesMigrees = tablesMigrees;
    if (colonnesMigrees.length) releve.colonnesMigrees = colonnesMigrees;
    const financement = await peuplerFinancement(ancienne, neuve, plan, releve);
    if (financement) releve.financement = financement;
    const recusMigres = await migrerRecusFinancement(neuve, plan);
    if (recusMigres) releve.recusFinancementMigres = recusMigres;
    const formulesMigrees = await migrerFormulesFinancement(neuve, plan);
    if (formulesMigrees) releve.formulesFinancementMigrees = formulesMigrees;
    await ancienne.query('COMMIT');
    return releve;
  } finally {
    await ancienne.end();
  }
}

/**
 * Peuplement initial déterministe de la zone Financement (`FN_*`) lors du rechargement d'une base antérieure à
 * l'introduction de `FN_envelopes` (sauvegardes pre-F1) : lit directement depuis `ancienne` (où vivent encore les
 * anciennes colonnes `MB_budgets` et tables `MP_project_overruns` / `MP_task_budget_requests`) et peuple la base neuve :
 *   1. Crée 1 enveloppe `FN_envelopes` (`targetType = 'coreProject'`) par projet hors projet de vie ;
 *   2. Descend `envelopeId` et `envelopeAmountCents` sur `MP_core_projects` ;
 *   3. Calcule et descend `allocatedShareCents`, `effectiveSpentCents` et `budgetGaugeCents` sur `MP_tasks` ;
 *   4. Reprise 1-à-1 des dépassements (`MP_project_overruns` → `FN_envelope_overruns`), demandes
 *      (`MP_task_budget_requests` → `FN_envelope_requests`) et retours JSONB (`MB_budgets.taskReturns` → `FN_envelope_returns`).
 * Idempotent : ne tourne que si `FN_envelopes` était absente de l'ancienne base.
 */
async function peuplerFinancement(ancienne, neuve, plan, releve) {
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  const requisesNeuve = [
    'FN_envelopes', 'FN_envelope_overruns', 'FN_envelope_requests', 'FN_envelope_returns',
    'MP_core_projects', 'MP_tasks', 'MB_budgets', 'MQ_operations',
  ];
  if (!requisesNeuve.every((t) => tablesDuPlan.has(t))) return null;
  const entreeEnveloppes = releve.tables.find((t) => t.table === 'FN_envelopes');
  if (!entreeEnveloppes?.absente) return null;
  if (!(await existe(ancienne, 'MP_core_projects')) || !(await existe(ancienne, 'MB_budgets'))) return null;

  const colsBudget = new Set((await colonnes(ancienne, 'MB_budgets')).map((c) => c.col));
  const colB = (nom, exprSiAbsente) => (colsBudget.has(nom) ? `b.${q(nom)}` : exprSiAbsente);

  // 1. Enveloppes : une seule ligne dans FN_envelopes pour chaque projet hors racine « Projet de vie » (role = 'life').
  const { rows: [{ lot: envLot }] } = await ancienne.query(`
    SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS lot FROM (
      SELECT
        'env_' || regexp_replace(p.id, '^prj_', '') AS id,
        p.user_id,
        coalesce(b.revision, p.revision) AS revision,
        'env_' || regexp_replace(p.id, '^prj_', '') AS data_id,
        'envelope'::text AS kind,
        p.user_id AS "userId",
        coalesce(b.revision, p.revision) AS data_revision,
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
  const envCols = `id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", provenance,
    "targetType", "funderType", "funderId", "fundingSource", "amountCents", "allocationDate",
    "taskFundingRequired", "taskCostMode", "hourlyRateCents", essential, status,
    "abandonedAt", "abandonReason", abandonment`;
  const envIns = envLot.length
    ? await neuve.query(`INSERT INTO "FN_envelopes" (${envCols}) SELECT ${envCols} FROM jsonb_populate_recordset(NULL::"FN_envelopes", $1::jsonb)`, [JSON.stringify(envLot)])
    : { rowCount: 0 };

  // 2. Descente de la référence `envelopeId` et du montant `envelopeAmountCents` sur `MP_core_projects`.
  const projUpd = await neuve.query(`
    UPDATE "MP_core_projects" p
    SET "envelopeId" = e.id,
        "envelopeAmountCents" = e."amountCents"
    FROM "FN_envelopes" e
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

  // 4. Dépassements : MP_project_overruns (ancienne) → FN_envelope_overruns (neuve).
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
          'fno_' || regexp_replace(o.id, '^ovr_', '') AS data_id,
          'envelopeOverrun'::text AS kind,
          o.user_id AS "userId",
          o.revision AS data_revision,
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
    const ovrCols = `id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", provenance,
      "envelopeId", "requestId", "requesterType", "requesterId", "periodKey",
      "amountCents", status, reason, note, "requestedAt", "decidedAt", "billingDate", "billedAt", "cancelledAt"`;
    if (ovrLot.length) {
      const ovrIns = await neuve.query(
        `INSERT INTO "FN_envelope_overruns" (${ovrCols}) SELECT ${ovrCols} FROM jsonb_populate_recordset(NULL::"FN_envelope_overruns", $1::jsonb)`,
        [JSON.stringify(ovrLot)],
      );
      overrunsCount = ovrIns.rowCount;
    }
  }

  // 5. Demandes : MP_task_budget_requests (ancienne) → FN_envelope_requests (neuve).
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
          'fnr_' || regexp_replace(r.id, '^dmt_', '') AS data_id,
          'envelopeRequest'::text AS kind,
          r.user_id AS "userId",
          r.revision AS data_revision,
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
    const reqCols = `id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", provenance,
      "envelopeId", "overrunId", "requesterType", "requesterId",
      "amountCents", status, reason, note, "requestedAt", "decidedAt"`;
    if (reqLot.length) {
      const reqIns = await neuve.query(
        `INSERT INTO "FN_envelope_requests" (${reqCols}) SELECT ${reqCols} FROM jsonb_populate_recordset(NULL::"FN_envelope_requests", $1::jsonb)`,
        [JSON.stringify(reqLot)],
      );
      requestsCount = reqIns.rowCount;
    }
  }

  // 6. Retours financés : JSONB MB_budgets.taskReturns (ancienne) → FN_envelope_returns (neuve).
  let returnsCount = 0;
  if (colsBudget.has('taskReturns')) {
    const { rows: [{ lot: retLot }] } = await ancienne.query(`
      SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS lot FROM (
        SELECT
          'fnx_' || md5(b.user_id || '|' || ('env_' || regexp_replace(p.id, '^prj_', '')) || '|' || kv.key) AS id,
          b.user_id,
          b.revision,
          'fnx_' || md5(b.user_id || '|' || ('env_' || regexp_replace(p.id, '^prj_', '')) || '|' || kv.key) AS data_id,
          'envelopeReturn'::text AS kind,
          b.user_id AS "userId",
          b.revision AS data_revision,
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
    const retCols = `id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", provenance,
      "envelopeId", "sourceType", "sourceId", label, "amountCents", cadence,
      "createdEntryType", "createdEntryId", "triggeredAt"`;
    if (retLot.length) {
      const retIns = await neuve.query(
        `INSERT INTO "FN_envelope_returns" (${retCols}) SELECT ${retCols} FROM jsonb_populate_recordset(NULL::"FN_envelope_returns", $1::jsonb)`,
        [JSON.stringify(retLot)],
      );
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
 * `projectOverrun` (`ovr_<uuid>`) → `envelopeOverrun` (`fno_<uuid>`), avec déduplication si F4 avait
 * déjà enregistré l'objet `FN_` à côté de l'objet historique. Préserve `OM-REQ-01` à 0 anomalie.
 * Idempotent : ne modifie que les reçus contenant encore un préfixe historique.
 */
async function migrerRecusFinancement(neuve, plan) {
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  if (!tablesDuPlan.has('SY_creation_requests') || !tablesDuPlan.has('FN_envelope_requests') || !tablesDuPlan.has('FN_envelope_overruns')) {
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
 * Migration pérenne des réglages de formules déplacés de `projets.*` vers `financement.*` (Jalon F2 / Q5) :
 * reprend automatiquement toute formule, source ou libellé personnalisé dans REG_parameters, REG_settings_journal
 * et REG_settings_snapshots. Idempotent : ne modifie que les anciennes clés encore présentes.
 */
async function migrerFormulesFinancement(neuve, plan) {
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  if (!tablesDuPlan.has('REG_parameters')) return null;
  const prefixes = ['calcul.', 'calcul-source.', 'metric-label.'];
  const paires = prefixes.flatMap((p) =>
    CLES_FORMULES_MIGREES_DEPUIS_PROJETS.map((c) => ({ ancien: `${p}projets.${c}`, nouveau: `${p}financement.${c}` })),
  );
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
