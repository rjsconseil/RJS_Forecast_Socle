// Lot 1A — Banc d'équivalence croisée centime par centime entre Forecast (`PROC_FN_*`) et le moteur de Financement
// autonome `f_moteur/` dans un schéma isolé (`Financement_equiv_*`) alimenté uniquement par ses boîtes d'entrée `feed()`.
// Couvre l'ensemble des 14 indicateurs clés et des 5 lectures (`envelopes`, `items`, `sources`, `abandonment`, `settlements`)
// sur un jeu de données complet : enveloppe simple, multi-sources (cycle + patrimoine), mode « covered », dépassements
// (en attente / approuvé / facturé), demande ouverte, retour financé, étalement multi-cycles, enveloppe arrêtée
// (`releaseOnInactive`), enveloppe non dotée et dépenses récurrentes.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { randomBytes } from 'node:crypto';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { f_createEngine } from '../../f_moteur/api/f_engine.mjs';
import { f_install } from '../../f_moteur/base-de-donnees/f_installer.mjs';
import { f_assemble } from '../../f_moteur/shared/f_assembly.mjs';

const JOUR = '2026-11-15';
const PROFIL = 'usr_equiv';

/** Les 14 indicateurs clés exigés par le contrat d'équivalence croisée (plus les colonnes d'étalement et d'abandon). */
const INDICATEURS_ENVELOPPE = [
  'ceilingCents',
  'sharesCents',
  'engagedCents',
  'paidCents',
  'availableCents',
  'remainingCents',
  'toPayCents',
  'uncommittedCents',
  'pendingOverrunCents',
  'approvedOverrunCents',
  'billedOverrunCents',
  'pendingRequestsCents',
  'paidBeforeAllocationCents',
  'unsharedChargesCents',
  'returnsCount',
  'state',
  'deficit',
  'released',
  'abandonNeedCents',
  'releasedByAbandonCents',
  'keepCents',
  'giveBackCents',
  'earmarkedCents',
  'periodProvisionCents',
];

async function lireProcForecast(client, proc, profil, jour) {
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    const { rows: [s] } = await client.query(`CALL "${proc}"($1::text, $2::date, 'total', NULL, NULL, NULL)`, [profil, jour]);
    const rows = (await client.query(`FETCH ALL FROM "${s.resultat}"`)).rows;
    await client.query(`CLOSE "${s.resultat}"`);
    await client.query('COMMIT');
    return rows;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  }
}

async function lirePistonF(client, schema, piston, profil, jour, shared = false) {
  const withShared = piston !== 'F_EXT_5_abandonment';
  const sql = withShared
    ? `SELECT * FROM "${schema}"."${piston}"($1::text, $2::date, $3::boolean)`
    : `SELECT * FROM "${schema}"."${piston}"($1::text, $2::date)`;
  const params = withShared ? [profil, jour, shared] : [profil, jour];
  return (await client.query(sql, params)).rows;
}

const normaliser = (v) => {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'bigint') return v.toString();
  if (typeof v === 'number' && !Number.isFinite(v)) return null;
  return v;
};

const ratioDe = (row) => {
  const ceil = row.ceilingCents === null ? null : Number(row.ceilingCents);
  const paid = row.paidCents === null ? 0 : Number(row.paidCents);
  return ceil && ceil > 0 ? Math.round((paid / ceil) * 10000) / 100 : null;
};

