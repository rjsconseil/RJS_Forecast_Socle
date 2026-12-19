// Jalons F2 & F5 — Moteur SQL générique de la zone Financement (`FN_`), lot `PROC_FN_lot`, consommateurs SQL
// migrés (`VIEW_MB_parts`, `VIEW_MP_depassements`, `VIEW_MP_demandes`, `VIEW_MP_imputations`, `PROC_MP_lot`),
// mémoïsation `financement_fn` et reprise automatique des réglages `projets.*` → `financement.*`.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../base-de-donnees/installation/base-essai.mjs';
import { installer } from '../../base-de-donnees/installation/installer.mjs';
import { rechargerDepuis } from '../../base-de-donnees/installation/recharger.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { createSocle } from '../src/socle/index.mjs';

async function avecClient(url, fn) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try { return await fn(client); } finally { await client.end(); }
}

async function appelProc(client, proc, profil, jour, mode) {
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
  try {
    const { rows: [s] } = await client.query(`CALL "${proc}"($1::text, $2::date, $3::text, NULL, NULL, NULL)`, [profil, jour, mode]);
    const rows = (await client.query(`FETCH ALL FROM "${s.resultat}"`)).rows;
    await client.query(`CLOSE "${s.resultat}"`);
    await client.query('COMMIT');
    return { issue: s.issue, empreinte: s.empreinte, rows };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  }
}

