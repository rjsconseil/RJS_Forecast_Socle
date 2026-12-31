// Normalisation des derniers JSONB structurés :
// - tables dédiées MB_budget_caps, CL_closure_caps, CL_closure_projects, CL_closing_decisions (FK DEFERRABLE, uniques, CHECK)
// - colonnes scalaires typées (MB_budgets, CL_closures, MQ_operations, PT_patrimoines, PT_capitalizations)
// - tableaux natifs text[] (CL_closures.sourceOperationIds, MP_core_projects.tags, MP_tasks.tags)
// - rechargement sans perte depuis une base F5 pré-normalisation + idempotence + garde-fou colonne inconnue.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { rechargerDepuis } from '../../base-de-donnees/installation/recharger.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';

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
    const { rows: garanties } = await c.query('SELECT "table", garantie, validee FROM "M_VIEW_guarantees"');
    assert.deepEqual(garanties.filter((g) => !g.validee), [], '0 garantie non validée');
    const fks = new Set(garanties.map((g) => g.garantie));
    for (const fk of [
      'fk_M_budget_caps_budgetId',
      'fk_M_closing_decisions_cycleLinkId',
    ]) assert.ok(fks.has(fk), `${fk} présente`);

    // 2. Colonnes text[] natives sur M_closures, MP_core_projects et MP_tasks.
    const { rows: arrayCols } = await c.query(`
      SELECT table_name, column_name, data_type, udt_name
      FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND ((table_name = 'M_closures' AND column_name = 'sourceOperationIds')
          OR (table_name = 'MP_core_projects' AND column_name = 'tags')
          OR (table_name = 'MP_tasks' AND column_name = 'tags'))
      ORDER BY table_name
    `);
    assert.deepEqual(
      arrayCols.map((r) => [r.table_name, r.column_name, r.udt_name]),
      [
        ['MP_core_projects', 'tags', '_text'],
        ['MP_tasks', 'tags', '_text'],
        ['M_closures', 'sourceOperationIds', '_text'],
      ],
    );

    // 3. Colonnes mortes supprimées : absentes de la base fraîche.
    const { rows: deadCols } = await c.query(`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND (
          (table_name = 'MB_budgets' AND column_name IN ('capsCents', 'pendingCapRefs', 'removedCapRefs', 'objectives', 'targetSavingsCents'))
          OR (table_name = 'M_closures' AND column_name IN ('capsCents', 'summary', 'highlights', 'targetSavingsCents'))
          OR (table_name = 'M_cycle_links' AND column_name = 'closingPlan')
          OR (table_name = 'MQ_operations' AND column_name IN ('carriedFrom', 'carriedTo', 'announcedPeriodKey', 'expectedAmountCents'))
          OR (table_name = 'PT_patrimoines' AND column_name IN ('projectionSettings', 'annualYieldPercent', 'annualInflationPercent', 'openingStockKnown'))
          OR (table_name = 'PT_capitalizations' AND column_name = 'source')
        )
    `);
    assert.deepEqual(deadCols, [], '0 ancienne colonne JSONB ou colonne morte');

    // 4. Données valides : budget + plafond + clôture + instantané figé M_snapshots/M_snapshot_items + décision + patrimoine à contribution négative.
    await c.query(`
      INSERT INTO "MB_budgets" (id, user_id, revision, role, name, "savingsTargetCents", "surplusTargetCents", "surplusPeriods", "surplusStartKey")
      VALUES ('bud_1', 'usr_a', 1, 'life', 'Projet de vie', 50000, 120000, 6, '2026-11');
      INSERT INTO "M_budget_caps" (id, user_id, revision, "budgetId", "costCenterRef", "capCents", state)
      VALUES ('bcap_1', 'usr_a', 1, 'bud_1', 'std:logement', 85000, 'active');
      INSERT INTO "M_cycle_links" (id, user_id, revision, state)
      VALUES ('cyc_1', 'usr_a', 1, 'active');
      INSERT INTO "M_closures" (id, user_id, revision, "cycleLinkId", "periodKey", "capsFrozen", "bilanRecorded", "sourceOperationIds")
      VALUES ('clo_1', 'usr_a', 1, 'cyc_1', '2026-11', true, true, ARRAY['op_1', 'op_2']);
      CALL "M_PROC_freeze_snapshot"('clo_1', 'usr_a', 'closure', 'clo_1', '{"periodKey":"2026-11"}'::jsonb,
        '[{"kind":"cap","item_key":"std:logement","rang":1,"payload":{"capCents":85000}},{"kind":"project","item_key":"1:bud_p1","rang":1,"payload":{"fundingSource":"cycle","budgetId":"bud_p1","name":"Travaux","paidCents":12000,"paymentCount":2,"allocatedInPeriod":false,"paidToDateCents":12000}}]'::jsonb);
      INSERT INTO "M_closing_decisions" (id, user_id, revision, "cycleLinkId", "periodKey", "pointId", "targetPeriodKey", state)
      VALUES ('cldc_1', 'usr_a', 1, 'cyc_1', '2026-11', 'op_9', '2026-12', 'active');
      INSERT INTO "PT_patrimoines" (id, user_id, revision, "horizonYears", "contributionCents", "contributionCadence")
      VALUES ('pat_1', 'usr_a', 1, 15, -25000, 'monthly');
    `);
    const { rows: [pat] } = await c.query(`SELECT "contributionCents" FROM "PT_patrimoines" WHERE id = 'pat_1'`);
    assert.equal(pat.contributionCents, '-25000', 'contributionCents autorise les retraits négatifs');

    // 5. Unicité composite (23505) sur les tables normalisées + instantanés.
    await assert.rejects(
      c.query(`INSERT INTO "M_budget_caps" (id, user_id, revision, "budgetId", "costCenterRef", "capCents", state) VALUES ('bcap_dup', 'usr_a', 1, 'bud_1', 'std:logement', 90000, 'active')`),
      (err) => err.code === '23505' && err.constraint === 'M_budget_caps_budget_ref_uniq',
    );
    await assert.rejects(
      c.query(`INSERT INTO "M_snapshot_items" (snapshot_id, user_id, kind, item_key, rang, payload) VALUES ('clo_1', 'usr_a', 'cap', 'std:logement', 1, '{"capCents":90000}'::jsonb)`),
      (err) => err.code === '23505',
    );
    await assert.rejects(
      c.query(`INSERT INTO "M_closing_decisions" (id, user_id, revision, "cycleLinkId", "periodKey", "pointId", "targetPeriodKey", state) VALUES ('cldc_dup', 'usr_a', 1, 'cyc_1', '2026-11', 'op_9', '2027-01', 'active')`),
      (err) => err.code === '23505' && err.constraint === 'M_closing_decisions_link_period_point_uniq',
    );

    // 6. FK composites multi-tenant (23503) : interdit de pointer un parent d'un autre user.
    await assert.rejects(
      c.query(`INSERT INTO "M_budget_caps" (id, user_id, revision, "budgetId", "costCenterRef", "capCents", state) VALUES ('bcap_x', 'usr_b', 1, 'bud_1', 'std:logement', 50000, 'active')`),
      (err) => err.code === '23503' && err.constraint === 'fk_M_budget_caps_budgetId',
    );
    await assert.rejects(
      c.query(`INSERT INTO "M_closing_decisions" (id, user_id, revision, "cycleLinkId", "periodKey", "pointId", "targetPeriodKey", state) VALUES ('cldc_x', 'usr_b', 1, 'cyc_1', '2026-11', 'op_9', '2026-12', 'active')`),
      (err) => err.code === '23503' && err.constraint === 'fk_M_closing_decisions_cycleLinkId',
    );

    // 7. CHECK sur les listes fermées et montants positifs (23514).
    await assert.rejects(
      c.query(`UPDATE "M_budget_caps" SET state = 'inconnu' WHERE id = 'bcap_1'`),
      (err) => err.code === '23514' && err.constraint === 'g_M_budget_caps_state_liste',
    );
    await assert.rejects(
      c.query(`UPDATE "M_closing_decisions" SET state = 'defer' WHERE id = 'cldc_1'`),
      (err) => err.code === '23514' && err.constraint === 'g_M_closing_decisions_state_liste',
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
      DROP VIEW IF EXISTS "M_EXT_0_points" CASCADE;
      DROP TABLE "M_budget_caps", "M_closing_decisions" CASCADE;
      ALTER TABLE "MB_budgets"
        DROP COLUMN "savingsTargetCents", DROP COLUMN "surplusTargetCents", DROP COLUMN "surplusPeriods", DROP COLUMN "surplusStartKey",
        ADD COLUMN "capsCents" jsonb, ADD COLUMN "pendingCapRefs" jsonb, ADD COLUMN "removedCapRefs" jsonb, ADD COLUMN objectives jsonb;
      ALTER TABLE "M_closures"
        DROP COLUMN "capsFrozen", DROP COLUMN "bilanRecorded", DROP COLUMN "capitalizedCents",
        DROP COLUMN "receivedCents", DROP COLUMN "spentCents", DROP COLUMN "deferredCount",
        DROP COLUMN "sourceOperationIds",
        ADD COLUMN "patrimoineId" text,
        ADD COLUMN "capitalizationId" text,
        ADD COLUMN "sourceOperationIds" jsonb,
        ADD COLUMN "stockBeforeCents" bigint,
        ADD COLUMN "capsCents" jsonb,
        ADD COLUMN bilan jsonb,
        ADD COLUMN journey jsonb;
      ALTER TABLE "M_cycle_links" ADD COLUMN "bpmCompositionId" text, ADD COLUMN "closingPlan" jsonb;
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
      INSERT INTO \"M_partitions\" (user_id, revision, updated_at) VALUES ('', 1, '2026-11-01T00:00:00Z'), ('usr_1', 6, '2026-11-30T00:00:00Z');
      INSERT INTO \"M_store\" (key, value) VALUES ('schemaVersion', '"socle-store/0.6"'), ('migrations', '[]');
      INSERT INTO "SY_users" (id, user_id, revision, label, "userType")
      VALUES ('usr_1', 'usr_1', 1, 'Camille', 'individuel');
      INSERT INTO "MP_core_projects" (id, user_id, revision, title, tags)
      VALUES ('prj_1', 'usr_1', 1, 'Projet de vie', '["vie","prioritaire"]'::jsonb);
      INSERT INTO "MP_tasks" (id, user_id, revision, "projectId", title, status, tags)
      VALUES ('tsk_1', 'usr_1', 1, 'prj_1', 'Tâche test', 'todo', '["urgent"]'::jsonb);
      INSERT INTO "MB_budgets" (id, user_id, revision, role, name, "coreProjectId", "capsCents", "pendingCapRefs", "removedCapRefs", objectives)
      VALUES ('bud_1', 'usr_1', 2, 'life', 'Projet de vie', 'prj_1',
              '{"std:logement": 90000, "std:loisirs": 25000}'::jsonb,
              '["std:transport"]'::jsonb,
              '["std:sante"]'::jsonb,
              '{"savingsTargetCents": 40000, "surplus": {"targetCents": 180000, "periods": 6, "startKey": "2026-11"}}'::jsonb);
      INSERT INTO "PT_patrimoines" (id, user_id, revision, "coreProjectId", "horizonYears", "projectionSettings")
      VALUES ('pat_1', 'usr_1', 2, 'prj_1', 10,
              '{"horizonYears": 12, "annualReturnPct": 4.5, "inflationPct": 2, "inflationSource": "BCE", "contributionCents": -15000, "contributionCadence": "monthly"}'::jsonb);
      INSERT INTO "CL_bpm_compositions" (id, user_id, revision, "budgetId", "patrimoineId", "coreProjectId")
      VALUES ('bpm_1', 'usr_1', 1, 'bud_1', 'pat_1', 'prj_1');
      INSERT INTO "M_cycle_links" (id, user_id, revision, "bpmCompositionId", state, "anchorDay", "closingPlan")
      VALUES ('cyc_1', 'usr_1', 2, 'bpm_1', 'active', 1,
              '{"periodKey": "2026-12", "defer": {"op_a": "2027-02"}, "carry": ["op_b"]}'::jsonb);
      INSERT INTO "M_closures" (id, user_id, revision, "cycleLinkId", "budgetId", "patrimoineId", "capitalizationId", "periodKey", "periodLabel", "periodStart", "periodEnd", "resultCents", "stockBeforeCents", "sourceOperationIds", "capsCents", bilan, journey)
      VALUES ('clo_1', 'usr_1', 1, 'cyc_1', 'bud_1', 'pat_1', 'cap_1', '2026-11', 'Novembre 2026', '2026-11-01', '2026-11-30', 55000, 100000,
              '["op_a", "op_b"]'::jsonb,
              '{"std:logement": 88000}'::jsonb,
              '{"flows":{"receivedCents":250000,"spentCents":195000,"savingsTargetCents":40000},"patrimoine":{"capitalizedCents":55000,"projectsCents":12000,"withdrawnCents":3000,"stockAfterCents":155000},"projects":[{"fundingSource":"cycle","budgetId":"bud_p1","coreProjectId":"prj_p1","name":"Cuisine","paidCents":12000,"paymentCount":2,"allocationCents":100000,"allocationDate":"2026-11-05","allocatedInPeriod":true,"paidToDateCents":12000}]}'::jsonb,
              '{"deferred":[{"pointId":"op_x"},{"pointId":"op_y"}]}'::jsonb);
      INSERT INTO "PT_capitalizations" (id, user_id, revision, "patrimoineId", "amountCents", date, label, source)
      VALUES ('cap_1', 'usr_1', 1, 'pat_1', 55000, '2026-11-30', 'Résultat Novembre 2026', '{"kind":"closure","id":"clo_1"}'::jsonb);
      INSERT INTO "MQ_operations" (id, user_id, revision, "budgetId", direction, label, "amountCents", date, status, "carriedFrom", "carriedTo")
      VALUES
        ('op_a', 'usr_1', 1, 'bud_1', 'charge', 'Reportée', 4500, '2026-12-01', 'planned',
         '{"lineId":"op_a","date":"2026-11-25","periodKey":"2026-11","toPeriodKey":"2026-12"}'::jsonb, NULL),
        ('op_b', 'usr_1', 1, 'bud_1', 'charge', 'Écartée', 3000, '2026-11-28', 'cancelled',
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
    closurePayloads: 1,
    closureSnapshots: 1,
    cycleLinksBudget: 1,
    closingDecisions: 2,
    operationsCarried: 2,
    patrimoineProjection: 1,
    capitalizationSources: 1,
  });

  await avecClient(neuve.url, async (c) => {
    const { rows: bcaps } = await c.query(`SELECT "costCenterRef", "capCents", state FROM "M_budget_caps" ORDER BY "costCenterRef"`);
    assert.deepEqual(bcaps, [
      { costCenterRef: 'std:logement', capCents: '90000', state: 'active' },
      { costCenterRef: 'std:loisirs', capCents: '25000', state: 'active' },
      { costCenterRef: 'std:sante', capCents: null, state: 'removed' },
      { costCenterRef: 'std:transport', capCents: null, state: 'pending' },
    ]);

    const { rows: [b] } = await c.query(`SELECT "savingsTargetCents", "surplusTargetCents", "surplusPeriods", "surplusStartKey" FROM "MB_budgets" WHERE id = 'bud_1'`);
    assert.deepEqual(b, { savingsTargetCents: '40000', surplusTargetCents: '180000', surplusPeriods: 6, surplusStartKey: '2026-11' });

    const { rows: [clLink] } = await c.query(`SELECT "budgetId" FROM "M_cycle_links" WHERE id = 'cyc_1'`);
    assert.equal(clLink.budgetId, 'bud_1', 'M_cycle_links.budgetId migré depuis bpmCompositionId');

    const { rows: [clo] } = await c.query(`SELECT "capsFrozen", "bilanRecorded", "capitalizedCents", "receivedCents", "spentCents", "deferredCount", "savingsTargetCents", "sourceOperationIds" FROM "M_closures" WHERE id = 'clo_1'`);
    assert.deepEqual(clo, {
      capsFrozen: true, bilanRecorded: true, capitalizedCents: '55000',
      receivedCents: '250000', spentCents: '195000', deferredCount: 2, savingsTargetCents: '40000',
      sourceOperationIds: ['op_a', 'op_b'],
    });
    const { rows: [snap] } = await c.query(`SELECT payload FROM "M_snapshots" WHERE id = 'clo_1'`);
    assert.equal(snap.payload.stockBeforeCents, 100000);
    assert.equal(snap.payload.stockAfterCents, 155000);
    assert.equal(snap.payload.projectsCents, 12000);
    assert.equal(snap.payload.withdrawnCents, 3000);
    assert.equal(snap.payload.bilan.flows.receivedCents, 250000);
    assert.equal(snap.payload.journey.deferred.length, 2);

    const { rows: clcps } = await c.query(`SELECT item_key AS "costCenterRef", (payload ->> 'capCents') AS "capCents" FROM "M_snapshot_items" WHERE snapshot_id = 'clo_1' AND kind = 'cap'`);
    assert.deepEqual(clcps, [{ costCenterRef: 'std:logement', capCents: '88000' }]);

    const { rows: clprs } = await c.query(`SELECT rang, payload ->> 'fundingSource' AS "fundingSource", payload ->> 'budgetId' AS "budgetId", payload ->> 'name' AS name, (payload ->> 'paidCents') AS "paidCents", (payload ->> 'paymentCount')::int AS "paymentCount", (payload ->> 'allocationCents') AS "allocationCents", (payload ->> 'allocatedInPeriod')::boolean AS "allocatedInPeriod", (payload ->> 'paidToDateCents') AS "paidToDateCents" FROM "M_snapshot_items" WHERE snapshot_id = 'clo_1' AND kind = 'project'`);
    assert.deepEqual(clprs, [{ rang: 1, fundingSource: 'cycle', budgetId: 'bud_p1', name: 'Cuisine', paidCents: '12000', paymentCount: 2, allocationCents: '100000', allocatedInPeriod: true, paidToDateCents: '12000' }]);

    const { rows: cldcs } = await c.query(`SELECT "periodKey", "pointId", "targetPeriodKey", state FROM "M_closing_decisions" ORDER BY "pointId"`);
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

    assert.deepEqual((await c.query('SELECT * FROM "M_VIEW_orphans"')).rows, []);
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
  assert.equal(cr2.recharge.tables.find((x) => x.table === 'M_budget_caps').lignes, 4);
  assert.equal(cr2.recharge.tables.find((x) => x.table === 'M_closing_decisions').lignes, 2);

  // 4. Garde-fou maintenu : une colonne inconnue portant une valeur bloque toujours le rechargement.
  await avecClient(neuve.url, async (c) => {
    await c.query('ALTER TABLE "M_closures" ADD COLUMN "colonneInconnue" text');
    await c.query(`UPDATE "M_closures" SET "colonneInconnue" = 'ne-pas-perdre' WHERE id = 'clo_1'`);
  });
  await assert.rejects(
    installer(bloquee.url, { recharger: (client, plan) => rechargerDepuis(neuve.url, client, plan) }),
    /M_closures\.colonneInconnue porte 1 valeur/,
  );
});

