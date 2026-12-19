// Jalon F1 — Zone Financement (`FN_`), schéma normalisé PostgreSQL, contraintes natives (FK DEFERRABLE,
// index uniques partiels, CHECK, absence de borne basse sur budgetGaugeCents) et rechargement depuis une base
// antérieure à FN_.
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

test('FN_ F1 · contraintes natives PostgreSQL (FK composites multi-tenant DEFERRABLE, uniques partiels, jauge non bornée)', async (t) => {
  const essai = await ouvrirBaseEssai();
  t.after(() => essai.supprimer());

  await avecClient(essai.url, async (c) => {
    // 1. Toutes les garanties CHECK et FK sont présentes et validées dans VIEW_PARAM_garanties.
    const { rows: garanties } = await c.query('SELECT "table", garantie, validee FROM "VIEW_PARAM_garanties"');
    assert.deepEqual(garanties.filter((g) => !g.validee), [], '0 garantie non validée sur base vierge');
    const fks = garanties.filter((g) => g.garantie.startsWith('fk_')).map((g) => g.garantie).sort();
    assert.deepEqual(fks, [
      'fk_FN_envelope_overruns_envelopeId',
      'fk_FN_envelope_overruns_requestId',
      'fk_FN_envelope_requests_envelopeId',
      'fk_FN_envelope_requests_overrunId',
      'fk_FN_envelope_returns_envelopeId',
      'fk_MP_core_projects_envelopeId',
      'fk_MP_tasks_projectId',
    ]);

    // 2. Insertion valide : 2 utilisateurs, 1 enveloppe, 1 projet lié, 1 tâche avec jauge NÉGATIVE sans limite.
    await c.query(`
      INSERT INTO "FN_envelopes" (id, user_id, revision, data_id, kind, "userId", data_revision, "targetType", "fundingSource", "amountCents", "allocationDate", status)
      VALUES ('env_p1', 'usr_a', 1, 'env_p1', 'envelope', 'usr_a', 1, 'coreProject', 'cycle', 100000, '2026-11-01', 'active')
    `);
    await c.query(`
      INSERT INTO "MP_core_projects" (id, user_id, revision, data_id, kind, "userId", data_revision, title, "envelopeId", "envelopeAmountCents")
      VALUES ('prj_p1', 'usr_a', 1, 'prj_p1', 'coreProject', 'usr_a', 1, 'Projet 1', 'env_p1', 100000)
    `);
    await c.query(`
      INSERT INTO "MP_tasks" (id, user_id, revision, data_id, kind, "userId", data_revision, "projectId", title, status, "allocatedShareCents", "budgetGaugeCents", "effectiveSpentCents")
      VALUES ('tsk_1', 'usr_a', 1, 'tsk_1', 'task', 'usr_a', 1, 'prj_p1', 'Tâche 1', 'doing', 20000, -450000, 470000)
    `);
    const { rows: [t1] } = await c.query(`SELECT "allocatedShareCents", "budgetGaugeCents", "effectiveSpentCents" FROM "MP_tasks" WHERE id = 'tsk_1'`);
    assert.deepEqual(t1, { allocatedShareCents: '20000', budgetGaugeCents: '-450000', effectiveSpentCents: '470000' });

    // 3. allocatedShareCents et envelopeAmountCents refusent les négatifs (CHECK 23514).
    await assert.rejects(
      c.query(`UPDATE "MP_tasks" SET "allocatedShareCents" = -1 WHERE id = 'tsk_1'`),
      (err) => err.code === '23514' && err.constraint === 'g_MP_tasks_allocatedShareCents_positif',
    );
    await assert.rejects(
      c.query(`UPDATE "MP_core_projects" SET "envelopeAmountCents" = -10 WHERE id = 'prj_p1'`),
      (err) => err.code === '23514' && err.constraint === 'g_MP_core_projects_envelopeAmountCents_positif',
    );

    // 4. FK composite multi-tenant : interdit d'attacher l'enveloppe de usr_a à un projet de usr_b (23503 au COMMIT).
    await assert.rejects(
      c.query(`
        INSERT INTO "MP_core_projects" (id, user_id, revision, data_id, kind, "userId", data_revision, title, "envelopeId")
        VALUES ('prj_b', 'usr_b', 1, 'prj_b', 'coreProject', 'usr_b', 1, 'Cross-tenant', 'env_p1')
      `),
      (err) => err.code === '23503' && err.constraint === 'fk_MP_core_projects_envelopeId',
    );

    // 5. Index unique partiel MP_core_projects_envelopeId_uniq : une enveloppe = au plus 1 projet.
    await assert.rejects(
      c.query(`
        INSERT INTO "MP_core_projects" (id, user_id, revision, data_id, kind, "userId", data_revision, title, "envelopeId")
        VALUES ('prj_p2', 'usr_a', 1, 'prj_p2', 'coreProject', 'usr_a', 1, 'Doublon', 'env_p1')
      `),
      (err) => err.code === '23505' && err.constraint === 'MP_core_projects_envelopeId_uniq',
    );
    // Plusieurs projets sans enveloppe (NULL) restent permis.
    await c.query(`
      INSERT INTO "MP_core_projects" (id, user_id, revision, data_id, kind, "userId", data_revision, title)
      VALUES ('prj_n1', 'usr_a', 1, 'prj_n1', 'coreProject', 'usr_a', 1, 'Sans env 1'),
             ('prj_n2', 'usr_a', 1, 'prj_n2', 'coreProject', 'usr_a', 1, 'Sans env 2')
    `);

    // 6. FK croisée DEFERRABLE INITIALLY DEFERRED : demande ↔ dépassement créés dans la même transaction.
    await c.query('BEGIN');
    await c.query(`
      INSERT INTO "FN_envelope_requests" (id, user_id, revision, data_id, kind, "userId", data_revision, "envelopeId", "overrunId", "requesterType", "requesterId", "amountCents", status)
      VALUES ('fnr_1', 'usr_a', 1, 'fnr_1', 'envelopeRequest', 'usr_a', 1, 'env_p1', 'fno_1', 'task', 'tsk_1', 30000, 'awaiting-life')
    `);
    await c.query(`
      INSERT INTO "FN_envelope_overruns" (id, user_id, revision, data_id, kind, "userId", data_revision, "envelopeId", "requestId", "requesterType", "requesterId", "amountCents", status, reason)
      VALUES ('fno_1', 'usr_a', 1, 'fno_1', 'envelopeOverrun', 'usr_a', 1, 'env_p1', 'fnr_1', 'task', 'tsk_1', 10000, 'pending', 'ventilation')
    `);
    await c.query('COMMIT');

    // 7. Index uniques partiels métier : au plus 1 dépassement pending par enveloppe et 1 demande ouverte par demandeur.
    await assert.rejects(
      c.query(`
        INSERT INTO "FN_envelope_overruns" (id, user_id, revision, data_id, kind, "userId", data_revision, "envelopeId", "amountCents", status, reason)
        VALUES ('fno_2', 'usr_a', 1, 'fno_2', 'envelopeOverrun', 'usr_a', 1, 'env_p1', 5000, 'pending', 'reglement')
      `),
      (err) => err.code === '23505' && err.constraint === 'FN_envelope_overruns_pending_uniq',
    );
    await assert.rejects(
      c.query(`
        INSERT INTO "FN_envelope_requests" (id, user_id, revision, data_id, kind, "userId", data_revision, "envelopeId", "requesterType", "requesterId", "amountCents", status)
        VALUES ('fnr_2', 'usr_a', 1, 'fnr_2', 'envelopeRequest', 'usr_a', 1, 'env_p1', 'task', 'tsk_1', 10000, 'pending')
      `),
      (err) => err.code === '23505' && err.constraint === 'FN_envelope_requests_open_uniq',
    );
    // Plusieurs demandes clôturées (approved/refused) sur la même tâche sont autorisées.
    await c.query(`
      INSERT INTO "FN_envelope_requests" (id, user_id, revision, data_id, kind, "userId", data_revision, "envelopeId", "requesterType", "requesterId", "amountCents", status)
      VALUES ('fnr_h1', 'usr_a', 1, 'fnr_h1', 'envelopeRequest', 'usr_a', 1, 'env_p1', 'task', 'tsk_1', 5000, 'approved'),
             ('fnr_h2', 'usr_a', 1, 'fnr_h2', 'envelopeRequest', 'usr_a', 1, 'env_p1', 'task', 'tsk_1', 8000, 'approved')
    `);

    // 8. Retour unique par (envelopeId, sourceType, sourceId).
    await c.query(`
      INSERT INTO "FN_envelope_returns" (id, user_id, revision, data_id, kind, "userId", data_revision, "envelopeId", "sourceType", "sourceId", label, "amountCents", cadence)
      VALUES ('fnx_1', 'usr_a', 1, 'fnx_1', 'envelopeReturn', 'usr_a', 1, 'env_p1', 'task', 'tsk_1', 'Revente', 15000, 'once')
    `);
    await assert.rejects(
      c.query(`
        INSERT INTO "FN_envelope_returns" (id, user_id, revision, data_id, kind, "userId", data_revision, "envelopeId", "sourceType", "sourceId", label, "amountCents", cadence)
        VALUES ('fnx_2', 'usr_a', 1, 'fnx_2', 'envelopeReturn', 'usr_a', 1, 'env_p1', 'task', 'tsk_1', 'Doublon', 5000, 'once')
      `),
      (err) => err.code === '23505' && err.constraint === 'FN_envelope_returns_source_uniq',
    );

    const { rows: orphelins } = await c.query('SELECT * FROM "VIEW_PARAM_orphelins"');
    assert.deepEqual(orphelins, [], '0 lien orphelin');
  });
});