test('FN_ F2/F5 · moteur SQL PROC_FN_* (enveloppes, ventilations, abandon, règlements), vues et lots PROC_FN_lot / PROC_MP_lot', async (t) => {
  const cible = await ouvrirBaseEssai({ installer: false });
  t.after(() => cible.supprimer());

  await installer(cible.url);

  await avecClient(cible.url, async (c) => {
    await c.query(`
      INSERT INTO "PARAM_partitions" (user_id, revision, updated_at) VALUES ('', 1, '2026-11-01T00:00:00Z'), ('usr_1', 10, '2026-11-20T00:00:00Z');
      INSERT INTO "PARAM_store" (key, value) VALUES ('schemaVersion', '"socle-store/0.6"'), ('migrations', '[]');
      INSERT INTO "SY_users" (id, user_id, revision, data_id, kind, "userId", data_revision, label, "userType")
      VALUES ('usr_1', 'usr_1', 1, 'usr_1', 'user', 'usr_1', 1, 'Camille', 'individuel');

      INSERT INTO "FN_envelopes" (id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt",
        "targetType", "funderType", "funderId", "fundingSource", "amountCents", "allocationDate",
        "taskFundingRequired", "taskCostMode", "hourlyRateCents", essential, status)
      VALUES
        ('env_cyc',  'usr_1', 5, 'env_cyc',  'envelope', 'usr_1', 5, '2026-10-01T00:00:00Z', '2026-11-15T00:00:00Z',
         'coreProject', 'budget', 'bud_life', 'cycle',      200000, '2026-10-01', true,  'time-left',  4000, true,  'active'),
        ('env_pat',  'usr_1', 3, 'env_pat',  'envelope', 'usr_1', 3, '2026-10-05T00:00:00Z', '2026-11-10T00:00:00Z',
         'coreProject', 'budget', 'bud_life', 'patrimoine', 500000, '2026-10-05', true,  'time-spent', 5000, false, 'active'),
        ('env_null', 'usr_1', 1, 'env_null', 'envelope', 'usr_1', 1, '2026-10-10T00:00:00Z', '2026-10-10T00:00:00Z',
         'coreProject', 'budget', 'bud_life', 'cycle',      NULL,   NULL,         false, 'time-left',  NULL, false, 'active');

      INSERT INTO "MP_core_projects" (id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", title, "envelopeId", "envelopeAmountCents")
      VALUES
        ('prj_life', 'usr_1', 1, 'prj_life', 'coreProject', 'usr_1', 1, '2026-09-01T00:00:00Z', '2026-09-01T00:00:00Z', 'Projet de vie', NULL,       NULL),
        ('prj_cyc',  'usr_1', 5, 'prj_cyc',  'coreProject', 'usr_1', 5, '2026-10-01T00:00:00Z', '2026-11-15T00:00:00Z', 'Cuisine',       'env_cyc',  200000),
        ('prj_pat',  'usr_1', 3, 'prj_pat',  'coreProject', 'usr_1', 3, '2026-10-05T00:00:00Z', '2026-11-10T00:00:00Z', 'Voiture',       'env_pat',  500000),
        ('prj_null', 'usr_1', 1, 'prj_null', 'coreProject', 'usr_1', 1, '2026-10-10T00:00:00Z', '2026-10-10T00:00:00Z', 'Cabane',        'env_null', NULL);

      INSERT INTO "MB_budgets" (id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt",
        role, name, "coreProjectId", "parentBudgetId")
      VALUES
        ('bud_life', 'usr_1', 1, 'bud_life', 'budget', 'usr_1', 1, '2026-09-01T00:00:00Z', '2026-09-01T00:00:00Z', 'life',     'Projet de vie', 'prj_life', NULL),
        ('bud_cyc',  'usr_1', 5, 'bud_cyc',  'budget', 'usr_1', 5, '2026-10-01T00:00:00Z', '2026-11-15T00:00:00Z', 'standard', 'Cuisine',       'prj_cyc',  'bud_life'),
        ('bud_pat',  'usr_1', 3, 'bud_pat',  'budget', 'usr_1', 3, '2026-10-05T00:00:00Z', '2026-11-10T00:00:00Z', 'standard', 'Voiture',       'prj_pat',  'bud_life'),
        ('bud_null', 'usr_1', 1, 'bud_null', 'budget', 'usr_1', 1, '2026-10-10T00:00:00Z', '2026-10-10T00:00:00Z', 'standard', 'Cabane',        'prj_null', 'bud_life');

      INSERT INTO "MP_tasks" (id, user_id, revision, data_id, kind, "userId", data_revision, "projectId", title, status, "plannedHours", "spentHours", "allocatedShareCents", "effectiveSpentCents", "budgetGaugeCents")
      VALUES
        ('tsk_c1', 'usr_1', 3, 'tsk_c1', 'task', 'usr_1', 3, 'prj_cyc',  'Meubles', 'doing', 10,   12, 120000, 130000, -10000),
        ('tsk_c2', 'usr_1', 3, 'tsk_c2', 'task', 'usr_1', 3, 'prj_cyc',  'Pose',    'done',   8,    5,  80000,  55000,  25000),
        ('tsk_p1', 'usr_1', 2, 'tsk_p1', 'task', 'usr_1', 2, 'prj_pat',  'Achat',   'done',   4,    3, 300000, 280000,  20000),
        ('tsk_n1', 'usr_1', 1, 'tsk_n1', 'task', 'usr_1', 1, 'prj_null', 'Plans',   'todo', NULL,   0,   NULL,   NULL,   NULL);

      INSERT INTO "MQ_operations" (id, user_id, revision, data_id, kind, "userId", data_revision, "budgetId", "taskId", direction, label, "amountCents", "realizedAmountCents", date, "realizedDate", "accountingDate", status)
      VALUES
        ('op_before', 'usr_1', 2, 'op_before', 'operation', 'usr_1', 2, 'bud_cyc',  'tsk_c1', 'charge', 'Échantillons avant', 5000,   5000,   '2026-09-20', '2026-09-20', '2026-09-20', 'realized'),
        ('op_c1',     'usr_1', 3, 'op_c1',     'operation', 'usr_1', 3, 'bud_cyc',  'tsk_c1', 'charge', 'Acompte meubles',    140000, 140000, '2026-10-15', '2026-10-15', '2026-10-15', 'realized'),
        ('op_c1_remb','usr_1', 3, 'op_c1_remb','operation', 'usr_1', 3, 'bud_cyc',  'tsk_c1', 'income', 'Avoir meubles',      10000,  10000,  '2026-10-18', '2026-10-18', '2026-10-18', 'realized'),
        ('op_c2',     'usr_1', 3, 'op_c2',     'operation', 'usr_1', 3, 'bud_cyc',  'tsk_c2', 'charge', 'Poseur',             55000,  55000,  '2026-10-20', '2026-10-20', '2026-10-20', 'realized'),
        ('op_c_plan', 'usr_1', 3, 'op_c_plan', 'operation', 'usr_1', 3, 'bud_cyc',  'tsk_c1', 'charge', 'Poignées prévues',   15000,  NULL,   '2026-11-25', NULL,         NULL,         'planned'),
        ('op_c_free', 'usr_1', 3, 'op_c_free', 'operation', 'usr_1', 3, 'bud_cyc',  NULL,     'charge', 'Divers sans tâche',  8000,   8000,   '2026-10-22', '2026-10-22', '2026-10-22', 'realized'),
        ('op_p1',     'usr_1', 3, 'op_p1',     'operation', 'usr_1', 3, 'bud_pat',  'tsk_p1', 'charge', 'Règlement voiture',  280000, 280000, '2026-10-12', '2026-10-12', '2026-10-12', 'realized'),
        ('op_n1',     'usr_1', 2, 'op_n1',     'operation', 'usr_1', 2, 'bud_null', 'tsk_n1', 'charge', 'Plans cabane',       12000,  12000,  '2026-10-14', '2026-10-14', '2026-10-14', 'realized');

      INSERT INTO "MB_recurrences" (id, user_id, revision, data_id, kind, "userId", data_revision, "budgetId", "taskId", direction, label, "amountCents", cadence, "firstDate", "endDate")
      VALUES ('rec_1', 'usr_1', 3, 'rec_1', 'recurrence', 'usr_1', 3, 'bud_cyc', 'tsk_c1', 'charge', 'Location benne', 5000, 'monthly', '2026-11-01', NULL);

      INSERT INTO "FN_envelope_returns" (id, user_id, revision, data_id, kind, "userId", data_revision, "envelopeId", "sourceType", "sourceId", label, "amountCents", cadence)
      VALUES ('fnx_c1', 'usr_1', 1, 'fnx_c1', 'envelopeReturn', 'usr_1', 1, 'env_cyc', 'task', 'tsk_c1', 'Revente four', 15000, 'once');

      BEGIN;
      INSERT INTO "FN_envelope_overruns" (id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "envelopeId", "requestId", "requesterType", "requesterId", "amountCents", status, reason, "requestedAt", "decidedAt", "billingDate", "billedAt")
      VALUES
        ('fno_billed', 'usr_1', 3, 'fno_billed', 'envelopeOverrun', 'usr_1', 3, '2026-10-05T00:00:00Z', 'env_cyc', NULL,       'task', 'tsk_c1', 20000, 'billed',   'reglement',   '2026-10-05', '2026-10-05', '2026-11-01', '2026-11-01'),
        ('fno_app1',   'usr_1', 4, 'fno_app1',   'envelopeOverrun', 'usr_1', 4, '2026-10-16T00:00:00Z', 'env_cyc', NULL,       'task', 'tsk_c1', 15000, 'approved', 'reglement',   '2026-10-16', '2026-10-16', '2026-12-01', NULL),
        ('fno_app2',   'usr_1', 4, 'fno_app2',   'envelopeOverrun', 'usr_1', 4, '2026-10-25T00:00:00Z', 'env_cyc', NULL,       'task', 'tsk_c1', 30000, 'approved', 'ventilation', '2026-10-25', '2026-10-25', '2026-12-01', NULL),
        ('fno_pend',   'usr_1', 5, 'fno_pend',   'envelopeOverrun', 'usr_1', 5, '2026-11-05T00:00:00Z', 'env_cyc', 'fnr_wait', 'task', 'tsk_c1', 12000, 'pending',  'ventilation', '2026-11-05', NULL,         NULL,         NULL);

      INSERT INTO "FN_envelope_requests" (id, user_id, revision, data_id, kind, "userId", data_revision, "envelopeId", "overrunId", "requesterType", "requesterId", "amountCents", status, "requestedAt", "decidedAt")
      VALUES
        ('fnr_wait', 'usr_1', 5, 'fnr_wait', 'envelopeRequest', 'usr_1', 5, 'env_cyc', 'fno_pend', 'task', 'tsk_c1', 150000, 'awaiting-life', '2026-11-05', NULL),
        ('fnr_done', 'usr_1', 3, 'fnr_done', 'envelopeRequest', 'usr_1', 3, 'env_cyc', NULL,       'task', 'tsk_c2',  80000, 'approved',      '2026-10-02', '2026-10-02');
      COMMIT;
    `);
  });

  // Ouvrir le socle pour remplir PARAM_formules & PARAM_reglages (comme en production).
  const socle = await createSocle({ pgUrl: cible.url, modules: SOCLE_MODULES });
  try {
    await avecClient(cible.url, async (c) => {
      // 1. PROC_FN_enveloppes : chiffres exacts sur cycle, patrimoine et sans montant.
      const fnEnv = await appelProc(c, 'PROC_FN_enveloppes', 'usr_1', '2026-11-15', 'total');
      assert.equal(fnEnv.rows.length, 3);
      const envById = new Map(fnEnv.rows.map((r) => [r.id, r]));
      const cyc = envById.get('env_cyc');
      assert.equal(cyc.regime, true);
      assert.equal(cyc.allocationCents, '200000');
      assert.equal(cyc.initialAllocationCents, '180000');
      assert.equal(cyc.approvedOverrunCents, '45000');
      assert.equal(cyc.billedOverrunCents, '20000');
      assert.equal(cyc.ceilingCents, '245000');
      assert.equal(cyc.sharesCents, '200000');
      assert.equal(cyc.paidCents, '193000');
      assert.equal(cyc.paidBeforeAllocationCents, '5000');
      assert.equal(cyc.unsharedChargesCents, '8000');
      assert.equal(cyc.deficit, true);
      assert.equal(cyc.returnsCount, 1);
      assert.equal(cyc.targetType, 'coreProject');

      const pat = envById.get('env_pat');
      assert.equal(pat.fundingSource, 'patrimoine');
      assert.equal(pat.paidCents, '280000');
      assert.equal(pat.allSubItemsDone, true);

      const vide = envById.get('env_null');
      assert.equal(vide.regime, false);
      assert.equal(vide.state, 'unallocated');

      // 2. PROC_FN_ventilations : jauge négative calculée en SQL (-10000) + part inutilisée sur tâche terminée.
      const fnTsk = await appelProc(c, 'PROC_FN_ventilations', 'usr_1', '2026-11-15', 'total');
      const tskById = new Map(fnTsk.rows.map((r) => [r.id, r]));
      const c1 = tskById.get('env_cyc|tsk_c1');
      assert.equal(c1.paidCents, '130000');
      assert.equal(c1.computedGaugeCents, '-10000');
      assert.equal(c1.budgetGaugeCents, '-10000');
      assert.equal(c1.effectiveSpentCents, '130000');
      assert.equal(c1.unbounded, true);
      assert.equal(tskById.get('env_cyc|tsk_c2').unusedCents, '25000');

      // 3. PROC_FN_abandon : les 2 dépassements accordés non nécessaires (réglé 193k <= enveloppe 200k) sont annulés.
      const fnAb = await appelProc(c, 'PROC_FN_abandon', 'usr_1', '2026-11-15', 'total');
      assert.equal(fnAb.rows.length, 2);
      assert.ok(fnAb.rows.every((r) => r.cancelled && r.keptCents === '0'));

      // 4. PROC_FN_reglements : poids exact de chaque règlement validé.
      const fnReg = await appelProc(c, 'PROC_FN_reglements', 'usr_1', '2026-11-15', 'total');
      const regById = new Map(fnReg.rows.map((r) => [r.id, r]));
      assert.equal(regById.get('op_c1').itemPaidCents, '130000');
      assert.equal(regById.get('op_c1').overShareCents, '10000');
      assert.equal(regById.get('op_p1').envelopePaidCents, '280000');

      // 5. Vues migrées sur FN_* (zéro JSONB sur VIEW_MB_parts, zéro table legacy sur VIEW_MP_depassements / VIEW_MP_demandes).
      const { rows: parts } = await c.query('SELECT "taskId", "shareCents" FROM "VIEW_MB_parts" ORDER BY "taskId"');
      assert.deepEqual(parts, [
        { taskId: 'tsk_c1', shareCents: '120000' },
        { taskId: 'tsk_c2', shareCents: '80000' },
        { taskId: 'tsk_p1', shareCents: '300000' },
      ]);
      const { rows: [dep] } = await c.query(`SELECT "pendingOverrunCents", "approvedUnbilledCents", "billedOverrunCents" FROM "VIEW_MP_depassements" WHERE "budgetId" = 'bud_cyc'`);
      assert.deepEqual(dep, { pendingOverrunCents: '12000', approvedUnbilledCents: '45000', billedOverrunCents: '20000' });
      const { rows: dems } = await c.query('SELECT id, "budgetId", "taskId", overrun_id FROM "VIEW_MP_demandes" ORDER BY id');
      assert.deepEqual(dems, [
        { id: 'fnr_done', budgetId: 'bud_cyc', taskId: 'tsk_c2', overrun_id: null },
        { id: 'fnr_wait', budgetId: 'bud_cyc', taskId: 'tsk_c1', overrun_id: 'fno_pend' },
      ]);

      // 6. Mécanisme commun : entrees → enregistrer → reutilise + mémoïsation 'financement_fn' + PROC_FN_lot + PROC_MP_lot.
      const ent = await appelProc(c, 'PROC_FN_enveloppes', 'usr_1', '2026-11-15', 'entrees');
      assert.equal(ent.issue, 'entrees');
      assert.ok(ent.rows.length > 0);
      const reg = await appelProc(c, 'PROC_FN_enveloppes', 'usr_1', '2026-11-15', 'enregistrer');
      assert.equal(reg.issue, 'enregistre');
      const reu = await appelProc(c, 'PROC_FN_enveloppes', 'usr_1', '2026-11-15', 'total');
      assert.equal(reu.issue, 'reutilise');
      assert.equal(reu.empreinte, reg.empreinte);
      assert.deepEqual(reu.rows, reg.rows);
      assert.equal((await appelProc(c, 'PROC_FN_enveloppes', 'usr_1', '2026-11-15', 'enregistrer')).issue, 'deja_enregistre');

      await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
      await c.query('CALL "PROC_FN_lot"($1::text, $2::date, $3::text)', ['usr_1', '2026-11-15', 'enregistrer']);
      const gucFn = (await c.query(`SELECT current_setting('rjs_entrees.financement_fn', true) AS v`)).rows[0].v;
      assert.match(gucFn ?? '', /\|lot:1\|[0-9a-f]{32}$/, 'mémoïsation de la famille financement_fn active sur PROC_FN_lot');
      await c.query('CALL "PROC_MP_lot"($1::text, $2::date, $3::text)', ['usr_1', '2026-11-15', 'enregistrer']);
      const gucMp = (await c.query(`SELECT current_setting('rjs_entrees.financement_fn', true) AS v`)).rows[0].v;
      assert.match(gucMp ?? '', /\|lot:2\|[0-9a-f]{32}$/, 'mémoïsation de la famille financement_fn partagée avec PROC_MP_lot');
      await c.query('COMMIT');
      for (const proc of ['PROC_FN_enveloppes', 'PROC_FN_ventilations', 'PROC_FN_abandon', 'PROC_FN_reglements']) {
        const check = await appelProc(c, proc, 'usr_1', '2026-11-15', 'total');
        assert.equal(check.issue, 'reutilise', `${proc} réutilise le résultat enregistré par PROC_FN_lot`);
      }
      await assert.rejects(appelProc(c, 'PROC_FN_enveloppes', 'usr_1', '2026-11-15', 'invalide'), /Mode de lancement inconnu/);
    });
  } finally {
    await socle.close();
  }
});