test('V3-L2 · répétition générale de migration V2 (M_closures 35 cols + bpmCompositionId + FN_abandons) → V3-L2 sans perte', async (t) => {
  const v2 = await ouvrirBaseEssai({ installer: false });
  const v3 = await ouvrirBaseEssai({ installer: false });
  t.after(async () => { await Promise.allSettled([v2.supprimer(), v3.supprimer()]); });

  // Simule une base V2 vivante (état exact de `main` avant V3-L2) :
  //   - M_cycle_links avec bpmCompositionId rempli et budgetId NULL ;
  //   - M_closures avec les 9 colonnes retirées (calculation, figures, bilan, journey, stockBefore/After, projects/withdrawn, projectChargesCents) ;
  //   - M_snapshots déjà présent avec payload minimal { cycleLinkId, periodKey, resultCents } + M_snapshot_items ;
  //   - table de détail historique FN_abandons (au lieu de M_envelope_abandonments).
  await installer(v2.url);
  await avecClient(v2.url, async (c) => {
    await c.query(`
      ALTER TABLE "M_cycle_links" ADD COLUMN "bpmCompositionId" text, ADD COLUMN "patrimoineId" text, ADD COLUMN "cycleId" text;
      ALTER TABLE "M_closures"
        ADD COLUMN "patrimoineId" text, ADD COLUMN "capitalizationId" text,
        ADD COLUMN "stockBeforeCents" bigint, ADD COLUMN "stockAfterCents" bigint,
        ADD COLUMN "projectsCents" bigint, ADD COLUMN "withdrawnCents" bigint, ADD COLUMN "projectChargesCents" bigint,
        ADD COLUMN calculation jsonb, ADD COLUMN figures jsonb, ADD COLUMN bilan jsonb, ADD COLUMN journey jsonb;
      ALTER TABLE "M_envelope_abandonments" RENAME TO "FN_abandons";
      INSERT INTO "M_partitions" (user_id, revision, updated_at) VALUES ('', 1, '2026-12-01T00:00:00Z'), ('usr_v2', 4, '2026-12-01T00:00:00Z');
      INSERT INTO "M_store" (key, value) VALUES ('schemaVersion', '"socle-store/0.6"'), ('migrations', '[]');
      INSERT INTO "SY_users" (id, user_id, revision, label, "userType") VALUES ('usr_v2', 'usr_v2', 1, 'Roosevelt', 'individuel');
      INSERT INTO "MP_core_projects" (id, user_id, revision, title) VALUES ('prj_v2', 'usr_v2', 1, 'Projet de vie');
      INSERT INTO "MB_budgets" (id, user_id, revision, role, name, "coreProjectId") VALUES ('bud_v2', 'usr_v2', 1, 'life', 'Projet de vie', 'prj_v2');
      INSERT INTO "PT_patrimoines" (id, user_id, revision, "coreProjectId", "principalBudgetId", "openingStockCents") VALUES ('pat_v2', 'usr_v2', 1, 'prj_v2', 'bud_v2', 100000);
      INSERT INTO "CL_bpm_compositions" (id, user_id, revision, "budgetId", "patrimoineId", "coreProjectId") VALUES ('bpm_v2', 'usr_v2', 1, 'bud_v2', 'pat_v2', 'prj_v2');
      INSERT INTO "M_cycle_links" (id, user_id, revision, "bpmCompositionId", "budgetId", state, frequency, "anchorDay", "startDate")
      VALUES ('cyc_v2', 'usr_v2', 1, 'bpm_v2', NULL, 'active', 'monthly', 1, '2026-10-01');
      INSERT INTO "PT_capitalizations" (id, user_id, revision, "patrimoineId", "amountCents", date, label, "sourceKind", "sourceId")
      VALUES ('cap_v2', 'usr_v2', 1, 'pat_v2', 42000, '2026-10-31', 'Résultat Octobre 2026', 'closure', 'clo_v2');
      INSERT INTO "M_closures" (
        id, user_id, revision, "cycleLinkId", "budgetId", "patrimoineId", "capitalizationId",
        "periodKey", "periodLabel", "periodStart", "periodEnd", "resultCents",
        "capsFrozen", "bilanRecorded", "capitalizedCents", "receivedCents", "spentCents", "deferredCount",
        "stockBeforeCents", "stockAfterCents", "projectsCents", "withdrawnCents",
        calculation, figures, bilan, journey
      ) VALUES (
        'clo_v2', 'usr_v2', 1, 'cyc_v2', 'bud_v2', 'pat_v2', 'cap_v2',
        '2026-10', 'Octobre 2026', '2026-10-01', '2026-10-31', 42000,
        true, true, 42000, 200000, 158000, 1,
        100000, 142000, 15000, 5000,
        '{"formula":"bpm.revenus - bpm.charges"}'::jsonb,
        '{"bpm.resultatPeriode":{"value":420,"formula":"bpm.revenus - bpm.charges"}}'::jsonb,
        '{"flows":{"receivedCents":200000,"spentCents":158000},"patrimoine":{"capitalizedCents":42000,"projectsCents":15000,"withdrawnCents":5000,"stockAfterCents":142000}}'::jsonb,
        '{"deferred":[{"pointId":"op_1"}],"finalizedAt":"2026-11-01"}'::jsonb
      );
      INSERT INTO "M_snapshots" (id, user_id, scope, entity_id, payload)
      VALUES ('clo_v2', 'usr_v2', 'closure', 'clo_v2', '{"cycleLinkId":"cyc_v2","periodKey":"2026-10","resultCents":42000}'::jsonb);
      INSERT INTO "M_snapshot_items" (snapshot_id, user_id, kind, item_key, rang, payload)
      VALUES ('clo_v2', 'usr_v2', 'cap', 'std:logement', 1, '{"capCents":80000}'::jsonb);
      INSERT INTO "M_envelopes" (id, user_id, revision, "targetType", "fundingSource", "amountCents", "allocationDate", status, "abandonedAt")
      VALUES ('env_v2', 'usr_v2', 2, 'coreProject', 'cycle', 50000, '2026-10-01', 'abandoned', '2026-10-20');
      INSERT INTO "FN_abandons" (parent_id, regime, "allocationBeforeCents", "allocationAfterCents", "releasedCents", nuls)
      VALUES ('env_v2', true, 50000, 10000, 40000, ARRAY[]::text[]);
    `);
  });

  const cr = await installer(v3.url, { recharger: (client, plan) => rechargerDepuis(v2.url, client, plan) });
  assert.equal(cr.garantiesNonValidees, 0);
  assert.deepEqual(cr.recharge.laissees, []);
  assert.equal(cr.recharge.tablesRenommees?.FN_abandons, 'M_envelope_abandonments');
  assert.equal(cr.recharge.normalisationJsonb?.cycleLinksBudget, 1);
  assert.equal(cr.recharge.normalisationJsonb?.closurePayloads, 1);

  const socle = await createSocle({ pgUrl: v3.url, modules: SOCLE_MODULES });
  try {
    await socle.store.within('usr_v2', () => {
      const st = socle.stateOf({ userId: 'usr_v2' });
      assert.equal(st.cycleLinks.cyc_v2.budgetId, 'bud_v2');
      assert.equal(st.envelopes.env_v2.abandonment.releasedCents, 40000);
      assert.equal(st.closures.clo_v2.bilan, undefined);
      const snap = st.m_snapshots.clo_v2.payload;
      assert.equal(snap.calculation.formula, 'bpm.revenus - bpm.charges');
      assert.equal(snap.figures['bpm.resultatPeriode'].value, 420);
      assert.equal(snap.bilan.flows.receivedCents, 200000);
      assert.equal(snap.journey.finalizedAt, '2026-11-01');
      assert.equal(snap.stockBeforeCents, 100000);
      assert.equal(snap.stockAfterCents, 142000);
      assert.equal(snap.projectsCents, 15000);
      assert.equal(snap.withdrawnCents, 5000);
      // Lecture BPM end-to-end sur la base migrée (bilan figé + figures figées dans M_snapshots)
      const fig = socle.modules['mon-projet-de-vie'].figure({ userId: 'usr_v2' }, 'bpm.resultatPeriode', { periodKey: '2026-10' });
      assert.equal(fig.recorded, true);
      assert.equal(fig.value, 420);
      const detail = socle.modules['mon-projet-de-vie'].bilans.detail({ userId: 'usr_v2' }, '2026-10').bilan;
      assert.equal(detail.source, 'enregistré');
      assert.equal(detail.flows.receivedCents, 200000);
    });
  } finally {
    await socle.close();
  }
});