test('Lot 1A · équivalence croisée centime par centime : PROC_FN_* (Forecast) === F_EXT_* (moteur F_ autonome)', async (t) => {
  const baseForecast = await ouvrirBaseEssai({ frais: true });
  const schemaF = `Financement_equiv_${randomBytes(5).toString('hex')}`;
  const poolF = new pg.Pool({ connectionString: adresseDesEssais(), options: '-c search_path=' });

  t.after(async () => {
    const c = await poolF.connect().catch(() => null);
    if (c) {
      try { await c.query(`DROP SCHEMA IF EXISTS "${schemaF}" CASCADE`); } finally { c.release(); }
    }
    await poolF.end();
    await baseForecast.supprimer();
  });

  // 1. Installer le moteur F_ en totale autonomie (boîtes d'entrée feed, zéro table M_*).
  const assemblyF = f_assemble({
    locale: 'fr',
    providers: [{
      id: 'equiv',
      F_EXT_T_vocabulary: { source: { cagnotte: { label: { en: 'Pool', fr: 'Cagnotte' }, groups: ['single'] } } },
    }],
  });
  const cInit = await poolF.connect();
  try {
    await f_install(cInit, { assembly: assemblyF, schema: schemaF });
  } finally {
    cInit.release();
  }
  const engineF = f_createEngine({ assembly: assemblyF, pool: poolF, schema: schemaF, today: () => JOUR });

  // 2. Peupler le même jeu de données complet dans la base Forecast (public).
  const cForecast = new pg.Client({ connectionString: baseForecast.url });
  await cForecast.connect();
  const cF = await poolF.connect();
  try {
    await cForecast.query(`
    INSERT INTO "M_partitions" (user_id, revision, updated_at)
    VALUES ('', 1, '2026-11-01T00:00:00Z'), ('${PROFIL}', 10, '2026-11-15T00:00:00Z');
    INSERT INTO "M_store" (key, value) VALUES ('schemaVersion', '"socle-store/0.6"'), ('migrations', '[]');
    INSERT INTO "SY_users" (id, user_id, revision, label, "userType")
    VALUES ('${PROFIL}', '${PROFIL}', 1, 'Équivalence', 'individuel');

    INSERT INTO "M_envelopes" (
      id, user_id, revision, "createdAt", "updatedAt",
      "targetType", "funderType", "funderId", "fundingSource", "amountCents", "allocationDate", status,
      "abandonedAt", "provisionPeriods", "provisionPerPeriodCents", "provisionStartKey", "provisionedCents"
    ) VALUES
      -- Enveloppe 1 : cycle simple + parts + dépassements (pending/approved/billed) + demande + retour + récurrence + avant attribution
      ('env_simple',  '${PROFIL}', 5, '2026-10-01T00:00:00Z', '2026-11-15T00:00:00Z',
       'coreProject', 'budget', 'bud_life', 'cycle', 200000, '2026-10-01', 'active', NULL, NULL, NULL, NULL, NULL),
      -- Enveloppe 2 : multi-sources (cycle + patrimoine), mode covered, facturation 'none', plusieurs dépassements en attente
      ('env_multi',   '${PROFIL}', 4, '2026-10-05T00:00:00Z', '2026-11-15T00:00:00Z',
       'coreProject', 'budget', 'bud_life', 'multi', 500000, '2026-10-05', 'active', NULL, NULL, NULL, NULL, NULL),
      -- Enveloppe 3 : étalée multi-cycles (6 cycles × 200 €, 400 € déjà provisionnés)
      ('env_etalee',  '${PROFIL}', 3, '2026-10-01T00:00:00Z', '2026-11-15T00:00:00Z',
       'coreProject', 'budget', 'bud_life', 'cycle', 120000, '2026-10-01', 'active', NULL, 6, 20000, '2026-10', 40000),
      -- Enveloppe 4 : libérée avec releaseOnInactive = true (plafond ramené au payé)
      ('env_arretee', '${PROFIL}', 2, '2026-10-01T00:00:00Z', '2026-11-10T00:00:00Z',
       'coreProject', 'budget', 'bud_life', 'patrimoine', 300000, '2026-10-01', 'released', NULL, NULL, NULL, NULL, NULL),
      -- Enveloppe 5 : non encore dotée
      ('env_vide',    '${PROFIL}', 1, '2026-10-10T00:00:00Z', '2026-10-10T00:00:00Z',
       'coreProject', 'budget', 'bud_life', 'cycle', NULL, NULL, 'active', NULL, NULL, NULL, NULL, NULL);

    INSERT INTO "FN_envelope_rules" (
      parent_id, "taskFundingRequired", "taskCostMode", "hourlyRateCents", essential,
      "allowMultiplePendingOverruns", "overrunBillingMode", "overrunFundingSource",
      "allowZeroAllocation", "subItemReservationMode", "releaseOnInactive"
    ) VALUES
      ('env_simple',  true,  'time-left',  4000, true,  false, 'cycle', 'cycle',      false, 'declared', false),
      ('env_multi',   true,  'time-spent', 5000, false, true,  'none',  'patrimoine', false, 'covered',  false),
      ('env_etalee',  false, 'time-left',  NULL, false, false, 'cycle', 'cycle',      false, 'declared', false),
      ('env_arretee', false, 'time-left',  NULL, false, false, 'cycle', 'patrimoine', false, 'covered',  true),
      ('env_vide',    false, 'time-left',  NULL, false, false, 'cycle', 'cycle',      false, 'declared', false);

    INSERT INTO "M_envelope_sources" (parent_id, source, "amountCents") VALUES
      ('env_multi', 'cycle', 200000),
      ('env_multi', 'patrimoine', 300000);

    INSERT INTO "MP_core_projects" (id, user_id, revision, "createdAt", "updatedAt", title, "envelopeId", "envelopeAmountCents")
    VALUES
      ('prj_life',    '${PROFIL}', 1, '2026-09-01T00:00:00Z', '2026-09-01T00:00:00Z', 'Vie',     NULL,          NULL),
      ('prj_simple',  '${PROFIL}', 1, '2026-10-01T00:00:00Z', '2026-10-01T00:00:00Z', 'Cuisine', 'env_simple',  200000),
      ('prj_multi',   '${PROFIL}', 1, '2026-10-05T00:00:00Z', '2026-10-05T00:00:00Z', 'Japon',   'env_multi',   500000),
      ('prj_etalee',  '${PROFIL}', 1, '2026-10-01T00:00:00Z', '2026-10-01T00:00:00Z', 'Toiture', 'env_etalee',  120000),
      ('prj_arretee', '${PROFIL}', 1, '2026-10-01T00:00:00Z', '2026-10-01T00:00:00Z', 'Piscine', 'env_arretee', 300000),
      ('prj_vide',    '${PROFIL}', 1, '2026-10-10T00:00:00Z', '2026-10-10T00:00:00Z', 'Idee',    'env_vide',    NULL);

    INSERT INTO "MB_budgets" (id, user_id, revision, "createdAt", "updatedAt", role, name, "coreProjectId", "parentBudgetId")
    VALUES
      ('bud_life',    '${PROFIL}', 1, '2026-09-01T00:00:00Z', '2026-09-01T00:00:00Z', 'life',     'Vie',     'prj_life',    NULL),
      ('bud_simple',  '${PROFIL}', 1, '2026-10-01T00:00:00Z', '2026-10-01T00:00:00Z', 'standard', 'Cuisine', 'prj_simple',  'bud_life'),
      ('bud_multi',   '${PROFIL}', 1, '2026-10-05T00:00:00Z', '2026-10-05T00:00:00Z', 'standard', 'Japon',   'prj_multi',   'bud_life'),
      ('bud_etalee',  '${PROFIL}', 1, '2026-10-01T00:00:00Z', '2026-10-01T00:00:00Z', 'standard', 'Toiture', 'prj_etalee',  'bud_life'),
      ('bud_arretee', '${PROFIL}', 1, '2026-10-01T00:00:00Z', '2026-10-01T00:00:00Z', 'standard', 'Piscine', 'prj_arretee', 'bud_life'),
      ('bud_vide',    '${PROFIL}', 1, '2026-10-10T00:00:00Z', '2026-10-10T00:00:00Z', 'standard', 'Idee',    'prj_vide',    'bud_life');

    INSERT INTO "MP_tasks" (id, user_id, revision, "projectId", title, status, "plannedHours", "spentHours", "allocatedShareCents", "effectiveSpentCents", "budgetGaugeCents")
    VALUES
      ('tsk_s1', '${PROFIL}', 3, 'prj_simple',  'Meubles',  'doing', 10, 12, 120000, 130000, -10000),
      ('tsk_s2', '${PROFIL}', 3, 'prj_simple',  'Pose',     'done',   8,  5,  80000,  55000,  25000),
      ('tsk_m1', '${PROFIL}', 2, 'prj_multi',   'Vols',     'doing',  6,  2, 180000, 210000, -30000),
      ('tsk_m2', '${PROFIL}', 2, 'prj_multi',   'Hotel',    'done',   4,  4, 150000, 100000,  50000),
      ('tsk_e1', '${PROFIL}', 1, 'prj_etalee',  'Tuiles',   'doing',  5,  1,  50000,  20000,  30000),
      ('tsk_a1', '${PROFIL}', 1, 'prj_arretee', 'Devis',    'doing',  2,  1, 100000,  40000,  60000);

    INSERT INTO "MQ_operations" (
      id, user_id, revision, "budgetId", "taskId", direction, label, "amountCents", "realizedAmountCents",
      date, "realizedDate", "accountingDate", status, "fundingSource"
    ) VALUES
      ('op_before',  '${PROFIL}', 1, 'bud_simple',  'tsk_s1', 'charge', 'Avant attribution',  5000,   5000, '2026-09-20', '2026-09-20', '2026-09-20', 'realized', 'cycle'),
      ('op_s1',      '${PROFIL}', 1, 'bud_simple',  'tsk_s1', 'charge', 'Acompte meubles',  140000, 140000, '2026-10-15', '2026-10-15', '2026-10-15', 'realized', 'cycle'),
      ('op_s1_remb', '${PROFIL}', 1, 'bud_simple',  'tsk_s1', 'income', 'Avoir meubles',     10000,  10000, '2026-10-18', '2026-10-18', '2026-10-18', 'realized', 'cycle'),
      ('op_s2',      '${PROFIL}', 1, 'bud_simple',  'tsk_s2', 'charge', 'Poseur',            55000,  55000, '2026-10-20', '2026-10-20', '2026-10-20', 'realized', 'cycle'),
      ('op_s_plan',  '${PROFIL}', 1, 'bud_simple',  'tsk_s1', 'charge', 'Poignees',          15000,   NULL, '2026-11-25', NULL,         NULL,         'planned',  'cycle'),
      ('op_s_free',  '${PROFIL}', 1, 'bud_simple',  NULL,     'charge', 'Divers',             8000,   8000, '2026-10-22', '2026-10-22', '2026-10-22', 'realized', 'cycle'),
      ('op_m1',      '${PROFIL}', 1, 'bud_multi',   'tsk_m1', 'charge', 'Billets avion',    210000, 210000, '2026-10-12', '2026-10-12', '2026-10-12', 'realized', 'patrimoine'),
      ('op_m1_plan', '${PROFIL}', 1, 'bud_multi',   'tsk_m1', 'charge', 'Bagages',           25000,   NULL, '2026-12-01', NULL,         NULL,         'planned',  'cycle'),
      ('op_m2',      '${PROFIL}', 1, 'bud_multi',   'tsk_m2', 'charge', 'Acompte hotel',    100000, 100000, '2026-10-14', '2026-10-14', '2026-10-14', 'realized', 'cycle'),
      ('op_m_free',  '${PROFIL}', 1, 'bud_multi',   NULL,     'charge', 'Visas hors tache',  12000,  12000, '2026-10-25', '2026-10-25', '2026-10-25', 'realized', 'cycle'),
      ('op_e1',      '${PROFIL}', 1, 'bud_etalee',  'tsk_e1', 'charge', 'Acompte tuiles',    20000,  20000, '2026-10-10', '2026-10-10', '2026-10-10', 'realized', 'cycle'),
      ('op_a1',      '${PROFIL}', 1, 'bud_arretee', 'tsk_a1', 'charge', 'Etude sol',         40000,  40000, '2026-10-12', '2026-10-12', '2026-10-12', 'realized', 'patrimoine'),
      ('op_a1_plan', '${PROFIL}', 1, 'bud_arretee', 'tsk_a1', 'charge', 'Terrassement',      90000,   NULL, '2026-12-10', NULL,         NULL,         'planned',  'patrimoine');

    INSERT INTO "MB_recurrences" (id, user_id, revision, "budgetId", "taskId", direction, label, "amountCents", cadence, "firstDate", "endDate")
    VALUES ('rec_s1', '${PROFIL}', 1, 'bud_simple', 'tsk_s1', 'charge', 'Location benne', 5000, 'monthly', '2026-11-01', NULL);

    INSERT INTO "M_envelope_returns" (id, user_id, revision, "envelopeId", "sourceType", "sourceId", label, "amountCents", cadence)
    VALUES ('fnx_s1', '${PROFIL}', 1, 'env_simple', 'task', 'tsk_s1', 'Revente four', 15000, 'once');

    BEGIN;
    INSERT INTO "M_envelope_overruns" (
      id, user_id, revision, "createdAt", "envelopeId", "requestId", "requesterType", "requesterId",
      "amountCents", status, reason, "requestedAt", "decidedAt", "billingDate", "billedAt", "allowConcurrent"
    ) VALUES
      ('fno_billed', '${PROFIL}', 2, '2026-10-05T00:00:00Z', 'env_simple', NULL,       'task', 'tsk_s1', 20000, 'billed',   'reglement',   '2026-10-05', '2026-10-05', '2026-11-01', '2026-11-01', false),
      ('fno_app1',   '${PROFIL}', 2, '2026-10-16T00:00:00Z', 'env_simple', NULL,       'task', 'tsk_s1', 15000, 'approved', 'reglement',   '2026-10-16', '2026-10-16', '2026-11-10', NULL,         false),
      ('fno_app2',   '${PROFIL}', 2, '2026-10-25T00:00:00Z', 'env_simple', NULL,       'task', 'tsk_s1', 30000, 'approved', 'ventilation', '2026-10-25', '2026-10-25', '2026-12-01', NULL,         false),
      ('fno_pend',   '${PROFIL}', 2, '2026-11-05T00:00:00Z', 'env_simple', 'fnr_wait', 'task', 'tsk_s1', 12000, 'pending',  'ventilation', '2026-11-05', NULL,         NULL,         NULL,         false),
      ('fno_m_app',  '${PROFIL}', 2, '2026-10-20T00:00:00Z', 'env_multi',  NULL,       'task', 'tsk_m1', 40000, 'approved', 'enveloppe',   '2026-10-20', '2026-10-20', NULL,         NULL,         false),
      ('fno_m_p1',   '${PROFIL}', 1, '2026-11-01T00:00:00Z', 'env_multi',  NULL,       'task', 'tsk_m1', 10000, 'pending',  'enveloppe',   '2026-11-01', NULL,         NULL,         NULL,         true),
      ('fno_m_p2',   '${PROFIL}', 1, '2026-11-02T00:00:00Z', 'env_multi',  NULL,       'task', 'tsk_m1',  8000, 'pending',  'enveloppe',   '2026-11-02', NULL,         NULL,         NULL,         true);

    INSERT INTO "M_envelope_requests" (
      id, user_id, revision, "envelopeId", "overrunId", "requesterType", "requesterId", "amountCents", status, "requestedAt", "decidedAt"
    ) VALUES
      ('fnr_wait', '${PROFIL}', 2, 'env_simple', 'fno_pend', 'task', 'tsk_s1', 150000, 'awaiting-life', '2026-11-05', NULL),
      ('fnr_done', '${PROFIL}', 2, 'env_simple', NULL,       'task', 'tsk_s2',  80000, 'approved',      '2026-10-02', '2026-10-02');
    COMMIT;
  `);

  // 3. Charger exactement les mêmes objets et flux dans le schéma autonome F_ (zéro partage de table).
  await cF.query(`
    BEGIN;
    INSERT INTO "${schemaF}"."F_envelopes" (
      id, user_id, revision, "createdAt", "updatedAt",
      "targetType", "funderType", "funderId", "fundingSource", "amountCents", "allocationDate", status,
      "abandonedAt", "provisionPeriods", "provisionPerPeriodCents", "provisionStartKey", "provisionedCents"
    ) VALUES
      ('env_simple',  '${PROFIL}', 5, '2026-10-01T00:00:00Z', '2026-11-15T00:00:00Z',
       'coreProject', 'budget', 'bud_life', 'cycle', 200000, '2026-10-01', 'active', NULL, NULL, NULL, NULL, NULL),
      ('env_multi',   '${PROFIL}', 4, '2026-10-05T00:00:00Z', '2026-11-15T00:00:00Z',
       'coreProject', 'budget', 'bud_life', 'multi', 500000, '2026-10-05', 'active', NULL, NULL, NULL, NULL, NULL),
      ('env_etalee',  '${PROFIL}', 3, '2026-10-01T00:00:00Z', '2026-11-15T00:00:00Z',
       'coreProject', 'budget', 'bud_life', 'cycle', 120000, '2026-10-01', 'active', NULL, 6, 20000, '2026-10', 40000),
      ('env_arretee', '${PROFIL}', 2, '2026-10-01T00:00:00Z', '2026-11-10T00:00:00Z',
       'coreProject', 'budget', 'bud_life', 'patrimoine', 300000, '2026-10-01', 'released', NULL, NULL, NULL, NULL, NULL),
      ('env_vide',    '${PROFIL}', 1, '2026-10-10T00:00:00Z', '2026-10-10T00:00:00Z',
       'coreProject', 'budget', 'bud_life', 'cycle', NULL, NULL, 'active', NULL, NULL, NULL, NULL, NULL);

    INSERT INTO "${schemaF}"."F_envelope_rules" (
      parent_id, "taskFundingRequired", "taskCostMode", "hourlyRateCents", essential,
      "allowMultiplePendingOverruns", "overrunBillingMode", "overrunFundingSource",
      "allowZeroAllocation", "subItemReservationMode", "releaseOnInactive"
    ) VALUES
      ('env_simple',  true,  'time-left',  4000, true,  false, 'cycle', 'cycle',      false, 'declared', false),
      ('env_multi',   true,  'time-spent', 5000, false, true,  'none',  'patrimoine', false, 'covered',  false),
      ('env_etalee',  false, 'time-left',  NULL, false, false, 'cycle', 'cycle',      false, 'declared', false),
      ('env_arretee', false, 'time-left',  NULL, false, false, 'cycle', 'patrimoine', false, 'covered',  true),
      ('env_vide',    false, 'time-left',  NULL, false, false, 'cycle', 'cycle',      false, 'declared', false);

    INSERT INTO "${schemaF}"."F_envelope_sources" (parent_id, source, "amountCents") VALUES
      ('env_multi', 'cycle', 200000),
      ('env_multi', 'patrimoine', 300000);

    INSERT INTO "${schemaF}"."F_envelope_returns" (id, user_id, revision, "envelopeId", "sourceType", "sourceId", label, "amountCents", cadence)
    VALUES ('fnx_s1', '${PROFIL}', 1, 'env_simple', 'task', 'tsk_s1', 'Revente four', 15000, 'once');

    INSERT INTO "${schemaF}"."F_envelope_overruns" (
      id, user_id, revision, "createdAt", "envelopeId", "requestId", "requesterType", "requesterId",
      "amountCents", status, reason, "requestedAt", "decidedAt", "billingDate", "billedAt", "allowConcurrent"
    ) VALUES
      ('fno_billed', '${PROFIL}', 2, '2026-10-05T00:00:00Z', 'env_simple', NULL,       'task', 'tsk_s1', 20000, 'billed',   'reglement',   '2026-10-05', '2026-10-05', '2026-11-01', '2026-11-01', false),
      ('fno_app1',   '${PROFIL}', 2, '2026-10-16T00:00:00Z', 'env_simple', NULL,       'task', 'tsk_s1', 15000, 'approved', 'reglement',   '2026-10-16', '2026-10-16', '2026-11-10', NULL,         false),
      ('fno_app2',   '${PROFIL}', 2, '2026-10-25T00:00:00Z', 'env_simple', NULL,       'task', 'tsk_s1', 30000, 'approved', 'ventilation', '2026-10-25', '2026-10-25', '2026-12-01', NULL,         false),
      ('fno_pend',   '${PROFIL}', 2, '2026-11-05T00:00:00Z', 'env_simple', 'fnr_wait', 'task', 'tsk_s1', 12000, 'pending',  'ventilation', '2026-11-05', NULL,         NULL,         NULL,         false),
      ('fno_m_app',  '${PROFIL}', 2, '2026-10-20T00:00:00Z', 'env_multi',  NULL,       'task', 'tsk_m1', 40000, 'approved', 'enveloppe',   '2026-10-20', '2026-10-20', NULL,         NULL,         false),
      ('fno_m_p1',   '${PROFIL}', 1, '2026-11-01T00:00:00Z', 'env_multi',  NULL,       'task', 'tsk_m1', 10000, 'pending',  'enveloppe',   '2026-11-01', NULL,         NULL,         NULL,         true),
      ('fno_m_p2',   '${PROFIL}', 1, '2026-11-02T00:00:00Z', 'env_multi',  NULL,       'task', 'tsk_m1',  8000, 'pending',  'enveloppe',   '2026-11-02', NULL,         NULL,         NULL,         true);

    INSERT INTO "${schemaF}"."F_envelope_requests" (
      id, user_id, revision, "envelopeId", "overrunId", "requesterType", "requesterId", "amountCents", status, "requestedAt", "decidedAt"
    ) VALUES
      ('fnr_wait', '${PROFIL}', 2, 'env_simple', 'fno_pend', 'task', 'tsk_s1', 150000, 'awaiting-life', '2026-11-05', NULL),
      ('fnr_done', '${PROFIL}', 2, 'env_simple', NULL,       'task', 'tsk_s2',  80000, 'approved',      '2026-10-02', '2026-10-02');
    COMMIT;
  `);

  const feedCtx = { userId: PROFIL };
  await engineF.storage.feed(feedCtx, {
    into: 'links',
    rows: [
      { envelope_id: 'env_simple', container_id: 'bud_simple' },
      { envelope_id: 'env_multi', container_id: 'bud_multi' },
      { envelope_id: 'env_etalee', container_id: 'bud_etalee' },
      { envelope_id: 'env_arretee', container_id: 'bud_arretee' },
      { envelope_id: 'env_vide', container_id: 'bud_vide' },
    ],
  });
  await engineF.storage.feed(feedCtx, {
    into: 'items',
    rows: [
      { envelope_id: 'env_simple', item_type: 'task', item_id: 'tsk_s1', share_cents: 120000, planned_units: 10, spent_units: 12, done: false, stored_gauge_cents: -10000, stored_spent_cents: 130000 },
      { envelope_id: 'env_simple', item_type: 'task', item_id: 'tsk_s2', share_cents: 80000, planned_units: 8, spent_units: 5, done: true, stored_gauge_cents: 25000, stored_spent_cents: 55000 },
      { envelope_id: 'env_multi', item_type: 'task', item_id: 'tsk_m1', share_cents: 180000, planned_units: 6, spent_units: 2, done: false, stored_gauge_cents: -30000, stored_spent_cents: 210000 },
      { envelope_id: 'env_multi', item_type: 'task', item_id: 'tsk_m2', share_cents: 150000, planned_units: 4, spent_units: 4, done: true, stored_gauge_cents: 50000, stored_spent_cents: 100000 },
      { envelope_id: 'env_etalee', item_type: 'task', item_id: 'tsk_e1', share_cents: 50000, planned_units: 5, spent_units: 1, done: false, stored_gauge_cents: 30000, stored_spent_cents: 20000 },
      { envelope_id: 'env_arretee', item_type: 'task', item_id: 'tsk_a1', share_cents: 100000, planned_units: 2, spent_units: 1, done: false, stored_gauge_cents: 60000, stored_spent_cents: 40000 },
    ],
  });
  await engineF.storage.feed(feedCtx, {
    into: 'movements',
    rows: [
      { id: 'op_before', container_id: 'bud_simple', item_type: 'task', item_id: 'tsk_s1', direction: 'charge', amount_cents: 5000, planned_amount_cents: 5000, imputation_date: '2026-09-20', effective_date: '2026-09-20', settled: true, funding_source: 'cycle' },
      { id: 'op_s1', container_id: 'bud_simple', item_type: 'task', item_id: 'tsk_s1', direction: 'charge', amount_cents: 140000, planned_amount_cents: 140000, imputation_date: '2026-10-15', effective_date: '2026-10-15', settled: true, funding_source: 'cycle' },
      { id: 'op_s1_remb', container_id: 'bud_simple', item_type: 'task', item_id: 'tsk_s1', direction: 'income', amount_cents: 10000, planned_amount_cents: 10000, imputation_date: '2026-10-18', effective_date: '2026-10-18', settled: true, funding_source: 'cycle' },
      { id: 'op_s2', container_id: 'bud_simple', item_type: 'task', item_id: 'tsk_s2', direction: 'charge', amount_cents: 55000, planned_amount_cents: 55000, imputation_date: '2026-10-20', effective_date: '2026-10-20', settled: true, funding_source: 'cycle' },
      { id: 'op_s_plan', container_id: 'bud_simple', item_type: 'task', item_id: 'tsk_s1', direction: 'charge', amount_cents: 15000, planned_amount_cents: 15000, imputation_date: '2026-11-25', effective_date: '2026-11-25', settled: false, funding_source: 'cycle' },
      { id: 'op_s_free', container_id: 'bud_simple', item_type: null, item_id: null, direction: 'charge', amount_cents: 8000, planned_amount_cents: 8000, imputation_date: '2026-10-22', effective_date: '2026-10-22', settled: true, funding_source: 'cycle' },
      { id: 'op_m1', container_id: 'bud_multi', item_type: 'task', item_id: 'tsk_m1', direction: 'charge', amount_cents: 210000, planned_amount_cents: 210000, imputation_date: '2026-10-12', effective_date: '2026-10-12', settled: true, funding_source: 'patrimoine' },
      { id: 'op_m1_plan', container_id: 'bud_multi', item_type: 'task', item_id: 'tsk_m1', direction: 'charge', amount_cents: 25000, planned_amount_cents: 25000, imputation_date: '2026-12-01', effective_date: '2026-12-01', settled: false, funding_source: 'cycle' },
      { id: 'op_m2', container_id: 'bud_multi', item_type: 'task', item_id: 'tsk_m2', direction: 'charge', amount_cents: 100000, planned_amount_cents: 100000, imputation_date: '2026-10-14', effective_date: '2026-10-14', settled: true, funding_source: 'cycle' },
      { id: 'op_m_free', container_id: 'bud_multi', item_type: null, item_id: null, direction: 'charge', amount_cents: 12000, planned_amount_cents: 12000, imputation_date: '2026-10-25', effective_date: '2026-10-25', settled: true, funding_source: 'cycle' },
      { id: 'op_e1', container_id: 'bud_etalee', item_type: 'task', item_id: 'tsk_e1', direction: 'charge', amount_cents: 20000, planned_amount_cents: 20000, imputation_date: '2026-10-10', effective_date: '2026-10-10', settled: true, funding_source: 'cycle' },
      { id: 'op_a1', container_id: 'bud_arretee', item_type: 'task', item_id: 'tsk_a1', direction: 'charge', amount_cents: 40000, planned_amount_cents: 40000, imputation_date: '2026-10-12', effective_date: '2026-10-12', settled: true, funding_source: 'patrimoine' },
      { id: 'op_a1_plan', container_id: 'bud_arretee', item_type: 'task', item_id: 'tsk_a1', direction: 'charge', amount_cents: 90000, planned_amount_cents: 90000, imputation_date: '2026-12-10', effective_date: '2026-12-10', settled: false, funding_source: 'patrimoine' },
    ],
  });
  await engineF.storage.feed(feedCtx, {
    into: 'series',
    rows: [
      { id: 'rec_s1', container_id: 'bud_simple', item_type: 'task', item_id: 'tsk_s1', direction: 'charge', amount_cents: 5000, cadence: 'monthly', start_date: '2026-11-01', end_date: null, funding_source: 'cycle' },
    ],
  });

  // 4. Comparaison exhaustive des 5 lectures (toutes colonnes, centime par centime).
  const paires = [
    ['PROC_FN_enveloppes', 'F_EXT_4_envelopes'],
    ['PROC_FN_ventilations', 'F_EXT_5_items'],
    ['PROC_FN_sources', 'F_EXT_4_sources'],
    ['PROC_FN_abandon', 'F_EXT_5_abandonment'],
    ['PROC_FN_reglements', 'F_EXT_5_settlements'],
  ];

  for (const [procForecast, pistonF] of paires) {
    const rowsForecast = await lireProcForecast(cForecast, procForecast, PROFIL, JOUR);
    const rowsF = await lirePistonF(cF, schemaF, pistonF, PROFIL, JOUR);

    assert.equal(rowsForecast.length, rowsF.length, `${procForecast} vs ${pistonF} : même nombre de lignes (${rowsForecast.length} vs ${rowsF.length})`);
    assert.ok(rowsForecast.length > 0, `${procForecast} doit retourner au moins une ligne`);

    const parIdF = new Map(rowsF.map((r) => [r.id, r]));
    for (const rowForecast of rowsForecast) {
      const rowF = parIdF.get(rowForecast.id);
      assert.ok(rowF, `${procForecast} : ligne « ${rowForecast.id} » absente de ${pistonF}`);
      assert.deepEqual(Object.keys(rowForecast).sort(), Object.keys(rowF).sort(), `${procForecast} vs ${pistonF} : mêmes colonnes`);
      for (const col of Object.keys(rowForecast)) {
        assert.deepEqual(
          normaliser(rowForecast[col]),
          normaliser(rowF[col]),
          `${procForecast} vs ${pistonF} [${rowForecast.id}].${col}`,
        );
      }
      if (procForecast === 'PROC_FN_enveloppes') {
        for (const ind of INDICATEURS_ENVELOPPE) {
          assert.deepEqual(normaliser(rowForecast[ind]), normaliser(rowF[ind]), `Indicateur ${ind} sur ${rowForecast.id}`);
        }
        assert.equal(ratioDe(rowForecast), ratioDe(rowF), `Ratio payé/plafond identique sur ${rowForecast.id}`);
      }
    }
  }

  // 5. Vérifier en plus les `statusLabel` et `reservedCents` exposés par l'API de lecture de F_ sur les enveloppes.
  const listed = await engineF.envelopes.listEnvelopes(feedCtx);
  assert.equal(listed.length, 5);
  const byId = new Map(listed.map((x) => [x.envelope.id, x]));
  assert.equal(byId.get('env_simple').figures.statusLabel, 'Active');
  assert.equal(byId.get('env_arretee').figures.statusLabel, 'Libérée');
  // Mode « covered » : tsk_m1 réserve 235 000 (210k payé + 25k prévu > 180k part) et tsk_m2 (terminée) 100 000 (payé) → 335 000.
  assert.equal(byId.get('env_multi').figures.sharesCents, 335000);
  const itemM1 = await engineF.objects.read(feedCtx, (view) => engineF.allocation.itemOf(view, 'env_multi', 'tsk_m1'));
  const itemM2 = await engineF.objects.read(feedCtx, (view) => engineF.allocation.itemOf(view, 'env_multi', 'tsk_m2'));
  assert.equal(Number(itemM1.reservedCents), 235000);
  assert.equal(Number(itemM2.reservedCents), 100000);
  assert.equal(byId.get('env_etalee').figures.spread.earmarkedCents, 40000);
  assert.equal(byId.get('env_etalee').figures.spread.periodProvisionCents, 20000);
  } finally {
    cF.release();
    await cForecast.end();
  }
});
