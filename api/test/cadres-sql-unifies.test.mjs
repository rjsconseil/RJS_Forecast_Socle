import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
import { key, makeSocle, makeUser, sqlEssai } from './helpers.mjs';

test('Cadres SQL unifiés (S3b) · présence des cadres uniques et disparition des cadres jumeaux dupliqués', async () => {
  const { pgUrl } = await makeSocle();
  const rows = await sqlEssai(pgUrl, `SELECT nom, fichier FROM \"M_sql_objects\" WHERE sorte = 'fonction'`);
  const parNom = new Map(rows.map((r) => [r.nom, r.fichier]));

  // Cadres uniques attendus
  assert.equal(parNom.get('FUNC_CL_cle_rang'), '07-cycles.sql');
  assert.equal(parNom.get('FUNC_CL_liaisons_cadre'), '07-cycles.sql');
  assert.equal(parNom.get('FUNC_CL_cadre_periodes'), '07-cycles.sql');
  assert.equal(parNom.get('FUNC_MB_poste_standard'), '11-budget.sql');
  assert.equal(parNom.get('FUNC_MB_postes_profil'), '11-budget.sql');
  assert.equal(parNom.get('FUNC_MB_nature_charge'), '11-budget.sql');
  assert.equal(parNom.get('FUNC_MB_statut_echeance'), '11-budget.sql');
  assert.equal(parNom.get('FUNC_MB_budgets_cycle'), '11-budget.sql');
  assert.equal(parNom.get('FUNC_MB_lignes_reglees'), '11-budget.sql');
  assert.equal(parNom.get('FUNC_MB_lignes_prevues_cadre'), '11-budget.sql');

  // Anciens cadres jumeaux supprimés (remplacés par les cadres uniques)
  for (const supprime of ['FUNC_CL_periodes_bilans', 'FUNC_CL_vie_cadre', 'FUNC_MB_lignes_prevues', 'FUNC_CL_lignes_cloture']) {
    assert.equal(parNom.has(supprime), false, `${supprime} ne doit plus exister (remplacé par le cadre unique)`);
  }
});

test('Réglages lus une fois par requête · le poste et la nature d’une ligne ne relisent aucun réglage', async () => {
  const { pgUrl } = await makeSocle();

  // IMMUTABLE : PostgreSQL garantit qu'elles ne dépendent que de leurs paramètres. Relire un réglage à chaque ligne
  // faisait passer une écriture de 69 à 169 ms avec 300 mouvements dans le mois.
  const pures = await sqlEssai(pgUrl, `
    SELECT p.proname AS nom, p.provolatile AS volatilite FROM pg_proc p
    WHERE p.pronamespace = current_schema()::regnamespace AND p.proname IN ('FUNC_MB_poste_standard', 'FUNC_MB_nature_charge')
    ORDER BY p.proname`);
  assert.deepEqual(pures, [{ nom: 'FUNC_MB_nature_charge', volatilite: 'i' }, { nom: 'FUNC_MB_poste_standard', volatilite: 'i' }]);

  // Clé en double : le premier libellé gagne. Libellé manquant ou clé absente : « (retiré) ». Réglage changé dans une
  // transaction annulée : la base d'essai est reprise par les autres tests.
  const client = new pg.Client({ connectionString: pgUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`UPDATE "M_settings" SET origine = $1::jsonb WHERE cle = 'budget.centresStandards'`,
      [JSON.stringify([{ key: 'a', label: 'Premier' }, { key: 'a', label: 'Second' }, { key: 'b' }, { label: 'Sans clé' }])]);
    await client.query(`DELETE FROM "REG_parameters" WHERE key = 'budget.centresStandards'`);
    const { rows: [l] } = await client.query(`
      SELECT "FUNC_MB_poste_standard"('a', r.x) AS a, "FUNC_MB_poste_standard"('b', r.x) AS b,
             "FUNC_MB_poste_standard"('c', r.x) AS c, "FUNC_MB_poste_standard"(NULL, r.x) AS nul
      FROM (SELECT "FUNC_MB_libelles_standards"() AS x) r`);
    assert.deepEqual(l, { a: 'Premier', b: 'b (retiré)', c: 'c (retiré)', nul: 'null (retiré)' });
  } finally {
    await client.query('ROLLBACK');
    await client.end();
  }

  const [n] = await sqlEssai(pgUrl, `
    SELECT "FUNC_MB_nature_charge"('charge', 'std:x', false, true, '["std:x"]') AS indispensable,
           "FUNC_MB_nature_charge"('charge', NULL, false, true, '["std:x"]') AS courante,
           "FUNC_MB_nature_charge"('charge', 'std:x', true, true, '["std:x"]') AS projet,
           "FUNC_MB_nature_charge"('income', 'std:x', false, true, '["std:x"]') AS entree`);
  assert.deepEqual(n, { indispensable: 'indispensable', courante: 'courante', projet: 'projet', entree: null });
});

