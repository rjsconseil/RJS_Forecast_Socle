// Normalisation des derniers JSONB structurés :
// - tables dédiées MB_budget_caps, CL_closure_caps, CL_closure_projects, CL_closing_decisions (FK DEFERRABLE, uniques, CHECK)
// - colonnes scalaires typées (MB_budgets, CL_closures, MQ_operations, PT_patrimoines, PT_capitalizations)
// - tableaux natifs text[] (CL_closures.sourceOperationIds, MP_core_projects.tags, MP_tasks.tags)
// - rechargement sans perte depuis une base F5 pré-normalisation + idempotence + garde-fou colonne inconnue.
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

test('normalisation JSONB · contraintes natives (uniques, CHECK, FK composites, text[], contributionCents signé)', async (t) => {
  const essai = await ouvrirBaseEssai();
  t.after(() => essai.supprimer());

  await avecClient(essai.url, async (c) => {
    // 1. Toutes les garanties validées et 4 nouvelles FK présentes.
    const { rows: garanties } = await c.query('SELECT "table", garantie, validee FROM "VIEW_PARAM_garanties"');
    assert.deepEqual(garanties.filter((g) => !g.validee), [], '0 garantie non validée');
    const fks = new Set(garanties.map((g) => g.garantie));
    for (const fk of [
      'fk_MB_budget_caps_budgetId',
      'fk_CL_closure_caps_closureId',
      'fk_CL_closure_projects_closureId',
      'fk_CL_closing_decisions_cycleLinkId',
    ]) assert.ok(fks.has(fk), `${fk} présente`);

    // 2. Colonnes text[] natives sur CL_closures, MP_core_projects et MP_tasks.
    const { rows: arrayCols } = await c.query(`
      SELECT table_name, column_name, data_type, udt_name
      FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND ((table_name = 'CL_closures' AND column_name = 'sourceOperationIds')
          OR (table_name = 'MP_core_projects' AND column_name = 'tags')
          OR (table_name = 'MP_tasks' AND column_name = 'tags'))
      ORDER BY table_name
    `);
    assert.deepEqual(
      arrayCols.map((r) => [r.table_name, r.column_name, r.udt_name]),
      [
        ['CL_closures', 'sourceOperationIds', '_text'],
        ['MP_core_projects', 'tags', '_text'],
        ['MP_tasks', 'tags', '_text'],
      ],
    );

    // 3. Colonnes mortes supprimées : absentes de la base fraîche.
    const { rows: deadCols } = await c.query(`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND (
          (table_name = 'MB_budgets' AND column_name IN ('capsCents', 'pendingCapRefs', 'removedCapRefs', 'objectives', 'targetSavingsCents'))
          OR (table_name = 'CL_closures' AND column_name IN ('capsCents', 'summary', 'highlights', 'targetSavingsCents'))
          OR (table_name = 'CL_cycle_links' AND column_name = 'closingPlan')
          OR (table_name = 'MQ_operations' AND column_name IN ('carriedFrom', 'carriedTo', 'announcedPeriodKey', 'expectedAmountCents'))
          OR (table_name = 'PT_patrimoines' AND column_name IN ('projectionSettings', 'annualYieldPercent', 'annualInflationPercent', 'openingStockKnown'))
          OR (table_name = 'PT_capitalizations' AND column_name = 'source')
        )
    `);
    assert.deepEqual(deadCols, [], '0 ancienne colonne JSONB ou colonne morte');

    // 4. Données valides : budget + plafond + clôture + plafonds/projets figés + décision + patrimoine à contribution négative.
    await c.query(`
      INSERT INTO "MB_budgets" (id, user_id, revision, data_id, kind, "userId", data_revision, role, name, "savingsTargetCents", "surplusTargetCents", "surplusPeriods", "surplusStartKey")
      VALUES ('bud_1', 'usr_a', 1, 'bud_1', 'budget', 'usr_a', 1, 'life', 'Projet de vie', 50000, 120000, 6, '2026-11');
      INSERT INTO "MB_budget_caps" (id, user_id, revision, data_id, kind, "userId", data_revision, "budgetId", "costCenterRef", "capCents", state)
      VALUES ('bcap_1', 'usr_a', 1, 'bcap_1', 'budgetCap', 'usr_a', 1, 'bud_1', 'std:logement', 85000, 'active');
      INSERT INTO "CL_cycle_links" (id, user_id, revision, data_id, kind, "userId", data_revision, state)
      VALUES ('cyc_1', 'usr_a', 1, 'cyc_1', 'cycleLink', 'usr_a', 1, 'active');
      INSERT INTO "CL_closures" (id, user_id, revision, data_id, kind, "userId", data_revision, "cycleLinkId", "periodKey", "capsFrozen", "bilanRecorded", "sourceOperationIds")
      VALUES ('clo_1', 'usr_a', 1, 'clo_1', 'closure', 'usr_a', 1, 'cyc_1', '2026-11', true, true, ARRAY['op_1', 'op_2']);
      INSERT INTO "CL_closure_caps" (id, user_id, revision, data_id, kind, "userId", data_revision, "closureId", "costCenterRef", "capCents")
      VALUES ('clcp_1', 'usr_a', 1, 'clcp_1', 'closureCap', 'usr_a', 1, 'clo_1', 'std:logement', 85000);
      INSERT INTO "CL_closure_projects" (id, user_id, revision, data_id, kind, "userId", data_revision, "closureId", rang, "fundingSource", "budgetId", name, "paidCents", "paymentCount", "allocatedInPeriod", "paidToDateCents")
      VALUES ('clpr_1', 'usr_a', 1, 'clpr_1', 'closureProject', 'usr_a', 1, 'clo_1', 0, 'cycle', 'bud_p1', 'Travaux', 12000, 2, false, 12000);
      INSERT INTO "CL_closing_decisions" (id, user_id, revision, data_id, kind, "userId", data_revision, "cycleLinkId", "periodKey", "pointId", "targetPeriodKey", state)
      VALUES ('cldc_1', 'usr_a', 1, 'cldc_1', 'closingDecision', 'usr_a', 1, 'cyc_1', '2026-11', 'op_9', '2026-12', 'active');
      INSERT INTO "PT_patrimoines" (id, user_id, revision, data_id, kind, "userId", data_revision, "horizonYears", "contributionCents", "contributionCadence")
      VALUES ('pat_1', 'usr_a', 1, 'pat_1', 'patrimoine', 'usr_a', 1, 15, -25000, 'monthly');
    `);
    const { rows: [pat] } = await c.query(`SELECT "contributionCents" FROM "PT_patrimoines" WHERE id = 'pat_1'`);
    assert.equal(pat.contributionCents, '-25000', 'contributionCents autorise les retraits négatifs');

    // 5. Unicité composite (23505) sur chacune des 4 tables normalisées.
    await assert.rejects(
      c.query(`INSERT INTO "MB_budget_caps" (id, user_id, revision, "budgetId", "costCenterRef", "capCents", state) VALUES ('bcap_dup', 'usr_a', 1, 'bud_1', 'std:logement', 90000, 'active')`),
      (err) => err.code === '23505' && err.constraint === 'MB_budget_caps_budget_ref_uniq',
    );
    await assert.rejects(
      c.query(`INSERT INTO "CL_closure_caps" (id, user_id, revision, "closureId", "costCenterRef", "capCents") VALUES ('clcp_dup', 'usr_a', 1, 'clo_1', 'std:logement', 90000)`),
      (err) => err.code === '23505' && err.constraint === 'CL_closure_caps_closure_ref_uniq',
    );
    await assert.rejects(
      c.query(`INSERT INTO "CL_closure_projects" (id, user_id, revision, "closureId", rang, "fundingSource", "budgetId", name, "paidCents", "paymentCount") VALUES ('clpr_dup', 'usr_a', 1, 'clo_1', 0, 'cycle', 'bud_p2', 'Autre', 0, 0)`),
      (err) => err.code === '23505' && err.constraint === 'CL_closure_projects_closure_rang_uniq',
    );
    await assert.rejects(
      c.query(`INSERT INTO "CL_closing_decisions" (id, user_id, revision, "cycleLinkId", "periodKey", "pointId", "targetPeriodKey", state) VALUES ('cldc_dup', 'usr_a', 1, 'cyc_1', '2026-11', 'op_9', '2027-01', 'active')`),
      (err) => err.code === '23505' && err.constraint === 'CL_closing_decisions_link_period_point_uniq',
    );

    // 6. FK composites multi-tenant (23503) : interdit de pointer un parent d'un autre user.
    await assert.rejects(
      c.query(`INSERT INTO "MB_budget_caps" (id, user_id, revision, "budgetId", "costCenterRef", "capCents", state) VALUES ('bcap_x', 'usr_b', 1, 'bud_1', 'std:logement', 50000, 'active')`),
      (err) => err.code === '23503' && err.constraint === 'fk_MB_budget_caps_budgetId',
    );
    await assert.rejects(
      c.query(`INSERT INTO "CL_closing_decisions" (id, user_id, revision, "cycleLinkId", "periodKey", "pointId", "targetPeriodKey", state) VALUES ('cldc_x', 'usr_b', 1, 'cyc_1', '2026-11', 'op_9', '2026-12', 'active')`),
      (err) => err.code === '23503' && err.constraint === 'fk_CL_closing_decisions_cycleLinkId',
    );

    // 7. CHECK sur les listes fermées et montants positifs (23514).
    await assert.rejects(
      c.query(`UPDATE "MB_budget_caps" SET state = 'inconnu' WHERE id = 'bcap_1'`),
      (err) => err.code === '23514' && err.constraint === 'g_MB_budget_caps_state_liste',
    );
    await assert.rejects(
      c.query(`UPDATE "CL_closure_caps" SET "capCents" = -1 WHERE id = 'clcp_1'`),
      (err) => err.code === '23514' && err.constraint === 'g_CL_closure_caps_capCents_positif',
    );
    await assert.rejects(
      c.query(`UPDATE "CL_closing_decisions" SET state = 'defer' WHERE id = 'cldc_1'`),
      (err) => err.code === '23514' && err.constraint === 'g_CL_closing_decisions_state_liste',
    );
  });
});