test('FN_ F2 · rechargerDepuis migre automatiquement les formules personnalisées projets.* → financement.* dans REG_*', async (t) => {
  const ancienne = await ouvrirBaseEssai({ installer: false });
  const neuve = await ouvrirBaseEssai({ installer: false });
  t.after(async () => {
    await Promise.allSettled([ancienne.supprimer(), neuve.supprimer()]);
  });

  await installer(ancienne.url);
  await avecClient(ancienne.url, async (c) => {
    await c.query(`
      INSERT INTO "PARAM_partitions" (user_id, revision, updated_at) VALUES ('', 2, '2026-11-10T00:00:00Z');
      INSERT INTO "PARAM_store" (key, value) VALUES ('schemaVersion', '"socle-store/0.6"'), ('migrations', '[]');
      INSERT INTO "REG_parameters" (id, user_id, revision, key, value, "isDefault", "updatedAt")
      VALUES
        ('calcul.projets.plafond', NULL, 1, 'calcul.projets.plafond', '"enveloppe + accordes * 2"'::jsonb, false, '2026-11-10T00:00:00Z'),
        ('metric-label.projets.plafond', NULL, 1, 'metric-label.projets.plafond', '"Plafond personnalisé"'::jsonb, false, '2026-11-10T00:00:00Z'),
        ('calcul.projets.avancement', NULL, 1, 'calcul.projets.avancement', '"si(taches > 0, terminees / taches * 100, 0)"'::jsonb, false, '2026-11-10T00:00:00Z');
      INSERT INTO "REG_settings_journal" (id, user_id, revision, key, famille, value, at)
      VALUES ('j_1', NULL, 1, 'calcul.projets.plafond', 'calculs', '"enveloppe + accordes * 2"'::jsonb, '2026-11-10T00:00:00Z');
      INSERT INTO "REG_settings_snapshots" (id, user_id, revision, label, at, values)
      VALUES ('snap_1', NULL, 1, 'Avant F2', '2026-11-10T00:00:00Z', '{"calcul.projets.plafond": "enveloppe + accordes * 2", "calcul.projets.avancement": "0"}'::jsonb);
    `);
  });

  const cr = await installer(neuve.url, { recharger: (client, plan) => rechargerDepuis(ancienne.url, client, plan) });
  assert.deepEqual(cr.recharge.formulesFinancementMigrees, { parameters: 2, journal: 1, snapshots: 1 });

  await avecClient(neuve.url, async (c) => {
    const { rows: params } = await c.query('SELECT id, key, value FROM "REG_parameters" ORDER BY key');
    assert.deepEqual(params, [
      { id: 'calcul.financement.plafond', key: 'calcul.financement.plafond', value: 'enveloppe + accordes * 2' },
      { id: 'calcul.projets.avancement', key: 'calcul.projets.avancement', value: 'si(taches > 0, terminees / taches * 100, 0)' },
      { id: 'metric-label.financement.plafond', key: 'metric-label.financement.plafond', value: 'Plafond personnalisé' },
    ]);
    const { rows: [j] } = await c.query('SELECT key FROM "REG_settings_journal" WHERE id = \'j_1\'');
    assert.equal(j.key, 'calcul.financement.plafond');
    const { rows: [s] } = await c.query('SELECT values FROM "REG_settings_snapshots" WHERE id = \'snap_1\'');
    assert.deepEqual(s.values, { 'calcul.financement.plafond': 'enveloppe + accordes * 2', 'calcul.projets.avancement': '0' });
  });

  const socle = await createSocle({ pgUrl: neuve.url, modules: SOCLE_MODULES });
  try {
    await avecClient(neuve.url, async (c) => {
      const { rows: [r] } = await c.query(`SELECT outils."FUNC_calcul"('financement.plafond', ARRAY['enveloppe','accordes'], ARRAY[100000, 20000]::numeric[])::text AS v`);
      assert.equal(Number(r.v), 140000, 'formule personnalisée migrée projets.plafond → financement.plafond active en SQL');
    });
  } finally {
    await socle.close();
  }
});
