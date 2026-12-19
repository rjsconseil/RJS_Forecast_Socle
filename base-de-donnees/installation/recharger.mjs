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
  try {
    await ancienne.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const aReprendre = [...plan.map((t) => t.table), 'PARAM_partitions', 'PARAM_journal', 'PARAM_store'];
    const { rows: toutes } = await ancienne.query(`SELECT relname FROM pg_class
      WHERE relnamespace = current_schema()::regnamespace AND relkind = 'r' ORDER BY 1`);
    const prevues = new Set([...aReprendre, ...NON_REPRISES]);
    for (const { relname } of toutes) {
      if (prevues.has(relname) || /^[A-Z]+_(ent|res)_/.test(relname)) continue;
      const { rows: [{ n }] } = await ancienne.query(`SELECT count(*)::int AS n FROM ${q(relname)}`);
      releve.laissees.push({ table: relname, lignes: n });
    }
    for (const table of aReprendre) {
      if (!(await existe(ancienne, table))) { releve.tables.push({ table, lignes: 0, absente: true }); continue; }
      const avant = await colonnes(ancienne, table);
      const apres = new Map((await colonnes(neuve, table)).map((c) => [c.col, c.type]));
      const communes = avant.map((c) => c.col).filter((c) => apres.has(c));
      // Une colonne qui disparaît ne doit rien porter.
      for (const { col } of avant.filter((c) => !apres.has(c.col))) {
        const { rows: [{ n }] } = await ancienne.query(`SELECT count(*)::int AS n FROM ${q(table)} WHERE ${q(col)} IS NOT NULL`);
        if (n) throw new Error(`Rechargement arrêté : ${table}.${col} porte ${n} valeur(s) et n’existe plus dans la base neuve.`);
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
    const financement = await peuplerFinancement(neuve, plan, releve);
    if (financement) releve.financement = financement;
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
 * l'introduction de `FN_envelopes` :
 *   1. Crée 1 enveloppe `FN_envelopes` (`targetType = 'coreProject'`) par projet hors projet de vie ;
 *   2. Descend `envelopeId` et `envelopeAmountCents` sur `MP_core_projects` ;
 *   3. Calcule et descend `allocatedShareCents`, `effectiveSpentCents` et `budgetGaugeCents` sur `MP_tasks` ;
 *   4. Reprise 1-à-1 des dépassements (`MP_project_overruns` → `FN_envelope_overruns`), demandes
 *      (`MP_task_budget_requests` → `FN_envelope_requests`) et retours JSONB (`MB_budgets.taskReturns` → `FN_envelope_returns`).
 * Idempotent : ne tourne que si `FN_envelopes` était absente de l'ancienne base.
 */
async function peuplerFinancement(neuve, plan, releve) {
  const tablesDuPlan = new Set(plan.map((t) => t.table));
  const requises = [
    'FN_envelopes', 'FN_envelope_overruns', 'FN_envelope_requests', 'FN_envelope_returns',
    'MP_core_projects', 'MP_tasks', 'MB_budgets', 'MQ_operations', 'MP_project_overruns', 'MP_task_budget_requests',
  ];
  if (!requises.every((t) => tablesDuPlan.has(t))) return null;
  const entreeEnveloppes = releve.tables.find((t) => t.table === 'FN_envelopes');
  if (!entreeEnveloppes?.absente) return null;

  // 1. Enveloppes : une seule ligne dans FN_envelopes pour chaque projet hors racine « Projet de vie » (role = 'life').
  const envIns = await neuve.query(`
    INSERT INTO "FN_envelopes" (
      id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", provenance,
      "targetType", "funderType", "funderId", "fundingSource", "amountCents", "allocationDate",
      "taskFundingRequired", "taskCostMode", "hourlyRateCents", essential, status,
      "abandonedAt", "abandonReason", abandonment
    )
    SELECT
      'env_' || regexp_replace(p.id, '^prj_', '') AS id,
      p.user_id,
      coalesce(b.revision, p.revision),
      'env_' || regexp_replace(p.id, '^prj_', '') AS data_id,
      'envelope',
      p.user_id,
      coalesce(b.revision, p.revision),
      coalesce(b."createdAt", p."createdAt"),
      coalesce(b."updatedAt", p."updatedAt"),
      jsonb_build_object('source', 'migration:fn-f1', 'originId', coalesce(b.id, p.id)),
      'coreProject',
      CASE WHEN b."parentBudgetId" IS NOT NULL THEN 'budget' ELSE NULL END,
      b."parentBudgetId",
      coalesce(b."fundingSource", 'cycle'),
      b."allocationCents",
      b."allocationDate",
      coalesce(b."taskFundingRequired", false),
      coalesce(b."taskCostMode", 'time-left'),
      b."hourlyRateCents",
      coalesce(b.essential, false),
      CASE WHEN b."abandonedAt" IS NOT NULL THEN 'abandoned' ELSE 'active' END,
      b."abandonedAt",
      b."abandonReason",
      b.abandonment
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
  `);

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
  const tasksUpd = await neuve.query(`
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
    UPDATE "MP_tasks" t
    SET "allocatedShareCents" = c.share_cents,
        "effectiveSpentCents" = c.spent_cents,
        "budgetGaugeCents" = coalesce(c.share_cents, 0) - c.spent_cents
    FROM calc c
    WHERE t.user_id = c.user_id AND t.id = c.id
      AND (c.share_cents IS NOT NULL OR c.has_spent)
  `);

  // 4. Dépassements : MP_project_overruns → FN_envelope_overruns.
  const ovrIns = await neuve.query(`
    INSERT INTO "FN_envelope_overruns" (
      id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", provenance,
      "envelopeId", "requestId", "requesterType", "requesterId", "periodKey",
      "amountCents", status, reason, note, "requestedAt", "decidedAt", "billingDate", "billedAt", "cancelledAt"
    )
    SELECT
      'fno_' || regexp_replace(o.id, '^ovr_', '') AS id,
      o.user_id,
      o.revision,
      'fno_' || regexp_replace(o.id, '^ovr_', '') AS data_id,
      'envelopeOverrun',
      o.user_id,
      o.revision,
      o."createdAt",
      o."updatedAt",
      coalesce(o.provenance, jsonb_build_object('source', 'migration:fn-f1', 'originId', o.id)),
      p."envelopeId",
      CASE WHEN o."taskBudgetRequestId" IS NOT NULL AND EXISTS (
        SELECT 1 FROM "MP_task_budget_requests" tr WHERE tr.user_id = o.user_id AND tr.id = o."taskBudgetRequestId"
      ) THEN 'fnr_' || regexp_replace(o."taskBudgetRequestId", '^dmt_', '') ELSE NULL END,
      CASE WHEN o."taskId" IS NOT NULL THEN 'task' ELSE NULL END,
      o."taskId",
      o."periodKey",
      o."amountCents",
      o.status,
      o.reason,
      o.note,
      o."requestedAt",
      o."decidedAt",
      o."billingDate",
      o."billedAt",
      CASE WHEN o.status = 'cancelled' THEN coalesce(o."decidedAt", o."updatedAt"::date) ELSE NULL END
    FROM "MP_project_overruns" o
    JOIN "MB_budgets" b ON b.user_id = o.user_id AND b.id = o."budgetId"
    JOIN "MP_core_projects" p ON p.user_id = b.user_id AND p.id = b."coreProjectId"
    WHERE p."envelopeId" IS NOT NULL
    ORDER BY o.ord
  `);

  // 5. Demandes : MP_task_budget_requests → FN_envelope_requests.
  const reqIns = await neuve.query(`
    INSERT INTO "FN_envelope_requests" (
      id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", provenance,
      "envelopeId", "overrunId", "requesterType", "requesterId",
      "amountCents", status, reason, note, "requestedAt", "decidedAt"
    )
    SELECT
      'fnr_' || regexp_replace(r.id, '^dmt_', '') AS id,
      r.user_id,
      r.revision,
      'fnr_' || regexp_replace(r.id, '^dmt_', '') AS data_id,
      'envelopeRequest',
      r.user_id,
      r.revision,
      r."createdAt",
      r."updatedAt",
      coalesce(r.provenance, jsonb_build_object('source', 'migration:fn-f1', 'originId', r.id)),
      p."envelopeId",
      CASE WHEN r."overrunId" IS NOT NULL AND EXISTS (
        SELECT 1 FROM "FN_envelope_overruns" fo
        WHERE fo.user_id = r.user_id AND fo.id = 'fno_' || regexp_replace(r."overrunId", '^ovr_', '')
      ) THEN 'fno_' || regexp_replace(r."overrunId", '^ovr_', '') ELSE NULL END,
      'task',
      r."taskId",
      r."amountCents",
      r.status,
      r.reason,
      r.note,
      r."requestedAt",
      r."decidedAt"
    FROM "MP_task_budget_requests" r
    JOIN "MB_budgets" b ON b.user_id = r.user_id AND b.id = r."budgetId"
    JOIN "MP_core_projects" p ON p.user_id = b.user_id AND p.id = b."coreProjectId"
    WHERE p."envelopeId" IS NOT NULL
    ORDER BY r.ord
  `);

  // 6. Retours financés : JSONB MB_budgets.taskReturns → FN_envelope_returns.
  const retIns = await neuve.query(`
    INSERT INTO "FN_envelope_returns" (
      id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", provenance,
      "envelopeId", "sourceType", "sourceId", label, "amountCents", cadence,
      "createdEntryType", "createdEntryId", "triggeredAt"
    )
    SELECT
      'fnx_' || md5(b.user_id || '|' || p."envelopeId" || '|' || kv.key) AS id,
      b.user_id,
      b.revision,
      'fnx_' || md5(b.user_id || '|' || p."envelopeId" || '|' || kv.key) AS data_id,
      'envelopeReturn',
      b.user_id,
      b.revision,
      b."createdAt",
      b."updatedAt",
      jsonb_build_object('source', 'migration:fn-f1', 'originId', b.id),
      p."envelopeId",
      'task',
      kv.key,
      coalesce(kv.value ->> 'label', 'Retour financé'),
      (kv.value ->> 'amountCents')::bigint,
      coalesce(kv.value ->> 'cadence', 'once'),
      kv.value ->> 'entryKind',
      kv.value ->> 'entryId',
      NULLIF(kv.value ->> 'triggeredAt', '')::date
    FROM "MB_budgets" b
    JOIN "MP_core_projects" p ON p.user_id = b.user_id AND p.id = b."coreProjectId"
    CROSS JOIN LATERAL jsonb_each(b."taskReturns") AS kv(key, value)
    WHERE b.role = 'standard'
      AND p."envelopeId" IS NOT NULL
      AND jsonb_typeof(b."taskReturns") = 'object'
      AND jsonb_typeof(kv.value) = 'object'
      AND (kv.value ->> 'amountCents') IS NOT NULL
    ORDER BY b.ord, kv.key
  `);

  return {
    envelopes: envIns.rowCount,
    projectsLinked: projUpd.rowCount,
    tasksUpdated: tasksUpd.rowCount,
    overruns: ovrIns.rowCount,
    requests: reqIns.rowCount,
    returns: retIns.rowCount,
  };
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
