// Chantier 2 — FK composites multi-tenant DEFERRABLE, index métier uniques sans doublon, index partiels sur FK
// clairsemées et contraintes CHECK (listes fermées, montants positifs, plages, ordre de dates) sur tout le cœur
// (SY_, MQ_, MB_, MP_, PT_, CL_, FN_).
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../base-de-donnees/installation/base-essai.mjs';

async function avecClient(url, fn) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try { return await fn(client); } finally { await client.end(); }
}

test('cœur PG · 38 FK composites multi-tenant, uniques métier, CHECKs et hygiène des index (partiels + zéro doublon)', async (t) => {
  const essai = await ouvrirBaseEssai();
  t.after(() => essai.supprimer());

  await avecClient(essai.url, async (c) => {
    // 1. Toutes les garanties validées : 38 FK composites + CHECKs.
    const { rows: garanties } = await c.query('SELECT "table", garantie, validee FROM "VIEW_PARAM_garanties"');
    assert.deepEqual(garanties.filter((g) => !g.validee), [], '0 garantie non validée');
    const fks = garanties.filter((g) => g.garantie.startsWith('fk_')).map((g) => g.garantie).sort();
    assert.equal(fks.length, 38, `38 FK composites attendues, observé ${fks.length}`);
    for (const expected of [
      'fk_SY_credentials_userId',
      'fk_MQ_operations_budgetId',
      'fk_MQ_operations_taskId',
      'fk_MQ_operations_recurrenceId',
      'fk_MQ_operations_costCenterId',
      'fk_MQ_operations_categoryId',
      'fk_MB_budgets_coreProjectId',
      'fk_MB_budgets_parentBudgetId',
      'fk_MB_recurrences_budgetId',
      'fk_MB_recurrences_costCenterId',
      'fk_MB_recurrences_categoryId',
      'fk_MB_recurrences_taskId',
      'fk_MB_cost_centers_budgetId',
      'fk_PT_patrimoines_coreProjectId',
      'fk_PT_patrimoines_principalBudgetId',
      'fk_PT_capitalizations_patrimoineId',
      'fk_PT_life_goals_patrimoineId',
      'fk_PT_life_goals_coreProjectId',
      'fk_CL_bpm_compositions_budgetId',
      'fk_CL_bpm_compositions_patrimoineId',
      'fk_CL_bpm_compositions_coreProjectId',
      'fk_CL_cycle_links_bpmCompositionId',
      'fk_CL_cycles_cycleLinkId',
      'fk_CL_closures_cycleLinkId',
      'fk_CL_closures_budgetId',
      'fk_CL_closures_patrimoineId',
      'fk_CL_closures_capitalizationId',
    ]) assert.ok(fks.includes(expected), `${expected} présente`);

    // 2. Hygiène performance des index :
    //    - 4 index non-uniques redondants supprimés (couverts par le préfixe gauche de leur index unique métier)
    //    - 0 contrainte UNIQUE(user_id, id) inutile sur MQ_operations (table la plus chaude)
    //    - index partiels WHERE col IS NOT NULL sur les FK clairsemées de MQ_operations et MB_recurrences.
    const { rows: idxRows } = await c.query(`
      SELECT tablename, indexname, indexdef
      FROM pg_indexes
      WHERE schemaname = current_schema()
    `);
    const idxByName = new Map(idxRows.map((r) => [r.indexname, r.indexdef]));
    for (const redundant of [
      'MP_core_projects_envelopeId',
      'MB_budgets_coreProjectId',
      'CL_cycles_cycleLinkId',
      'CL_closures_cycleLinkId',
      'u_MQ_operations_user_id',
    ]) {
      assert.equal(idxByName.has(redundant), false, `${redundant} ne doit pas exister (zéro doublon / zéro bloat)`);
    }
    for (const partial of [
      'MQ_operations_taskId',
      'MQ_operations_recurrenceId',
      'MQ_operations_costCenterId',
      'MQ_operations_categoryId',
      'MB_recurrences_taskId',
      'MB_recurrences_costCenterId',
      'MB_recurrences_categoryId',
      'MB_budgets_parentBudgetId',
      'MB_cost_centers_budgetId',
    ]) {
      assert.match(idxByName.get(partial) ?? '', /WHERE \(.+\s+IS NOT NULL\)/i, `${partial} doit être partiel`);
    }

    // 3. Graphe complet valide inséré dans le désordre en une seule transaction (prouve DEFERRABLE INITIALLY DEFERRED).
    await c.query('BEGIN');
    await c.query(`
      INSERT INTO "CL_closures" (id, user_id, revision, "cycleLinkId", "budgetId", "patrimoineId", "capitalizationId", "periodKey", "periodStart", "periodEnd", "deferredCount")
      VALUES ('clo_1', 'usr_a', 1, 'cyc_1', 'bud_life', 'pat_1', 'cap_1', '2026-11', '2026-11-01', '2026-11-30', 0);
      INSERT INTO "PT_capitalizations" (id, user_id, revision, "patrimoineId", "amountCents", date, "sourceKind", "sourceId")
      VALUES ('cap_1', 'usr_a', 1, 'pat_1', 50000, '2026-11-30', 'closure', 'clo_1');
      INSERT INTO "CL_cycles" (id, user_id, revision, "cycleLinkId", "periodKey", "periodStart", "periodEnd", rank)
      VALUES ('cyp_1', 'usr_a', 1, 'cyc_1', '2026-11', '2026-11-01', '2026-11-30', 1);
      INSERT INTO "CL_cycle_links" (id, user_id, revision, "bpmCompositionId", state, frequency, "anchorDay")
      VALUES ('cyc_1', 'usr_a', 1, 'bpm_1', 'active', 'monthly', 1);
      INSERT INTO "CL_bpm_compositions" (id, user_id, revision, "budgetId", "patrimoineId", "coreProjectId")
      VALUES ('bpm_1', 'usr_a', 1, 'bud_life', 'pat_1', 'prj_life');
      INSERT INTO "PT_life_goals" (id, user_id, revision, "patrimoineId", "coreProjectId", type, "targetTodayCents")
      VALUES ('obj_1', 'usr_a', 1, 'pat_1', 'prj_life', 'achat', 150000);
      INSERT INTO "PT_patrimoines" (id, user_id, revision, "coreProjectId", "principalBudgetId", "openingStockCents", "objectiveCents")
      VALUES ('pat_1', 'usr_a', 1, 'prj_life', 'bud_life', -50000, 1000000);
      INSERT INTO "MQ_operations" (id, user_id, revision, "budgetId", "costCenterId", "categoryId", "recurrenceId", direction, label, "amountCents", date, status, "entryStatus")
      VALUES ('op_1', 'usr_a', 1, 'bud_life', 'cc_1', 'cat_1', 'rec_1', 'charge', 'Test', 1200, '2026-11-10', 'planned', 'planned');
      INSERT INTO "MB_recurrences" (id, user_id, revision, "budgetId", "costCenterId", "categoryId", direction, label, "amountCents", cadence, "firstDate", "endDate")
      VALUES ('rec_1', 'usr_a', 1, 'bud_life', 'cc_1', 'cat_1', 'charge', 'Rec', 1200, 'monthly', '2026-11-01', '2026-12-31');
      INSERT INTO "MB_charge_categories" (id, user_id, revision, direction, "capCents")
      VALUES ('cat_1', 'usr_a', 1, 'charge', 10000);
      INSERT INTO "MB_cost_centers" (id, user_id, revision, "budgetId", direction, label)
      VALUES ('cc_1', 'usr_a', 1, 'bud_life', 'charge', 'Perso');
      INSERT INTO "MB_budgets" (id, user_id, revision, role, name, "coreProjectId")
      VALUES ('bud_life', 'usr_a', 1, 'life', 'Projet de vie', 'prj_life');
      INSERT INTO "MP_core_projects" (id, user_id, revision, title)
      VALUES ('prj_life', 'usr_a', 1, 'Projet de vie');
      INSERT INTO "SY_credentials" (id, user_id, revision, "userId", login, role)
      VALUES ('crd_a', 'usr_a', 1, 'usr_a', 'a@example.com', 'member');
      INSERT INTO "SY_users" (id, user_id, revision, "userId", label, "userType")
      VALUES ('usr_a', 'usr_a', 1, 'usr_a', 'Alice', 'individuel'),
             ('usr_b', 'usr_b', 1, 'usr_b', 'Bob', 'individuel');
    `);
    await c.query('COMMIT');

    // 4. Isolation multi-tenant (23503) : impossible de pointer le parent d'un autre user sur chaque section.
    await assert.rejects(
      c.query(`INSERT INTO "MQ_operations" (id, user_id, revision, "budgetId", direction, label, "amountCents", date, status) VALUES ('op_x', 'usr_b', 1, 'bud_life', 'charge', 'Cross', 100, '2026-11-10', 'planned')`),
      (err) => err.code === '23503' && err.constraint === 'fk_MQ_operations_budgetId',
    );
    await assert.rejects(
      c.query(`INSERT INTO "PT_capitalizations" (id, user_id, revision, "patrimoineId", "amountCents", date) VALUES ('cap_x', 'usr_b', 1, 'pat_1', 100, '2026-11-30')`),
      (err) => err.code === '23503' && err.constraint === 'fk_PT_capitalizations_patrimoineId',
    );
    await assert.rejects(
      c.query(`INSERT INTO "CL_cycles" (id, user_id, revision, "cycleLinkId", "periodKey") VALUES ('cyp_x', 'usr_b', 1, 'cyc_1', '2026-11')`),
      (err) => err.code === '23503' && err.constraint === 'fk_CL_cycles_cycleLinkId',
    );
    await assert.rejects(
      c.query(`INSERT INTO "SY_credentials" (id, user_id, revision, "userId", login, role) VALUES ('crd_x', 'usr_b', 1, 'usr_a', 'x@example.com', 'member')`),
      (err) => err.code === '23503' && err.constraint === 'fk_SY_credentials_userId',
    );

    // 5. Invariants uniques métier (23505) : 1 budget de vie / user, 1 budget / projet, 1 patrimoine / user, 1 cycle / période, 1 clôture / période.
    await assert.rejects(
      c.query(`INSERT INTO "MB_budgets" (id, user_id, revision, role, name) VALUES ('bud_life2', 'usr_a', 1, 'life', 'Doublon')`),
      (err) => err.code === '23505' && err.constraint === 'MB_budgets_life_uniq',
    );
    await assert.rejects(
      c.query(`INSERT INTO "MB_budgets" (id, user_id, revision, role, name, "coreProjectId") VALUES ('bud_dup', 'usr_a', 1, 'standard', 'Doublon', 'prj_life')`),
      (err) => err.code === '23505' && err.constraint === 'MB_budgets_coreProjectId_uniq',
    );
    await assert.rejects(
      c.query(`INSERT INTO "PT_patrimoines" (id, user_id, revision) VALUES ('pat_dup', 'usr_a', 1)`),
      (err) => err.code === '23505' && err.constraint === 'PT_patrimoines_user_uniq',
    );
    await assert.rejects(
      c.query(`INSERT INTO "CL_bpm_compositions" (id, user_id, revision) VALUES ('bpm_dup', 'usr_a', 1)`),
      (err) => err.code === '23505' && err.constraint === 'CL_bpm_compositions_user_uniq',
    );
    await assert.rejects(
      c.query(`INSERT INTO "CL_cycles" (id, user_id, revision, "cycleLinkId", "periodKey") VALUES ('cyp_dup', 'usr_a', 1, 'cyc_1', '2026-11')`),
      (err) => err.code === '23505' && err.constraint === 'CL_cycles_link_period_uniq',
    );
    await assert.rejects(
      c.query(`INSERT INTO "CL_closures" (id, user_id, revision, "cycleLinkId", "periodKey") VALUES ('clo_dup', 'usr_a', 1, 'cyc_1', '2026-11')`),
      (err) => err.code === '23505' && err.constraint === 'CL_closures_link_period_uniq',
    );

    // 6. Contraintes CHECK sans I/O (23514) : listes fermées, plages, ordre de dates, montants positifs.
    for (const [sql, constraint] of [
      [`UPDATE "CL_cycle_links" SET "anchorDay" = 32 WHERE id = 'cyc_1'`, 'g_CL_cycle_links_anchorDay_plage'],
      [`UPDATE "CL_cycle_links" SET state = 'broken' WHERE id = 'cyc_1'`, 'g_CL_cycle_links_state_liste'],
      [`UPDATE "CL_cycles" SET "periodStart" = '2026-12-01', "periodEnd" = '2026-11-30' WHERE id = 'cyp_1'`, 'g_CL_cycles_periodStart_periodEnd_ordre'],
      [`UPDATE "CL_closures" SET "periodStart" = '2026-12-01', "periodEnd" = '2026-11-30' WHERE id = 'clo_1'`, 'g_CL_closures_periodStart_periodEnd_ordre'],
      [`UPDATE "MB_recurrences" SET "endDate" = '2026-10-01' WHERE id = 'rec_1'`, 'g_MB_recurrences_firstDate_endDate_ordre'],
      [`UPDATE "MQ_operations" SET "entryStatus" = 'cancelled' WHERE id = 'op_1'`, 'g_MQ_operations_entryStatus_liste'],
      [`UPDATE "PT_life_goals" SET type = 'crypto' WHERE id = 'obj_1'`, 'g_PT_life_goals_type_liste'],
      [`UPDATE "PT_life_goals" SET "targetTodayCents" = -1 WHERE id = 'obj_1'`, 'g_PT_life_goals_targetTodayCents_positif'],
      [`UPDATE "SY_credentials" SET role = 'superroot' WHERE id = 'crd_a'`, 'g_SY_credentials_role_liste'],
    ]) {
      await assert.rejects(
        c.query(sql),
        (err) => err.code === '23514' && err.constraint === constraint,
        constraint,
      );
    }

    assert.deepEqual((await c.query('SELECT * FROM "VIEW_PARAM_orphelins"')).rows, [], '0 orphelin');
  });
});
