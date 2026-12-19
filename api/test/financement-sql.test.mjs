// Jalon F2 — Moteur SQL générique de la zone Financement (`FN_`), lot `PROC_FN_lot`, preuve 0 écart ligne à ligne
// face à `PROC_MP_financement*` sur scénarios complets (cycle, patrimoine, dépassements, demandes, abandon, retours,
// récurrences, remboursements, jauges négatives), et reprise automatique des réglages `projets.*` → `financement.*`.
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

test('FN_ F2 · preuve 0 écart PROC_FN_* vs PROC_MP_financement* sur scénario multi-projets complet + mémoïsation + PROC_FN_lot', async (t) => {
  // 1. Monte une base historique riche (tous les cas limites du financement) puis la recharge vers F2 (backfill FN_*).
  const source = await ouvrirBaseEssai({ installer: false });
  const cible = await ouvrirBaseEssai({ installer: false });
  t.after(async () => {
    await Promise.allSettled([source.supprimer(), cible.supprimer()]);
  });

  const FN_KINDS = new Set(['envelope', 'envelopeOverrun', 'envelopeRequest', 'envelopeReturn']);
  const sansFinancement = SOCLE_MODULES
    .filter((m) => m.id !== 'financement')
    .map((m) => ({
      ...m,
      dependsOn: (m.dependsOn ?? []).filter((d) => d !== 'financement'),
      reads: (m.reads ?? []).filter((k) => !FN_KINDS.has(k)),
    }));
  await installer(source.url, { modules: sansFinancement });

  await avecClient(source.url, async (c) => {
    await c.query(`
      ALTER TABLE "MP_core_projects" DROP COLUMN IF EXISTS "envelopeId", DROP COLUMN IF EXISTS "envelopeAmountCents";
      ALTER TABLE "MP_tasks" DROP COLUMN IF EXISTS "allocatedShareCents", DROP COLUMN IF EXISTS "budgetGaugeCents", DROP COLUMN IF EXISTS "effectiveSpentCents";
      DELETE FROM "PARAM_colonnes"
      WHERE (table_name = 'MP_core_projects' AND field_key IN ('envelopeId', 'envelopeAmountCents'))
         OR (table_name = 'MP_tasks' AND field_key IN ('allocatedShareCents', 'budgetGaugeCents', 'effectiveSpentCents'));

      INSERT INTO "PARAM_partitions" (user_id, revision, updated_at) VALUES ('', 1, '2026-11-01T00:00:00Z'), ('usr_1', 10, '2026-11-20T00:00:00Z');
      INSERT INTO "PARAM_store" (key, value) VALUES ('schemaVersion', '"socle-store/0.6"'), ('migrations', '[]');
      INSERT INTO "SY_users" (id, user_id, revision, data_id, kind, "userId", data_revision, label, "userType")
      VALUES ('usr_1', 'usr_1', 1, 'usr_1', 'user', 'usr_1', 1, 'Camille', 'individuel');

      -- Projets : 1 racine vie, 1 cycle en déficit avec dépassements accordés+facturés+demandes+récurrence+remboursement,
      --           1 patrimoine en time-spent, 1 sans montant (hors régime).
      INSERT INTO "MP_core_projects" (id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", title)
      VALUES
        ('prj_life', 'usr_1', 1, 'prj_life', 'coreProject', 'usr_1', 1, '2026-09-01T00:00:00Z', '2026-09-01T00:00:00Z', 'Projet de vie'),
        ('prj_cyc',  'usr_1', 5, 'prj_cyc',  'coreProject', 'usr_1', 5, '2026-10-01T00:00:00Z', '2026-11-15T00:00:00Z', 'Cuisine'),
        ('prj_pat',  'usr_1', 3, 'prj_pat',  'coreProject', 'usr_1', 3, '2026-10-05T00:00:00Z', '2026-11-10T00:00:00Z', 'Voiture'),
        ('prj_null', 'usr_1', 1, 'prj_null', 'coreProject', 'usr_1', 1, '2026-10-10T00:00:00Z', '2026-10-10T00:00:00Z', 'Cabane');

      INSERT INTO "MB_budgets" (id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt",
        role, name, "coreProjectId", "parentBudgetId", "allocationCents", "allocationDate", "fundingSource",
        "taskFundingRequired", "taskCostMode", "hourlyRateCents", essential, "taskSharesCents", "taskReturns")
      VALUES
        ('bud_life', 'usr_1', 1, 'bud_life', 'budget', 'usr_1', 1, '2026-09-01T00:00:00Z', '2026-09-01T00:00:00Z', 'life', 'Projet de vie', 'prj_life', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
        ('bud_cyc',  'usr_1', 5, 'bud_cyc',  'budget', 'usr_1', 5, '2026-10-01T00:00:00Z', '2026-11-15T00:00:00Z', 'standard', 'Cuisine', 'prj_cyc', 'bud_life', 200000, '2026-10-01', 'cycle', true, 'time-left', 4000, true,
         '{"tsk_c1": 120000, "tsk_c2": 80000}'::jsonb,
         '{"tsk_c1": {"label": "Revente four", "amountCents": 15000, "cadence": "once", "entryId": null, "entryKind": null, "triggeredAt": null}}'::jsonb),
        ('bud_pat',  'usr_1', 3, 'bud_pat',  'budget', 'usr_1', 3, '2026-10-05T00:00:00Z', '2026-11-10T00:00:00Z', 'standard', 'Voiture', 'prj_pat', 'bud_life', 500000, '2026-10-05', 'patrimoine', true, 'time-spent', 5000, false,
         '{"tsk_p1": 300000}'::jsonb, '{}'::jsonb),
        ('bud_null', 'usr_1', 1, 'bud_null', 'budget', 'usr_1', 1, '2026-10-10T00:00:00Z', '2026-10-10T00:00:00Z', 'standard', 'Cabane', 'prj_null', 'bud_life', NULL, NULL, 'cycle', false, 'time-left', NULL, false,
         '{}'::jsonb, '{}'::jsonb);

      INSERT INTO "MP_tasks" (id, user_id, revision, data_id, kind, "userId", data_revision, "projectId", title, status, "plannedHours", "spentHours")
      VALUES
        ('tsk_c1', 'usr_1', 3, 'tsk_c1', 'task', 'usr_1', 3, 'prj_cyc', 'Meubles', 'doing', 10, 12),
        ('tsk_c2', 'usr_1', 3, 'tsk_c2', 'task', 'usr_1', 3, 'prj_cyc', 'Pose', 'done', 8, 5),
        ('tsk_p1', 'usr_1', 2, 'tsk_p1', 'task', 'usr_1', 2, 'prj_pat', 'Achat', 'done', 4, 3),
        ('tsk_n1', 'usr_1', 1, 'tsk_n1', 'task', 'usr_1', 1, 'prj_null', 'Plans', 'todo', NULL, 0);

      -- Mouvements : charge avant attribution, charges réglées dépassant la part, remboursement validé, charge prévue, charge sans tâche.
      INSERT INTO "MQ_operations" (id, user_id, revision, data_id, kind, "userId", data_revision, "budgetId", "taskId", direction, label, "amountCents", "realizedAmountCents", date, "realizedDate", "accountingDate", status)
      VALUES
        ('op_before', 'usr_1', 2, 'op_before', 'operation', 'usr_1', 2, 'bud_cyc', 'tsk_c1', 'charge', 'Échantillons avant', 5000, 5000, '2026-09-20', '2026-09-20', '2026-09-20', 'realized'),
        ('op_c1',     'usr_1', 3, 'op_c1',     'operation', 'usr_1', 3, 'bud_cyc', 'tsk_c1', 'charge', 'Acompte meubles', 140000, 140000, '2026-10-15', '2026-10-15', '2026-10-15', 'realized'),
        ('op_c1_remb','usr_1', 3, 'op_c1_remb','operation', 'usr_1', 3, 'bud_cyc', 'tsk_c1', 'income', 'Avoir meubles', 10000, 10000, '2026-10-18', '2026-10-18', '2026-10-18', 'realized'),
        ('op_c2',     'usr_1', 3, 'op_c2',     'operation', 'usr_1', 3, 'bud_cyc', 'tsk_c2', 'charge', 'Poseur', 55000, 55000, '2026-10-20', '2026-10-20', '2026-10-20', 'realized'),
        ('op_c_plan', 'usr_1', 3, 'op_c_plan', 'operation', 'usr_1', 3, 'bud_cyc', 'tsk_c1', 'charge', 'Poignées prévues', 15000, NULL, '2026-11-25', NULL, NULL, 'planned'),
        ('op_c_free', 'usr_1', 3, 'op_c_free', 'operation', 'usr_1', 3, 'bud_cyc', NULL,     'charge', 'Divers sans tâche', 8000, 8000, '2026-10-22', '2026-10-22', '2026-10-22', 'realized'),
        ('op_p1',     'usr_1', 3, 'op_p1',     'operation', 'usr_1', 3, 'bud_pat', 'tsk_p1', 'charge', 'Règlement voiture', 280000, 280000, '2026-10-12', '2026-10-12', '2026-10-12', 'realized'),
        ('op_n1',     'usr_1', 2, 'op_n1',     'operation', 'usr_1', 2, 'bud_null','tsk_n1', 'charge', 'Plans cabane', 12000, 12000, '2026-10-14', '2026-10-14', '2026-10-14', 'realized');

      -- Récurrence de charge mensuelle sans fin (teste l'horizon seuil.horizon.engage).
      INSERT INTO "MB_recurrences" (id, user_id, revision, data_id, kind, "userId", data_revision, "budgetId", "taskId", direction, label, "amountCents", cadence, "firstDate", "endDate")
      VALUES ('rec_1', 'usr_1', 3, 'rec_1', 'recurrence', 'usr_1', 3, 'bud_cyc', 'tsk_c1', 'charge', 'Location benne', 5000, 'monthly', '2026-11-01', NULL);

      -- Dépassements : 1 facturé, 2 accordés (teste le tri et la troncature en abandon), 1 en attente.
      INSERT INTO "MP_project_overruns" (id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "budgetId", "taskId", "taskBudgetRequestId", "amountCents", status, reason, "requestedAt", "decidedAt", "billingDate", "billedAt")
      VALUES
        ('ovr_billed', 'usr_1', 3, 'ovr_billed', 'projectOverrun', 'usr_1', 3, '2026-10-05T00:00:00Z', 'bud_cyc', 'tsk_c1', NULL, 20000, 'billed',   'reglement',   '2026-10-05', '2026-10-05', '2026-11-01', '2026-11-01'),
        ('ovr_app1',   'usr_1', 4, 'ovr_app1',   'projectOverrun', 'usr_1', 4, '2026-10-16T00:00:00Z', 'bud_cyc', 'tsk_c1', NULL, 15000, 'approved', 'reglement',   '2026-10-16', '2026-10-16', '2026-12-01', NULL),
        ('ovr_app2',   'usr_1', 4, 'ovr_app2',   'projectOverrun', 'usr_1', 4, '2026-10-25T00:00:00Z', 'bud_cyc', 'tsk_c1', NULL, 30000, 'approved', 'ventilation', '2026-10-25', '2026-10-25', '2026-12-01', NULL),
        ('ovr_pend',   'usr_1', 5, 'ovr_pend',   'projectOverrun', 'usr_1', 5, '2026-11-05T00:00:00Z', 'bud_cyc', 'tsk_c1', 'dmt_wait', 12000, 'pending', 'ventilation', '2026-11-05', NULL, NULL, NULL);

      INSERT INTO "MP_task_budget_requests" (id, user_id, revision, data_id, kind, "userId", data_revision, "budgetId", "taskId", "overrunId", "amountCents", status, "requestedAt", "decidedAt")
      VALUES
        ('dmt_wait', 'usr_1', 5, 'dmt_wait', 'taskBudgetRequest', 'usr_1', 5, 'bud_cyc', 'tsk_c1', 'ovr_pend', 150000, 'awaiting-life', '2026-11-05', NULL),
        ('dmt_done', 'usr_1', 3, 'dmt_done', 'taskBudgetRequest', 'usr_1', 3, 'bud_cyc', 'tsk_c2', NULL,        80000, 'approved',      '2026-10-02', '2026-10-02');
    `);
  });

  const cr = await installer(cible.url, { recharger: (client, plan) => rechargerDepuis(source.url, client, plan) });
  assert.equal(cr.garantiesNonValidees, 0);

  // Ouvrir le socle pour remplir PARAM_formules & PARAM_reglages (comme en production).
  const socle = await createSocle({ pgUrl: cible.url, modules: SOCLE_MODULES });
  try {
    await avecClient(cible.url, async (c) => {
      // Correspondance budgetId ↔ envelopeId.
      const { rows: mapRows } = await c.query(`
        SELECT b.id AS budget_id, p."envelopeId" AS envelope_id
        FROM "MB_budgets" b
        JOIN "MP_core_projects" p ON (p.user_id, p.id) = (b.user_id, b."coreProjectId")
        WHERE b.role = 'standard'
      `);
      const budToEnv = new Map(mapRows.map((r) => [r.budget_id, r.envelope_id]));
      assert.equal(budToEnv.size, 3);

      for (const jour of ['2026-11-15', '2026-12-05']) {
        // 1. PROC_FN_enveloppes vs PROC_MP_financement : 0 écart sur les 34 colonnes communes !
        const mpEnv = await appelProc(c, 'PROC_MP_financement', 'usr_1', jour, 'total');
        const fnEnv = await appelProc(c, 'PROC_FN_enveloppes', 'usr_1', jour, 'total');
        assert.equal(fnEnv.rows.length, mpEnv.rows.length, `nb enveloppes (${jour})`);
        const fnById = new Map(fnEnv.rows.map((r) => [r.id, r]));
        const champsEnvCommuns = [
          'fundingSource', 'fundingSourceLocked', 'regime', 'allocationCents', 'allocationDate',
          'initialAllocationCents', 'approvedOverrunCents', 'billedOverrunCents', 'ceilingCents',
          'sharesCents', 'availableCents', 'engagedCents', 'paidCents', 'remainingCents', 'toPayCents',
          'uncommittedCents', 'pendingRequestsCents', 'paidBeforeAllocationCents', 'unsharedChargesCents',
          'state', 'deficit', 'nextBillingDate', 'sharesOverCeilingCents', 'paidOverCeilingCents',
          'minAllocationForSharesCents', 'minAllocationForPaidCents', 'allocationAfterBillingCents',
          'allocationAfterAbandonCents', 'abandonNeedCents', 'releasedByAbandonCents', 'gapCents',
          'keepCents', 'giveBackCents',
        ];
        for (const mp of mpEnv.rows) {
          const envId = budToEnv.get(mp.id);
          const fn = fnById.get(envId);
          assert.ok(fn, `enveloppe ${envId} absente`);
          for (const k of champsEnvCommuns) {
            assert.deepEqual(fn[k], mp[k], `PROC_FN_enveloppes[${envId}].${k} (${jour})`);
          }
          assert.equal(fn.allSubItemsDone, mp.allTasksDone, `allSubItemsDone (${envId})`);
          assert.equal(fn.targetType, 'coreProject');
          assert.equal(fn.returnsCount, envId === 'env_cyc' ? 1 : 0);
        }

        // 2. PROC_FN_ventilations vs PROC_MP_financement_taches : 0 écart sur les 26 colonnes communes !
        const mpTsk = await appelProc(c, 'PROC_MP_financement_taches', 'usr_1', jour, 'total');
        const fnTsk = await appelProc(c, 'PROC_FN_ventilations', 'usr_1', jour, 'total');
        assert.equal(fnTsk.rows.length, mpTsk.rows.length, `nb ventilations (${jour})`);
        const fnTskById = new Map(fnTsk.rows.map((r) => [r.id, r]));
        const champsTskCommuns = [
          'shareCents', 'engagedCents', 'paidCents', 'openCents', 'unbounded', 'paidBeforeCents',
          'restMode', 'restCents', 'spentCostCents', 'timeRemainingPct', 'timeRemainingCents',
          'timeConsumptionPercent', 'timeConsumedCents', 'workConsumptionPercent', 'purchaseConsumptionPercent',
          'purchaseEquivalentHours', 'cashRemainingCents', 'remainingCents', 'over', 'unusedCents',
          'requestCents', 'requestOverCeilingCents', 'requestTopUpOverCeilingCents',
          'hasCharges', 'hasPaidBefore', 'notPlannedCents',
        ];
        for (const mp of mpTsk.rows) {
          const envId = budToEnv.get(mp.budgetId);
          const fn = fnTskById.get(`${envId}|${mp.taskId}`);
          assert.ok(fn, `ventilation ${envId}|${mp.taskId} absente`);
          for (const k of champsTskCommuns) {
            assert.deepEqual(fn[k], mp[k], `PROC_FN_ventilations[${fn.id}].${k} (${jour})`);
          }
          assert.equal(fn.requesterType, 'task');
          assert.equal(fn.requesterId, mp.taskId);
        }
        // Vérifie aussi que la jauge négative (-10000 = 120000 - (140000 - 10000)) est bien exposée sur tsk_c1.
        assert.equal(fnTskById.get('env_cyc|tsk_c1').budgetGaugeCents, '-10000');
        assert.equal(fnTskById.get('env_cyc|tsk_c1').effectiveSpentCents, '130000');

        // 3. PROC_FN_abandon vs PROC_MP_financement_abandon : 0 écart !
        const mpAb = await appelProc(c, 'PROC_MP_financement_abandon', 'usr_1', jour, 'total');
        const fnAb = await appelProc(c, 'PROC_FN_abandon', 'usr_1', jour, 'total');
        assert.equal(fnAb.rows.length, mpAb.rows.length, `nb abandon (${jour})`);
        const fnAbById = new Map(fnAb.rows.map((r) => [r.id, r]));
        for (const mp of mpAb.rows) {
          const fnoId = 'fno_' + mp.id.replace(/^ovr_/, '');
          const fn = fnAbById.get(fnoId);
          assert.ok(fn, `abandon ${fnoId} absent`);
          assert.equal(fn.envelopeId, budToEnv.get(mp.budgetId));
          for (const k of ['kept', 'trimmed', 'cancelled', 'keptCents']) {
            assert.deepEqual(fn[k], mp[k], `PROC_FN_abandon[${fnoId}].${k} (${jour})`);
          }
        }

        // 4. PROC_FN_reglements vs PROC_MP_financement_reglements : 0 écart !
        const mpReg = await appelProc(c, 'PROC_MP_financement_reglements', 'usr_1', jour, 'total');
        const fnReg = await appelProc(c, 'PROC_FN_reglements', 'usr_1', jour, 'total');
        assert.equal(fnReg.rows.length, mpReg.rows.length, `nb reglements (${jour})`);
        const fnRegById = new Map(fnReg.rows.map((r) => [r.id, r]));
        for (const mp of mpReg.rows) {
          const fn = fnRegById.get(mp.id);
          assert.ok(fn, `reglement ${mp.id} absent`);
          assert.equal(fn.envelopeId, budToEnv.get(mp.budgetId));
          assert.equal(fn.requesterId, mp.taskId);
          assert.equal(fn.amountCents, mp.amountCents);
          assert.equal(fn.itemPaidCents, mp.taskPaidCents);
          assert.equal(fn.itemPaidOthersCents, mp.taskPaidOthersCents);
          assert.equal(fn.neededShareCents, mp.neededShareCents);
          assert.equal(fn.shareCents, mp.shareCents);
          assert.equal(fn.overShareCents, mp.overShareCents);
          assert.equal(fn.grantOverrunCents, mp.grantOverrunCents);
          assert.equal(fn.availableCents, mp.availableCents);
          assert.equal(fn.envelopePaidCents, mp.projectPaidCents);
          assert.equal(fn.envelopePaidOthersCents, mp.projectPaidOthersCents);
          assert.equal(fn.ceilingCents, mp.ceilingCents);
          assert.equal(fn.overCeilingCents, mp.overCeilingCents);
        }
      }

      // 5. Mécanisme commun : entrees → enregistrer → reutilise + mémoïsation famille 'financement_fn' + PROC_FN_lot.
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
      const guc = (await c.query(`SELECT current_setting('rjs_entrees.financement_fn', true) AS v`)).rows[0].v;
      assert.match(guc ?? '', /\|lot:1\|[0-9a-f]{32}$/, 'mémoïsation de la famille financement_fn active');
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

  // Vérifie que le socle applique bien la formule migrée dans PARAM_formules et outils."FUNC_calcul".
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