test('Cadres SQL unifiés (S3b) · FUNC_CL_cadre_periodes (limites), FUNC_MB_statut_echeance et FUNC_MB_lignes_prevues_cadre (3 portées)', async () => {
  const { socle, pgUrl } = await makeSocle();

  // 1. Statuts d'échéance (fonction pure IMMUTABLE)
  const [statuts] = await sqlEssai(pgUrl, `
    SELECT
      "FUNC_MB_statut_echeance"(true,  '2026-10-01'::date, '2026-11-15'::date, true)  AS s_settled,
      "FUNC_MB_statut_echeance"(false, '2026-10-01'::date, '2026-11-15'::date, true)  AS s_unrealized,
      "FUNC_MB_statut_echeance"(false, '2026-11-10'::date, '2026-11-15'::date, false) AS s_late,
      "FUNC_MB_statut_echeance"(false, '2026-11-15'::date, '2026-11-15'::date, false) AS s_due,
      "FUNC_MB_statut_echeance"(false, '2026-11-20'::date, '2026-11-15'::date, false) AS s_pending
  `);
  assert.deepEqual(statuts, {
    s_settled: 'settled',
    s_unrealized: 'unrealized',
    s_late: 'late',
    s_due: 'due',
    s_pending: 'pending',
  });

  // 2. Utilisateur avec cycle de 15 périodes + projet financé sur cycle + projet financé sur patrimoine
  const { ctx } = await makeUser(socle, {
    label: 'Test Cadres SQL',
    openingStock: 10000,
    anchorDay: 1,
    cycleStartDate: '2025-10-01',
  });
  const uid = ctx.userId;
  const jour = '2026-12-15';

  const toutes = await sqlEssai(pgUrl, `SELECT "periodKey", rank, courante FROM "FUNC_CL_cadre_periodes"($1, $2::date, NULL) ORDER BY rank`, [uid, jour]);
  const douze = await sqlEssai(pgUrl, `SELECT "periodKey", rank FROM "FUNC_CL_cadre_periodes"($1, $2::date, 12) ORDER BY rank`, [uid, jour]);
  assert.equal(toutes.length, 15);
  assert.equal(douze.length, 12);
  assert.deepEqual(douze.map((r) => r.periodKey), toutes.slice(-12).map((r) => r.periodKey));
  assert.equal(toutes.at(-1).courante, true);

  // 3. Portées 'vie', 'cloture' et 'cycle' de FUNC_MB_lignes_prevues_cadre
  const [lien] = await sqlEssai(pgUrl, `SELECT "cycleLinkId", vie FROM "FUNC_CL_liaisons_cadre"($1, $2::date)`, [uid, jour]);
  await socle.modules.budget.createOperation(ctx, {
    requestKey: key('op-vie'),
    budgetId: lien.vie,
    status: 'planned',
    direction: 'charge',
    label: 'Loyer',
    amount: 900,
    date: '2026-12-10',
    costCenterRef: 'std:logement',
  });

  const projCycle = await socle.modules['mon-projet-de-vie'].setupProject(ctx, {
    requestKey: key('proj-cycle'),
    mode: 'branch',
    project: { name: 'Projet Cycle' },
    tasks: [{ title: 'T1' }],
  });
  await socle.modules.budget.funding.allocate(ctx, projCycle.budgetId, {
    requestKey: key('alloc-cycle'),
    expectedRevision: 1,
    amount: 500,
    date: '2026-12-01',
    fundingSource: 'cycle',
  });
  await socle.modules.budget.createOperation(ctx, {
    requestKey: key('op-cycle'),
    budgetId: projCycle.budgetId,
    taskId: projCycle.taskIds[0],
    status: 'planned',
    direction: 'charge',
    label: 'Achat cycle',
    amount: 100,
    date: '2026-12-12',
    costCenterRef: 'std:divers',
  });

  const projPat = await socle.modules['mon-projet-de-vie'].setupProject(ctx, {
    requestKey: key('proj-pat'),
    mode: 'branch',
    project: { name: 'Projet Patrimoine' },
    tasks: [{ title: 'T2' }],
  });
  await socle.modules.budget.funding.allocate(ctx, projPat.budgetId, {
    requestKey: key('alloc-pat'),
    expectedRevision: 1,
    amount: 800,
    date: '2026-12-01',
    fundingSource: 'patrimoine',
  });
  await socle.modules.budget.createOperation(ctx, {
    requestKey: key('op-pat'),
    budgetId: projPat.budgetId,
    taskId: projPat.taskIds[0],
    status: 'planned',
    direction: 'charge',
    label: 'Achat patrimoine',
    amount: 250,
    date: '2026-12-13',
    costCenterRef: 'std:divers',
  });

  const lire = (portee) => sqlEssai(
    pgUrl,
    `SELECT label, projet, status, nature FROM "FUNC_MB_lignes_prevues_cadre"($1, $2, $3, '2026-12-01'::date, '2026-12-31'::date, $4::date, $5) ORDER BY label`,
    [uid, lien.vie, lien.cycleLinkId, jour, portee],
  );

  const lVie = await lire('vie');
  const lCloture = await lire('cloture');
  const lCycle = await lire('cycle');

  assert.deepEqual(lVie.map((r) => r.label), ['Loyer']);
  assert.deepEqual(lCloture.map((r) => r.label), ['Achat cycle', 'Loyer']);
  assert.deepEqual(lCycle.map((r) => r.label), ['Achat cycle', 'Achat patrimoine', 'Loyer']);
  assert.equal(lCycle.find((r) => r.label === 'Loyer').status, 'late');
  assert.ok(['indispensable', 'courante'].includes(lCycle.find((r) => r.label === 'Loyer').nature));
  assert.equal(lCycle.find((r) => r.label === 'Achat cycle').nature, null);
});
