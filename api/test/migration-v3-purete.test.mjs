// Non-régression Marge 3 — Épuration finale de M_closures (0 lien Patrimoine) et M_envelopes (0 attribut tâches/projets)
// + migration sans perte V3 → V3+ (M_envelopes → FN_envelope_rules, M_closures → PT_capitalizations + M_snapshots).
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { rechargerDepuis } from '../../base-de-donnees/installation/recharger.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { ENVELOPE_BEHAVIOURS } from '../src/modules/financement/api.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';

async function avecClient(url, fn) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try { return await fn(client); } finally { await client.end(); }
}

test('Pureté Moteur V3+ · migration sans perte V3 → V3+ (M_envelopes → FN_envelope_rules, M_closures décontaminée)', async (t) => {
  const ancienne = await ouvrirBaseEssai({ installer: false });
  const neuve = await ouvrirBaseEssai({ installer: false });
  t.after(async () => {
    await Promise.allSettled([ancienne.supprimer(), neuve.supprimer()]);
  });

  // 1. Reconstituer une base V3 telle qu'elle existait avant Marge 3 (colonnes historiques sur M_closures et M_envelopes, pas de FN_envelope_rules).
  await installer(ancienne.url);
  await avecClient(ancienne.url, async (c) => {
    await c.query(`
      DROP TABLE IF EXISTS "FN_envelope_rules" CASCADE;
      DELETE FROM "M_details" WHERE detail_table = 'FN_envelope_rules';
      ALTER TABLE "M_closures"
        ADD COLUMN IF NOT EXISTS "patrimoineId" text,
        ADD COLUMN IF NOT EXISTS "capitalizationId" text;
      ALTER TABLE "M_envelopes"
        ADD COLUMN IF NOT EXISTS "taskFundingRequired" boolean,
        ADD COLUMN IF NOT EXISTS "taskCostMode" text,
        ADD COLUMN IF NOT EXISTS "hourlyRateCents" bigint,
        ADD COLUMN IF NOT EXISTS essential boolean;
    `);
    await c.query(`
      INSERT INTO "M_partitions" (user_id, revision, updated_at) VALUES ('', 1, '2026-11-01T00:00:00Z'), ('usr_1', 5, '2026-12-01T00:00:00Z');
      INSERT INTO "M_store" (key, value) VALUES ('schemaVersion', '"socle-store/0.6"'), ('migrations', '[]');
      INSERT INTO "SY_users" (id, user_id, revision, label, "userType") VALUES ('usr_1', 'usr_1', 1, 'Roosevelt', 'individuel');
      INSERT INTO "M_envelopes" (id, user_id, revision, "targetType", "funderType", "funderId", "fundingSource", "amountCents", "allocationDate", status, "taskFundingRequired", "taskCostMode", "hourlyRateCents", essential)
      VALUES ('env_1', 'usr_1', 2, 'coreProject', 'budget', 'bud_life', 'cycle', 300000, '2026-11-01', 'active', true, 'time-spent', 4500, true);
      INSERT INTO "MP_core_projects" (id, user_id, revision, title, "envelopeId", "envelopeAmountCents")
      VALUES ('prj_life', 'usr_1', 1, 'Projet de vie', NULL, NULL),
             ('prj_1', 'usr_1', 2, 'Cuisine', 'env_1', 300000);
      INSERT INTO "MB_budgets" (id, user_id, revision, role, name, "coreProjectId", "parentBudgetId")
      VALUES ('bud_life', 'usr_1', 1, 'life', 'Projet de vie', 'prj_life', NULL),
             ('bud_1', 'usr_1', 2, 'standard', 'Cuisine', 'prj_1', 'bud_life');
      INSERT INTO "PT_patrimoines" (id, user_id, revision, label, "principalBudgetId", "coreProjectId", "openingStockCents", "openingDate")
      VALUES ('pat_1', 'usr_1', 1, 'Patrimoine', 'bud_life', 'prj_life', 1000000, '2026-11-01');
      INSERT INTO "CL_bpm_compositions" (id, user_id, revision, label, "budgetId", "patrimoineId", "coreProjectId")
      VALUES ('bpm_1', 'usr_1', 1, 'BPM', 'bud_life', 'pat_1', 'prj_life');
      INSERT INTO "M_cycle_links" (id, user_id, revision, "budgetId", frequency, "anchorDay", "startDate", state)
      VALUES ('cyc_1', 'usr_1', 1, 'bud_life', 'monthly', 1, '2026-11-01', 'active');
      INSERT INTO "M_cycles" (id, user_id, revision, "cycleLinkId", "idCycle", "periodKey", "periodStart", "periodEnd", rank)
      VALUES ('cyp_1', 'usr_1', 1, 'cyc_1', 'NOV26_00001', '2026-11', '2026-11-01', '2026-11-30', 0);
      INSERT INTO "M_closures" (id, user_id, revision, "cycleLinkId", "idCycle", "budgetId", "patrimoineId", "capitalizationId", "periodKey", "periodLabel", "periodStart", "periodEnd", "resultCents", "capsFrozen", "bilanRecorded", "deferredCount")
      VALUES ('clo_1', 'usr_1', 1, 'cyc_1', 'NOV26_00001', 'bud_life', 'pat_1', 'cap_1', '2026-11', 'Novembre 2026', '2026-11-01', '2026-11-30', 50000, true, true, 0);
      INSERT INTO "PT_capitalizations" (id, user_id, revision, "patrimoineId", label, "amountCents", date, "sourceKind", "sourceId")
      VALUES ('cap_1', 'usr_1', 1, 'pat_1', 'Résultat Novembre 2026', 50000, '2026-11-30', 'closure', 'clo_1');
      INSERT INTO "M_snapshots" (id, user_id, scope, entity_id, payload)
      VALUES ('clo_1', 'usr_1', 'closure', 'clo_1', '{"periodKey":"2026-11","resultCents":50000}'::jsonb);
    `);
  });

  // 2. Rechargement sans perte V3 → V3+.
  const cr = await installer(neuve.url, { recharger: (client, plan) => rechargerDepuis(ancienne.url, client, plan) });
  assert.equal(cr.garantiesNonValidees, 0);
  assert.deepEqual(cr.recharge.pureteMoteurV3, { envelopeRules: 1, closuresSnapshotsEnrichis: 1 });

  await avecClient(neuve.url, async (c) => {
    // Vérifier absence physique des 6 colonnes résiduelles dans M_closures et M_envelopes.
    const { rows: colsClo } = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'M_closures'`);
    const cloSet = new Set(colsClo.map((r) => r.column_name));
    assert.equal(cloSet.has('patrimoineId'), false);
    assert.equal(cloSet.has('capitalizationId'), false);

    const { rows: colsEnv } = await c.query(`SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'M_envelopes'`);
    const envSet = new Set(colsEnv.map((r) => r.column_name));
    for (const col of ['taskFundingRequired', 'taskCostMode', 'hourlyRateCents', 'essential']) {
      assert.equal(envSet.has(col), false, `M_envelopes.${col} doit être absente`);
    }

    // Vérifier peuplement exact de FN_envelope_rules.
    const { rows: [rule] } = await c.query(`SELECT parent_id, "taskFundingRequired", "taskCostMode", "hourlyRateCents", essential FROM "FN_envelope_rules"`);
    assert.deepEqual(rule, { parent_id: 'env_1', taskFundingRequired: true, taskCostMode: 'time-spent', hourlyRateCents: '4500', essential: true });

    // Vérifier FUNC_CL_clotures et contrainte PT_capitalizations_closure_uniq.
    const { rows: [vc] } = await c.query(`SELECT id, "patrimoineId", "capitalizationId", "transferredCents" FROM "FUNC_CL_clotures"('usr_1', '2026-12-01') WHERE id = 'clo_1'`);
    assert.deepEqual(vc, { id: 'clo_1', patrimoineId: 'pat_1', capitalizationId: 'cap_1', transferredCents: '50000' });

    await assert.rejects(
      c.query(`INSERT INTO "PT_capitalizations" (id, user_id, revision, "patrimoineId", label, "amountCents", date, "sourceKind", "sourceId") VALUES ('cap_dup', 'usr_1', 1, 'pat_1', 'Doublon', 100, '2026-11-30', 'closure', 'clo_1')`),
      (err) => err.code === '23505' && err.constraint === 'PT_capitalizations_closure_uniq',
    );
    assert.deepEqual((await c.query('SELECT * FROM "M_VIEW_orphans"')).rows, []);
  });

  // 3. Ouverture complète du socle et lecture via les modules (0 perte fonctionnelle).
  const socle = await createSocle({ pgUrl: neuve.url, modules: SOCLE_MODULES });
  try {
    await socle.store.within('usr_1', () => {
      const state = socle.stateOf({ userId: 'usr_1' });
      const env = state.envelopes.env_1;
      assert.deepEqual(env.rules, { taskFundingRequired: true, taskCostMode: 'time-spent', hourlyRateCents: 4500, essential: true, projectKind: 'consumption', ...ENVELOPE_BEHAVIOURS });
      const view = socle.modules.financement.readEnvelope({ userId: 'usr_1' }, 'env_1');
      assert.equal(view.figures.taskFundingRequired, true);
      assert.equal(view.figures.essential, true);
      assert.equal(view.figures.taskCost.mode, 'time-spent');
      assert.equal(view.figures.taskCost.hourlyRateCents, 4500);
      const failed = socle.inspector.checks(state).filter((x) => x.result === 'failed');
      assert.deepEqual(failed, [], '0 anomalie inspecteur après migration V3 → V3+');
    });
  } finally {
    await socle.close();
  }
});