test('normalisation JSONB · rechargerDepuis migre sans perte une base F5 pré-normalisation, reste idempotent et garde le blocage', async (t) => {
  const ancienne = await ouvrirBaseEssai({ installer: false });
  const neuve = await ouvrirBaseEssai({ installer: false });
  const seconde = await ouvrirBaseEssai({ installer: false });
  const bloquee = await ouvrirBaseEssai({ installer: false });
  t.after(async () => {
    await Promise.allSettled([ancienne.supprimer(), neuve.supprimer(), seconde.supprimer(), bloquee.supprimer()]);
  });

  // Simule une base F5 pré-normalisation (anciennes colonnes JSONB, sans les 4 nouvelles tables, sourceOperationIds & tags en jsonb).
  await installer(ancienne.url);
  await avecClient(ancienne.url, async (c) => {
    await c.query(`
      DROP TABLE "MB_budget_caps", "CL_closure_caps", "CL_closure_projects", "CL_closing_decisions" CASCADE;
      ALTER TABLE "MB_budgets"
        DROP COLUMN "savingsTargetCents", DROP COLUMN "surplusTargetCents", DROP COLUMN "surplusPeriods", DROP COLUMN "surplusStartKey",
        ADD COLUMN "capsCents" jsonb, ADD COLUMN "pendingCapRefs" jsonb, ADD COLUMN "removedCapRefs" jsonb, ADD COLUMN objectives jsonb;
      ALTER TABLE "CL_closures"
        DROP COLUMN "capsFrozen", DROP COLUMN "bilanRecorded", DROP COLUMN "capitalizedCents", DROP COLUMN "projectsCents",
        DROP COLUMN "withdrawnCents", DROP COLUMN "receivedCents", DROP COLUMN "spentCents", DROP COLUMN "stockAfterCents", DROP COLUMN "deferredCount",
        DROP COLUMN "sourceOperationIds",
        ADD COLUMN "sourceOperationIds" jsonb,
        ADD COLUMN "capsCents" jsonb;
      ALTER TABLE "CL_cycle_links" ADD COLUMN "closingPlan" jsonb;
      ALTER TABLE "MQ_operations"
        DROP COLUMN "carriedFromLineId", DROP COLUMN "carriedFromDate", DROP COLUMN "carriedFromPeriodKey",
        DROP COLUMN "carriedFromToPeriodKey", DROP COLUMN "carriedToPeriodKey", DROP COLUMN "carriedToDate",
        ADD COLUMN "carriedFrom" jsonb, ADD COLUMN "carriedTo" jsonb;
      ALTER TABLE "PT_patrimoines"
        DROP COLUMN "annualReturnPct", DROP COLUMN "inflationPct", DROP COLUMN "inflationSource",
        DROP COLUMN "contributionCents", DROP COLUMN "contributionCadence",
        ADD COLUMN "projectionSettings" jsonb;
      ALTER TABLE "PT_capitalizations"
        DROP COLUMN "sourceKind", DROP COLUMN "sourceId",
        ADD COLUMN source jsonb;
      ALTER TABLE "MP_core_projects" DROP COLUMN tags, ADD COLUMN tags jsonb;
      ALTER TABLE "MP_tasks" DROP COLUMN tags, ADD COLUMN tags jsonb;
    `);
    await c.query(`
      INSERT INTO "PARAM_partitions" (user_id, revision, updated_at) VALUES ('', 1, '2026-11-01T00:00:00Z'), ('usr_1', 6, '2026-11-30T00:00:00Z');
      INSERT INTO "PARAM_store" (key, value) VALUES ('schemaVersion', '"socle-store/0.6"'), ('migrations', '[]');
      INSERT INTO "SY_users" (id, user_id, revision, data_id, kind, "userId", data_revision, label, "userType")
      VALUES ('usr_1', 'usr_1', 1, 'usr_1', 'user', 'usr_1', 1, 'Camille', 'individuel');
      INSERT INTO "MP_core_projects" (id, user_id, revision, data_id, kind, "userId", data_revision, title, tags)
      VALUES ('prj_1', 'usr_1', 1, 'prj_1', 'coreProject', 'usr_1', 1, 'Projet de vie', '["vie","prioritaire"]'::jsonb);
      INSERT INTO "MP_tasks" (id, user_id, revision, data_id, kind, "userId", data_revision, "projectId", title, status, tags)
      VALUES ('tsk_1', 'usr_1', 1, 'tsk_1', 'task', 'usr_1', 1, 'prj_1', 'Tâche test', 'todo', '["urgent"]'::jsonb);
      INSERT INTO "MB_budgets" (id, user_id, revision, data_id, kind, "userId", data_revision, role, name, "coreProjectId", "capsCents", "pendingCapRefs", "removedCapRefs", objectives)
      VALUES ('bud_1', 'usr_1', 2, 'bud_1', 'budget', 'usr_1', 2, 'life', 'Projet de vie', 'prj_1',
              '{"std:logement": 90000, "std:loisirs": 25000}'::jsonb,
              '["std:transport"]'::jsonb,
              '["std:sante"]'::jsonb,
              '{"savingsTargetCents": 40000, "surplus": {"targetCents": 180000, "periods": 6, "startKey": "2026-11"}}'::jsonb);
      INSERT INTO "PT_patrimoines" (id, user_id, revision, data_id, kind, "userId", data_revision, "coreProjectId", "horizonYears", "projectionSettings")
      VALUES ('pat_1', 'usr_1', 2, 'pat_1', 'patrimoine', 'usr_1', 2, 'prj_1', 10,
              '{"horizonYears": 12, "annualReturnPct": 4.5, "inflationPct": 2, "inflationSource": "BCE", "contributionCents": -15000, "contributionCadence": "monthly"}'::jsonb);
      INSERT INTO "CL_bpm_compositions" (id, user_id, revision, data_id, kind, "userId", data_revision, "budgetId", "patrimoineId", "coreProjectId")
      VALUES ('bpm_1', 'usr_1', 1, 'bpm_1', 'bpmComposition', 'usr_1', 1, 'bud_1', 'pat_1', 'prj_1');
      INSERT INTO "CL_cycle_links" (id, user_id, revision, data_id, kind, "userId", data_revision, "bpmCompositionId", state, "anchorDay", "closingPlan")
      VALUES ('cyc_1', 'usr_1', 2, 'cyc_1', 'cycleLink', 'usr_1', 2, 'bpm_1', 'active', 1,
              '{"periodKey": "2026-12", "defer": {"op_a": "2027-02"}, "carry": ["op_b"]}'::jsonb);
      INSERT INTO "CL_closures" (id, user_id, revision, data_id, kind, "userId", data_revision, "cycleLinkId", "budgetId", "patrimoineId", "capitalizationId", "periodKey", "periodLabel", "periodStart", "periodEnd", "resultCents", "stockBeforeCents", "sourceOperationIds", "capsCents", bilan, journey)
      VALUES ('clo_1', 'usr_1', 1, 'clo_1', 'closure', 'usr_1', 1, 'cyc_1', 'bud_1', 'pat_1', 'cap_1', '2026-11', 'Novembre 2026', '2026-11-01', '2026-11-30', 55000, 100000,
              '["op_a", "op_b"]'::jsonb,
              '{"std:logement": 88000}'::jsonb,
              '{"flows":{"receivedCents":250000,"spentCents":195000,"savingsTargetCents":40000},"patrimoine":{"capitalizedCents":55000,"projectsCents":12000,"withdrawnCents":3000,"stockAfterCents":155000},"projects":[{"fundingSource":"cycle","budgetId":"bud_p1","coreProjectId":"prj_p1","name":"Cuisine","paidCents":12000,"paymentCount":2,"allocationCents":100000,"allocationDate":"2026-11-05","allocatedInPeriod":true,"paidToDateCents":12000}]}'::jsonb,
              '{"deferred":[{"pointId":"op_x"},{"pointId":"op_y"}]}'::jsonb);
      INSERT INTO "PT_capitalizations" (id, user_id, revision, data_id, kind, "userId", data_revision, "patrimoineId", "amountCents", date, label, source)
      VALUES ('cap_1', 'usr_1', 1, 'cap_1', 'capitalization', 'usr_1', 1, 'pat_1', 55000, '2026-11-30', 'Résultat Novembre 2026', '{"kind":"closure","id":"clo_1"}'::jsonb);
      INSERT INTO "MQ_operations" (id, user_id, revision, data_id, kind, "userId", data_revision, "budgetId", direction, label, "amountCents", date, status, "carriedFrom", "carriedTo")
      VALUES
        ('op_a', 'usr_1', 1, 'op_a', 'operation', 'usr_1', 1, 'bud_1', 'charge', 'Reportée', 4500, '2026-12-01', 'planned',
         '{"lineId":"op_a","date":"2026-11-25","periodKey":"2026-11","toPeriodKey":"2026-12"}'::jsonb, NULL),
        ('op_b', 'usr_1', 1, 'op_b', 'operation', 'usr_1', 1, 'bud_1', 'charge', 'Écartée', 3000, '2026-11-28', 'cancelled',
         NULL, '{"periodKey":"2027-01","date":"2027-01-01"}'::jsonb);
    `);
  });

  // 1. Rechargement F5 → Normalisé : 0 garantie non validée, 0 perte, toutes les tables/colonnes remplies.
  const cr = await installer(neuve.url, { recharger: (client, plan) => rechargerDepuis(ancienne.url, client, plan) });
  assert.equal(cr.garantiesNonValidees, 0);
  assert.deepEqual(cr.recharge.laissees, []);
  assert.deepEqual(cr.recharge.normalisationJsonb, {
    budgetCaps: 4,
    budgetObjectives: 1,
    closureCaps: 1,
    closureProjects: 1,
    closureSnapshots: 1,
    closingDecisions: 2,
    operationsCarried: 2,
    patrimoineProjection: 1,
    capitalizationSources: 1,
  });

  await avecClient(neuve.url, async (c) => {
    const { rows: bcaps } = await c.query(`SELECT "costCenterRef", "capCents", state FROM "MB_budget_caps" ORDER BY "costCenterRef"`);
    assert.deepEqual(bcaps, [
      { costCenterRef: 'std:logement', capCents: '90000', state: 'active' },
      { costCenterRef: 'std:loisirs', capCents: '25000', state: 'active' },
      { costCenterRef: 'std:sante', capCents: null, state: 'removed' },
      { costCenterRef: 'std:transport', capCents: null, state: 'pending' },
    ]);

    const { rows: [b] } = await c.query(`SELECT "savingsTargetCents", "surplusTargetCents", "surplusPeriods", "surplusStartKey" FROM "MB_budgets" WHERE id = 'bud_1'`);
    assert.deepEqual(b, { savingsTargetCents: '40000', surplusTargetCents: '180000', surplusPeriods: 6, surplusStartKey: '2026-11' });

    const { rows: [clo] } = await c.query(`SELECT "capsFrozen", "bilanRecorded", "capitalizedCents", "projectsCents", "withdrawnCents", "receivedCents", "spentCents", "stockAfterCents", "deferredCount", "savingsTargetCents", "sourceOperationIds" FROM "CL_closures" WHERE id = 'clo_1'`);
    assert.deepEqual(clo, {
      capsFrozen: true, bilanRecorded: true, capitalizedCents: '55000', projectsCents: '12000', withdrawnCents: '3000',
      receivedCents: '250000', spentCents: '195000', stockAfterCents: '155000', deferredCount: 2, savingsTargetCents: '40000',
      sourceOperationIds: ['op_a', 'op_b'],
    });

    const { rows: clcps } = await c.query(`SELECT "costCenterRef", "capCents" FROM "CL_closure_caps"`);
    assert.deepEqual(clcps, [{ costCenterRef: 'std:logement', capCents: '88000' }]);

    const { rows: clprs } = await c.query(`SELECT rang, "fundingSource", "budgetId", name, "paidCents", "paymentCount", "allocationCents", "allocatedInPeriod", "paidToDateCents" FROM "CL_closure_projects"`);
    assert.deepEqual(clprs, [{ rang: 1, fundingSource: 'cycle', budgetId: 'bud_p1', name: 'Cuisine', paidCents: '12000', paymentCount: 2, allocationCents: '100000', allocatedInPeriod: true, paidToDateCents: '12000' }]);

    const { rows: cldcs } = await c.query(`SELECT "periodKey", "pointId", "targetPeriodKey", state FROM "CL_closing_decisions" ORDER BY "pointId"`);
    assert.deepEqual(cldcs, [
      { periodKey: '2026-12', pointId: 'op_a', targetPeriodKey: '2027-02', state: 'active' },
      { periodKey: '2026-12', pointId: 'op_b', targetPeriodKey: '2027-01', state: 'active' },
    ]);

    const { rows: ops } = await c.query(`SELECT id, "carriedFromLineId", "carriedFromPeriodKey", "carriedFromToPeriodKey", "carriedToPeriodKey" FROM "MQ_operations" ORDER BY id`);
    assert.deepEqual(ops, [
      { id: 'op_a', carriedFromLineId: 'op_a', carriedFromPeriodKey: '2026-11', carriedFromToPeriodKey: '2026-12', carriedToPeriodKey: null },
      { id: 'op_b', carriedFromLineId: null, carriedFromPeriodKey: null, carriedFromToPeriodKey: null, carriedToPeriodKey: '2027-01' },
    ]);

    const { rows: [pat] } = await c.query(`SELECT "horizonYears", "annualReturnPct", "inflationPct", "inflationSource", "contributionCents", "contributionCadence" FROM "PT_patrimoines" WHERE id = 'pat_1'`);
    assert.deepEqual(pat, { horizonYears: 12, annualReturnPct: '4.5', inflationPct: '2', inflationSource: 'BCE', contributionCents: '-15000', contributionCadence: 'monthly' });

    const { rows: [cap] } = await c.query(`SELECT "sourceKind", "sourceId" FROM "PT_capitalizations" WHERE id = 'cap_1'`);
    assert.deepEqual(cap, { sourceKind: 'closure', sourceId: 'clo_1' });

    const { rows: [prj] } = await c.query(`SELECT tags FROM "MP_core_projects" WHERE id = 'prj_1'`);
    assert.deepEqual(prj.tags, ['vie', 'prioritaire']);
    const { rows: [tsk] } = await c.query(`SELECT tags FROM "MP_tasks" WHERE id = 'tsk_1'`);
    assert.deepEqual(tsk.tags, ['urgent']);

    assert.deepEqual((await c.query('SELECT * FROM "VIEW_PARAM_orphelins"')).rows, []);
  });

  // 2. Le socle s'ouvre sur la base migrée et les façades reconstruisent les vues additives.
  const socle = await createSocle({ pgUrl: neuve.url, modules: SOCLE_MODULES });
  try {
    await socle.store.within(null, () => {
      const state = socle.stateOf(null);
      assert.deepEqual(socle.modules.budget.capsMapOf(state, 'bud_1'), { 'std:logement': 90000, 'std:loisirs': 25000 });
      assert.deepEqual(socle.modules.budget.objectivesOf(state, 'bud_1'), {
        savingsTargetCents: 40000,
        surplus: { targetCents: 180000, periods: 6, startKey: '2026-11' },
      });
      assert.equal(socle.modules.patrimoine.projectionSettingsOf(state, 'pat_1').contributionCents, -15000);
      assert.deepEqual(state.closures.clo_1.sourceOperationIds, ['op_a', 'op_b']);
      assert.deepEqual(state.coreProjects.prj_1.tags, ['vie', 'prioritaire']);
    });
  } finally {
    await socle.close();
  }

  // 3. Idempotence : un second rechargement (Normalisé → Normalisé) ne relance pas le backfill.
  const cr2 = await installer(seconde.url, { recharger: (client, plan) => rechargerDepuis(neuve.url, client, plan) });
  assert.equal(cr2.garantiesNonValidees, 0);
  assert.equal(cr2.recharge.normalisationJsonb, undefined, 'aucun backfill sur base déjà normalisée');
  assert.equal(cr2.recharge.tables.find((x) => x.table === 'MB_budget_caps').lignes, 4);
  assert.equal(cr2.recharge.tables.find((x) => x.table === 'CL_closing_decisions').lignes, 2);

  // 4. Garde-fou maintenu : une colonne inconnue portant une valeur bloque toujours le rechargement.
  await avecClient(neuve.url, async (c) => {
    await c.query('ALTER TABLE "CL_closures" ADD COLUMN "colonneInconnue" text');
    await c.query(`UPDATE "CL_closures" SET "colonneInconnue" = 'ne-pas-perdre' WHERE id = 'clo_1'`);
  });
  await assert.rejects(
    installer(bloquee.url, { recharger: (client, plan) => rechargerDepuis(neuve.url, client, plan) }),
    /CL_closures\.colonneInconnue porte 1 valeur/,
  );
});