test('FN_ F1 · rechargerDepuis peuple FN_*, MP_core_projects et MP_tasks depuis une base antérieure, puis reste idempotent', async (t) => {
  // 1. Simule une base historique installée SANS le module financement (donc sans tables FN_* ni colonnes FN sur MP_*).
  const ancienne = await ouvrirBaseEssai({ installer: false });
  const neuve = await ouvrirBaseEssai({ installer: false });
  const seconde = await ouvrirBaseEssai({ installer: false });
  t.after(async () => {
    await Promise.allSettled([ancienne.supprimer(), neuve.supprimer(), seconde.supprimer()]);
  });

  const FN_KINDS = new Set(['envelope', 'envelopeOverrun', 'envelopeRequest', 'envelopeReturn']);
  const sansFinancement = SOCLE_MODULES
    .filter((m) => m.id !== 'financement')
    .map((m) => ({
      ...m,
      dependsOn: (m.dependsOn ?? []).filter((d) => d !== 'financement'),
      reads: (m.reads ?? []).filter((k) => !FN_KINDS.has(k)),
    }));
  await installer(ancienne.url, { modules: sansFinancement });

  // Retire les nouvelles colonnes MP_* de l'ancienne base pour reproduire fidèlement une base pré-F1.
  await avecClient(ancienne.url, async (c) => {
    await c.query(`
      ALTER TABLE "MP_core_projects" DROP COLUMN IF EXISTS "envelopeId", DROP COLUMN IF EXISTS "envelopeAmountCents";
      ALTER TABLE "MP_tasks" DROP COLUMN IF EXISTS "allocatedShareCents", DROP COLUMN IF EXISTS "budgetGaugeCents", DROP COLUMN IF EXISTS "effectiveSpentCents";
      DELETE FROM "PARAM_colonnes"
      WHERE (table_name = 'MP_core_projects' AND field_key IN ('envelopeId', 'envelopeAmountCents'))
         OR (table_name = 'MP_tasks' AND field_key IN ('allocatedShareCents', 'budgetGaugeCents', 'effectiveSpentCents'));
    `);
    await c.query(`
      INSERT INTO "PARAM_partitions" (user_id, revision, updated_at) VALUES ('', 1, '2026-11-01T00:00:00.000Z'), ('usr_1', 5, '2026-11-10T00:00:00.000Z');
      INSERT INTO "PARAM_store" (key, value) VALUES ('schemaVersion', '"socle-store/0.6"'), ('migrations', '[]');
      INSERT INTO "SY_users" (id, user_id, revision, data_id, kind, "userId", data_revision, label, "userType")
      VALUES ('usr_1', 'usr_1', 1, 'usr_1', 'user', 'usr_1', 1, 'Camille', 'individuel');

      -- 3 projets : 1 racine Projet de vie (ne reçoit PAS d'enveloppe), 1 projet financé, 1 projet autonome sans budget.
      INSERT INTO "MP_core_projects" (id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", title)
      VALUES
        ('prj_life', 'usr_1', 1, 'prj_life', 'coreProject', 'usr_1', 1, '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z', 'Projet de vie'),
        ('prj_fin',  'usr_1', 2, 'prj_fin',  'coreProject', 'usr_1', 2, '2026-11-02T00:00:00Z', '2026-11-05T00:00:00Z', 'Rénovation'),
        ('prj_solo', 'usr_1', 1, 'prj_solo', 'coreProject', 'usr_1', 1, '2026-11-03T00:00:00Z', '2026-11-03T00:00:00Z', 'Projet libre');

      INSERT INTO "MB_budgets" (id, user_id, revision, data_id, kind, "userId", data_revision, "createdAt", "updatedAt", role, name, "coreProjectId", "parentBudgetId", "allocationCents", "allocationDate", "fundingSource", "taskFundingRequired", "taskCostMode", "hourlyRateCents", essential, "taskSharesCents", "taskReturns")
      VALUES
        ('bud_life', 'usr_1', 1, 'bud_life', 'budget', 'usr_1', 1, '2026-11-01T00:00:00Z', '2026-11-01T00:00:00Z', 'life', 'Projet de vie', 'prj_life', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
        ('bud_fin',  'usr_1', 4, 'bud_fin',  'budget', 'usr_1', 4, '2026-11-02T00:00:00Z', '2026-11-08T00:00:00Z', 'standard', 'Rénovation', 'prj_fin', 'bud_life', 200000, '2026-11-02', 'cycle', true, 'time-spent', 3500, true,
         '{"tsk_a": 50000, "tsk_b": 30000}'::jsonb,
         '{"tsk_a": {"label": "Prime énergie", "amountCents": 40000, "cadence": "once", "entryId": null, "entryKind": null, "triggeredAt": null}}'::jsonb);

      -- 2 tâches : tsk_a dépense 750 € (jauge négative -250 € !), tsk_b dépense 100 € moins 25 € de remboursement = 75 € (jauge +225 €).
      INSERT INTO "MP_tasks" (id, user_id, revision, data_id, kind, "userId", data_revision, "projectId", title, status)
      VALUES
        ('tsk_a', 'usr_1', 2, 'tsk_a', 'task', 'usr_1', 2, 'prj_fin', 'Peinture', 'doing'),
        ('tsk_b', 'usr_1', 2, 'tsk_b', 'task', 'usr_1', 2, 'prj_fin', 'Outillage', 'doing');

      INSERT INTO "MQ_operations" (id, user_id, revision, data_id, kind, "userId", data_revision, "budgetId", "taskId", direction, label, "amountCents", "realizedAmountCents", date, "realizedDate", "accountingDate", status)
      VALUES
        ('op_1', 'usr_1', 3, 'op_1', 'operation', 'usr_1', 3, 'bud_fin', 'tsk_a', 'charge', 'Pots', 75000, 75000, '2026-11-04', '2026-11-04', '2026-11-04', 'realized'),
        ('op_2', 'usr_1', 3, 'op_2', 'operation', 'usr_1', 3, 'bud_fin', 'tsk_b', 'charge', 'Pinceaux', 10000, 10000, '2026-11-04', '2026-11-04', '2026-11-04', 'realized'),
        ('op_3', 'usr_1', 3, 'op_3', 'operation', 'usr_1', 3, 'bud_fin', 'tsk_b', 'income', 'Avoir', 2500, 2500, '2026-11-05', '2026-11-05', '2026-11-05', 'realized');

      INSERT INTO "MP_project_overruns" (id, user_id, revision, data_id, kind, "userId", data_revision, "budgetId", "taskId", "taskBudgetRequestId", "amountCents", status, reason, "requestedAt")
      VALUES ('ovr_1', 'usr_1', 4, 'ovr_1', 'projectOverrun', 'usr_1', 4, 'bud_fin', 'tsk_a', 'dmt_1', 25000, 'pending', 'ventilation', '2026-11-06');

      INSERT INTO "MP_task_budget_requests" (id, user_id, revision, data_id, kind, "userId", data_revision, "budgetId", "taskId", "overrunId", "amountCents", status, "requestedAt")
      VALUES ('dmt_1', 'usr_1', 4, 'dmt_1', 'taskBudgetRequest', 'usr_1', 4, 'bud_fin', 'tsk_a', 'ovr_1', 80000, 'awaiting-life', '2026-11-06');
    `);
  });

  // 2. Rechargement vers la base neuve (F1 complet) : peuplement déterministe + validation de toutes les contraintes.
  const cr = await installer(neuve.url, { recharger: (client, plan) => rechargerDepuis(ancienne.url, client, plan) });
  assert.equal(cr.garantiesNonValidees, 0, 'toutes les CHECK et FK validées après backfill');
  assert.deepEqual(cr.recharge.financement, {
    envelopes: 2,
    projectsLinked: 2,
    tasksUpdated: 2,
    overruns: 1,
    requests: 1,
    returns: 1,
  });

  await avecClient(neuve.url, async (c) => {
    const { rows: envs } = await c.query('SELECT id, "targetType", "funderId", "amountCents", "fundingSource", "taskCostMode", "hourlyRateCents", essential, status FROM "FN_envelopes" ORDER BY id');
    assert.deepEqual(envs, [
      { id: 'env_fin', targetType: 'coreProject', funderId: 'bud_life', amountCents: '200000', fundingSource: 'cycle', taskCostMode: 'time-spent', hourlyRateCents: '3500', essential: true, status: 'active' },
      { id: 'env_solo', targetType: 'coreProject', funderId: null, amountCents: null, fundingSource: 'cycle', taskCostMode: 'time-left', hourlyRateCents: null, essential: false, status: 'active' },
    ]);

    const { rows: projs } = await c.query('SELECT id, "envelopeId", "envelopeAmountCents" FROM "MP_core_projects" ORDER BY id');
    assert.deepEqual(projs, [
      { id: 'prj_fin', envelopeId: 'env_fin', envelopeAmountCents: '200000' },
      { id: 'prj_life', envelopeId: null, envelopeAmountCents: null },
      { id: 'prj_solo', envelopeId: 'env_solo', envelopeAmountCents: null },
    ]);

    const { rows: tasks } = await c.query('SELECT id, "allocatedShareCents", "effectiveSpentCents", "budgetGaugeCents" FROM "MP_tasks" ORDER BY id');
    assert.deepEqual(tasks, [
      { id: 'tsk_a', allocatedShareCents: '50000', effectiveSpentCents: '75000', budgetGaugeCents: '-25000' },
      { id: 'tsk_b', allocatedShareCents: '30000', effectiveSpentCents: '7500', budgetGaugeCents: '22500' },
    ]);

    const { rows: [ovr] } = await c.query('SELECT id, "envelopeId", "requestId", "requesterType", "requesterId", "amountCents", status, reason FROM "FN_envelope_overruns"');
    assert.deepEqual(ovr, { id: 'fno_1', envelopeId: 'env_fin', requestId: 'fnr_1', requesterType: 'task', requesterId: 'tsk_a', amountCents: '25000', status: 'pending', reason: 'ventilation' });

    const { rows: [req] } = await c.query('SELECT id, "envelopeId", "overrunId", "requesterType", "requesterId", "amountCents", status FROM "FN_envelope_requests"');
    assert.deepEqual(req, { id: 'fnr_1', envelopeId: 'env_fin', overrunId: 'fno_1', requesterType: 'task', requesterId: 'tsk_a', amountCents: '80000', status: 'awaiting-life' });

    const { rows: [ret] } = await c.query('SELECT "envelopeId", "sourceType", "sourceId", label, "amountCents", cadence FROM "FN_envelope_returns"');
    assert.deepEqual(ret, { envelopeId: 'env_fin', sourceType: 'task', sourceId: 'tsk_a', label: 'Prime énergie', amountCents: '40000', cadence: 'once' });

    assert.deepEqual((await c.query('SELECT * FROM "VIEW_PARAM_orphelins"')).rows, []);
  });

  // 3. Le socle s'ouvre sur la base rechargée et passe tous les contrôles d'intégrité Object Management.
  const socle = await createSocle({ pgUrl: neuve.url, modules: SOCLE_MODULES });
  try {
    await socle.store.within(null, () => {
      const state = socle.stateOf(null);
      const failed = socle.inspector.checks(state).filter((x) => x.result === 'failed' && x.module === 'object-management');
      assert.deepEqual(failed, [], 'aucun contrôle OM en échec après backfill FN_');
      assert.equal(Object.keys(state.envelopes).length, 2);
      assert.equal(state.coreProjects.prj_fin.envelopeId, 'env_fin');
      assert.equal(state.tasks.tsk_a.budgetGaugeCents, -25000);
    });
  } finally {
    await socle.close();
  }

  // 4. Idempotence : un second rechargement (F1 → F1) copie les tables FN_* à l'identique sans relancer le backfill.
  const cr2 = await installer(seconde.url, { recharger: (client, plan) => rechargerDepuis(neuve.url, client, plan) });
  assert.equal(cr2.garantiesNonValidees, 0);
  assert.equal(cr2.recharge.financement, undefined, 'pas de second backfill quand FN_envelopes existe déjà');
  assert.equal(cr2.recharge.tables.find((x) => x.table === 'FN_envelopes').lignes, 2);
});
