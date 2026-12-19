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

/**
 * Colonnes JSONB structurées normalisées en tables relationnelles ou scalaires typés (Chantier Normalisation JSONB)
 * et colonnes historiques mortes (0 valeur non nulle). Acceptées au rechargement dès lors que `MB_budget_caps` existe
 * dans la base neuve : toute autre colonne disparue portant une valeur continue d'arrêter le rechargement.
 */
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
async function empreinte(client, table, cols, cle, types, typesSource = null) {
  const valeurs = cols.map((c) => {
    const cible = types.get(c);
    const source = typesSource?.get(c);
    if (cible === 'text[]' && source === 'jsonb') {
      return `CASE WHEN jsonb_typeof(${q(c)}) = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(${q(c)})) END`;
    }
    return `${q(c)}::${cible}`;
  }).join(', ');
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
    const aNormalisation = tablesDuPlan.has('MB_budget_caps');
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
      const avantTypes = new Map(avant.map((c) => [c.col, c.type]));
      const apres = new Map((await colonnes(neuve, table)).map((c) => [c.col, c.type]));
      const communes = avant.map((c) => c.col).filter((c) => apres.has(c));
      const autoriseesFn = aFinancement ? COLONNES_MIGREES_VERS_FN.get(table) : null;
      const autoriseesNorm = aNormalisation ? COLONNES_NORMALISEES_JSONB.get(table) : null;
      // Une colonne qui disparaît ne doit rien porter (sauf colonne explicitement migrée vers FN_ ou normalisée).
      for (const { col } of avant.filter((c) => !apres.has(c.col))) {
        const { rows: [{ n }] } = await ancienne.query(`SELECT count(*)::int AS n FROM ${q(table)} WHERE ${q(col)} IS NOT NULL`);
        if (n) {
          if (autoriseesFn?.has(col) || autoriseesNorm?.has(col)) {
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
        const [a, b] = [await empreinte(ancienne, table, communes, cle, apres, avantTypes), await empreinte(neuve, table, communes, cle, apres)];
        if (a.n !== b.n || a.md5 !== b.md5) throw new Error(`Rechargement arrêté : ${table} diffère après la copie (${a.n} → ${b.n} lignes).`);
      }
      releve.tables.push({ table, lignes });
    }
    if (tablesMigrees.length) releve.tablesMigrees = tablesMigrees;
    if (colonnesMigrees.length) releve.colonnesMigrees = colonnesMigrees;
    const financement = await peuplerFinancement(ancienne, neuve, plan, releve);
    if (financement) releve.financement = financement;
    const normalisation = await peuplerNormalisationJsonb(ancienne, neuve, plan, releve);
    if (normalisation) releve.normalisationJsonb = normalisation;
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
 * Peuplement déterministe et idempotent des tables et colonnes scalaires issues de la normalisation des JSONB
 * structurés :
 *   1. `MB_budgets.{capsCents, pendingCapRefs, removedCapRefs}` → `MB_budget_caps` ;
 *   2. `MB_budgets.objectives` → scalaires typés (`savingsTargetCents`, `surplusTargetCents`, `surplusPeriods`, `surplusStartKey`) ;
 *   3. `CL_closures.capsCents` → `CL_closure_caps` ;
 *   4. `CL_closures.bilan -> 'projects'` → `CL_closure_projects` + scalaires de synthèse bilan/parcours + backfill `savingsTargetCents` ;
 *   5. `CL_cycle_links.closingPlan` → `CL_closing_decisions` ;
 *   6. `MQ_operations.{carriedFrom, carriedTo}` → 6 scalaires typés `carriedFrom*` / `carriedTo*` ;
 *   7. `PT_patrimoines.projectionSettings` → scalaires typés (`horizonYears`, `annualReturnPct`, `inflationPct`, `inflationSource`, `contributionCents`, `contributionCadence`) ;
 *   8. `PT_capitalizations.source` → `sourceKind`, `sourceId`.
 * Idempotent : chaque étape ne s'exécute que si la structure cible était absente ou l'ancienne colonne JSONB existait.
 */
async function peuplerNormalisationJsonb(ancienne, neuve, plan, releve) {
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  const stats = {};
  const estAbsente = (table) => Boolean(releve.tables.find((t) => t.table === table)?.absente);
  const colsDe = async (table) => ((await existe(ancienne, table)) ? new Set((await colonnes(ancienne, table)).map((c) => c.col)) : new Set());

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
            'bcap_' || md5(d.user_id || '|' || d.budget_id || '|' || d.ref) AS data_id,
            'budgetCap'::text AS kind,
            d.user_id AS "userId",
            coalesce(d.revision, 1) AS data_revision,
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
        const cols = `id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", provenance,
          "budgetId", "costCenterRef", "capCents", state`;
        const ins = await neuve.query(
          `INSERT INTO "MB_budget_caps" (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::"MB_budget_caps", $1::jsonb)`,
          [JSON.stringify(lot)],
        );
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
            'clcp_' || md5(k.user_id || '|' || k.id || '|' || kv.key) AS data_id,
            'closureCap'::text AS kind,
            k.user_id AS "userId",
            coalesce(k.revision, 1) AS data_revision,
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
        const cols = `id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", provenance,
          "closureId", "costCenterRef", "capCents"`;
        const ins = await neuve.query(
          `INSERT INTO "CL_closure_caps" (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::"CL_closure_caps", $1::jsonb)`,
          [JSON.stringify(lot)],
        );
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
            'clpr_' || md5(k.user_id || '|' || k.id || '|' || x.n::text) AS data_id,
            'closureProject'::text AS kind,
            k.user_id AS "userId",
            coalesce(k.revision, 1) AS data_revision,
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
        const cols = `id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", provenance,
          "closureId", rang, "fundingSource", "budgetId", "coreProjectId", name, "paidCents", "paymentCount",
          "allocationCents", "allocationDate", "allocatedInPeriod", "paidToDateCents"`;
        const ins = await neuve.query(
          `INSERT INTO "CL_closure_projects" (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::"CL_closure_projects", $1::jsonb)`,
          [JSON.stringify(projLot)],
        );
        stats.closureProjects = ins.rowCount;
      }

      // Scalaires de synthèse bilan/parcours + backfill savingsTargetCents + capsFrozen sur CL_closures.
      const hasJourney = colsC.has('journey');
      const hasCaps = colsC.has('capsCents');
      const { rows: [{ lot: sumLot }] } = await ancienne.query(`
        SELECT coalesce(jsonb_agg(jsonb_build_object(
          'id', k.id,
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
                WHEN k."savingsTargetCents" IS NOT NULL OR 'savingsTargetCents' = ANY(k._forecast_json_nulls)
                THEN k."savingsTargetCents"
                ELSE x."bilanSavingsTarget" END,
              _forecast_json_nulls = CASE
                WHEN k."savingsTargetCents" IS NULL AND NOT ('savingsTargetCents' = ANY(k._forecast_json_nulls)) AND x."bilanSavingsNull"
                THEN array_append(k._forecast_json_nulls, 'savingsTargetCents')
                ELSE k._forecast_json_nulls END
          FROM jsonb_to_recordset($1::jsonb) AS x(
            id text, "capsFrozen" boolean, "bilanRecorded" boolean, "capitalizedCents" bigint, "projectsCents" bigint,
            "withdrawnCents" bigint, "receivedCents" bigint, "spentCents" bigint, "stockAfterCents" bigint,
            "deferredCount" integer, "bilanSavingsTarget" bigint, "bilanSavingsNull" boolean
          )
          WHERE k.id = x.id
        `, [JSON.stringify(sumLot)]);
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
            'cldc_' || md5(d.user_id || '|' || d.link_id || '|' || d.period_key || '|' || d.point_id) AS data_id,
            'closingDecision'::text AS kind,
            d.user_id AS "userId",
            coalesce(d.revision, 1) AS data_revision,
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
        const cols = `id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", provenance,
          "cycleLinkId", "periodKey", "pointId", "targetPeriodKey", state`;
        const ins = await neuve.query(
          `INSERT INTO "CL_closing_decisions" (${cols}) SELECT ${cols} FROM jsonb_populate_recordset(NULL::"CL_closing_decisions", $1::jsonb)`,
          [JSON.stringify(lot)],
        );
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
