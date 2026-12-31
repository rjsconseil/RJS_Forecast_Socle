// Tests du Lot Fond F2 + F3 + DDL F5 :
// - F3a : SOCLE_M_RUNS_MODE ('all' / 'writes' / 'off') sans PG (mock pool) + contrat 4e arg avantLectures ;
// - F2  : SY_creation_requests hors UNION ALL + fenêtre bornée SOCLE_RECEIPT_WINDOW + store.receipt() O(1) intact ;
// - F2/F3a/F3b/F3c : M_PROC_clean_cache (lots + SY_creation_requests + préservation '*'),
//   M_PROC_archive_journal (lots), 2M_PROC_purger_journal (lots + index 2M_IDX_journal_at) ;
// - F3d : entretenir() (base-de-donnees/scripts/base.mjs) dry-run & exécution réelle ;
// - F5  : fillfactor = 85 + autovacuum agressif sur les tables soft-delete (PT_life_goals, MQ_operations, MB_recurrences).
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { apresLecture, enArrierePlan, mRunsMode } from '../../m_moteur/api/m_storage/m_screens.mjs';
import { receiptWindow } from '../../m_moteur/api/m_storage/m_sgbd.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { adresseDesEssais, ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { _2m_assemble, _2m_install } from '../../2m_moteur/2m_shell/2m_shell.mjs';
import { entretenir } from '../../base-de-donnees/scripts/base.mjs';
import { camille, key, operation } from './helpers.mjs';

function createMockRunsPool({ batchIssue = 'enregistre' } = {}) {
  const insertedRuns = [];
  const openBatchCalls = [];
  const client = {
    async query(sql, params) {
      const text = typeof sql === 'string' ? sql : sql?.text ?? '';
      if (text.includes('M_PROC_open_batches')) {
        const procs = params[2];
        openBatchCalls.push({ userId: params[0], day: params[1], procs, mode: params[3] });
        return {
          rows: [{
            procedures: procs,
            empreintes: procs.map(() => 'fp_mock'),
            issues: procs.map(() => batchIssue),
            durees: procs.map(() => 1.25),
          }],
        };
      }
      return { rows: [] };
    },
    release() {},
  };
  const pool = {
    async connect() { return client; },
    async query(sql, params) {
      const text = typeof sql === 'string' ? sql : sql?.text ?? '';
      if (text.includes('INSERT INTO "M_runs"')) {
        insertedRuns.push(...JSON.parse(params[0]));
      }
      return { rows: [] };
    },
  };
  return { pool, insertedRuns, openBatchCalls };
}

test('unit · F3a : SOCLE_M_RUNS_MODE (all / writes / off) et contrat 4e argument avantLectures', async () => {
  const prev = process.env.SOCLE_M_RUNS_MODE;
  try {
    delete process.env.SOCLE_M_RUNS_MODE;
    assert.equal(mRunsMode(), 'all');
    process.env.SOCLE_M_RUNS_MODE = 'invalid';
    assert.equal(mRunsMode(), 'all');

    // 1. Mode 'all' (défaut) : trace recalcule, enregistre ET reutilise.
    process.env.SOCLE_M_RUNS_MODE = 'all';
    assert.equal(mRunsMode(), 'all');
    const mockAll = createMockRunsPool({ batchIssue: 'enregistre' });
    const avantCtxs = [];
    const avant = [async (_c, userId, day, ctx) => { avantCtxs.push({ userId, day, ctx }); }];
    apresLecture(mockAll.pool, 'usr_1', '2026-12-30', [
      { procedure: 'PROC_CL_periodes', lectures: ['periodes'], mode: 'total', issue: 'recalcule', empreinte: 'e1', dureeMs: 2.5, lignes: 4 },
      { procedure: 'PROC_MB_echeances', lectures: ['echeances'], mode: 'total', issue: 'reutilise', empreinte: 'e2', dureeMs: 0.4, lignes: 10 },
    ], avant);
    await Promise.allSettled([...enArrierePlan]);
    assert.equal(mockAll.openBatchCalls.length, 1);
    assert.deepEqual(mockAll.insertedRuns.map((r) => `${r.procedure}:${r.mode}:${r.issue}`), [
      'PROC_CL_periodes:total:recalcule',
      'PROC_MB_echeances:total:reutilise',
      'PROC_CL_periodes:enregistrer:enregistre',
    ]);
    assert.equal(avantCtxs.length, 1);
    assert.deepEqual(avantCtxs[0].ctx, {
      noms: ['periodes'],
      aLire: ['periodes'],
      procedures: ['PROC_CL_periodes'],
      phase: 'enregistrer',
    });

    // 2. Mode 'writes' : ignore reutilise et deja_enregistre ; trace recalcule et enregistre.
    process.env.SOCLE_M_RUNS_MODE = 'writes';
    assert.equal(mRunsMode(), 'writes');
    const mockWritesHit = createMockRunsPool();
    apresLecture(mockWritesHit.pool, 'usr_1', '2026-12-30', [
      { procedure: 'PROC_MB_echeances', lectures: ['echeances'], mode: 'total', issue: 'reutilise', empreinte: 'e2', dureeMs: 0.3, lignes: 10 },
    ]);
    assert.equal(enArrierePlan.size, 0, 'un hit pur en mode writes ne doit même pas lancer de draineur');
    assert.deepEqual(mockWritesHit.insertedRuns, []);

    const mockWritesCalc = createMockRunsPool({ batchIssue: 'enregistre' });
    apresLecture(mockWritesCalc.pool, 'usr_1', '2026-12-30', [
      { procedure: 'PROC_CL_periodes', lectures: ['periodes'], mode: 'total', issue: 'recalcule', empreinte: 'e1', dureeMs: 2.1, lignes: 4 },
      { procedure: 'PROC_MB_echeances', lectures: ['echeances'], mode: 'total', issue: 'reutilise', empreinte: 'e2', dureeMs: 0.3, lignes: 10 },
    ]);
    await Promise.allSettled([...enArrierePlan]);
    assert.equal(mockWritesCalc.openBatchCalls.length, 1);
    assert.deepEqual(mockWritesCalc.insertedRuns.map((r) => `${r.procedure}:${r.issue}`), [
      'PROC_CL_periodes:recalcule',
      'PROC_CL_periodes:enregistre',
    ]);

    const mockWritesDeja = createMockRunsPool({ batchIssue: 'deja_enregistre' });
    apresLecture(mockWritesDeja.pool, 'usr_1', '2026-12-30', [
      { procedure: 'PROC_CL_periodes', lectures: ['periodes'], mode: 'total', issue: 'recalcule', empreinte: 'e1', dureeMs: 1.9, lignes: 4 },
    ]);
    await Promise.allSettled([...enArrierePlan]);
    assert.deepEqual(mockWritesDeja.insertedRuns.map((r) => r.issue), ['recalcule']);

    // 3. Mode 'off' : zéro écriture dans M_runs, mais l'enregistrement asynchrone aEnregistrer continue normalement !
    process.env.SOCLE_M_RUNS_MODE = 'off';
    assert.equal(mRunsMode(), 'off');
    const mockOff = createMockRunsPool({ batchIssue: 'enregistre' });
    apresLecture(mockOff.pool, 'usr_1', '2026-12-30', [
      { procedure: 'PROC_CL_periodes', lectures: ['periodes'], mode: 'total', issue: 'recalcule', empreinte: 'e1', dureeMs: 1.5, lignes: 4 },
      { procedure: 'PROC_MB_echeances', lectures: ['echeances'], mode: 'total', issue: 'reutilise', empreinte: 'e2', dureeMs: 0.2, lignes: 10 },
    ]);
    await Promise.allSettled([...enArrierePlan]);
    assert.equal(mockOff.openBatchCalls.length, 1, 'en mode off, le cache SQL reste matérialisé en arrière-plan');
    assert.deepEqual(mockOff.insertedRuns, [], 'en mode off, aucune ligne n’est écrite dans M_runs');
  } finally {
    if (prev === undefined) delete process.env.SOCLE_M_RUNS_MODE;
    else process.env.SOCLE_M_RUNS_MODE = prev;
  }
});

test('unit · F2 : receiptWindow() borne la fenêtre dynamiquement (>= 0, défaut 20)', () => {
  const prev = process.env.SOCLE_RECEIPT_WINDOW;
  try {
    delete process.env.SOCLE_RECEIPT_WINDOW;
    assert.equal(receiptWindow(), 20);
    process.env.SOCLE_RECEIPT_WINDOW = '5';
    assert.equal(receiptWindow(), 5);
    process.env.SOCLE_RECEIPT_WINDOW = '0';
    assert.equal(receiptWindow(), 0);
    process.env.SOCLE_RECEIPT_WINDOW = '-4';
    assert.equal(receiptWindow(), 20);
    process.env.SOCLE_RECEIPT_WINDOW = 'invalide';
    assert.equal(receiptWindow(), 20);
  } finally {
    if (prev === undefined) delete process.env.SOCLE_RECEIPT_WINDOW;
    else process.env.SOCLE_RECEIPT_WINDOW = prev;
  }
});

test('pg · F2 + F4a + F5 : SY_creation_requests hors UNION ALL, fenêtre bornée, store.receipt() O(1), contrat avantLectures et DDL F5', async () => {
  const prevWin = process.env.SOCLE_RECEIPT_WINDOW;
  const essai = await ouvrirBaseEssai({ frais: true });
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  try {
    await socle.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Test F2' });
    const { ctx } = await camille(socle);
    const { engine } = socle.store;

    // Espionne le 4e argument de contexte sur avantLectures (contrat F4a).
    const phases = [];
    engine.avantLectures.push(async (_c, _u, _d, info) => { phases.push(info); });

    const reqKeys = [];
    const firstInput = {
      requestKey: key('f2-op-0'),
      direction: 'charge',
      label: 'Opération 0',
      amount: 10,
      date: '2026-11-01',
      status: 'realized',
      costCenterRef: 'std:divers',
    };
    const firstRes = await socle.store.within(ctx.userId, () => socle.modules.budget.createOperation(ctx, firstInput));
    reqKeys.push(firstInput.requestKey);
    for (let i = 1; i <= 5; i += 1) {
      const rk = key(`f2-op-${i}`);
      reqKeys.push(rk);
      await socle.store.within(ctx.userId, () => operation(socle, ctx, {
        requestKey: rk,
        direction: 'charge',
        amount: 10 + i,
        date: '2026-11-01',
      }));
    }
    assert.ok(phases.some((p) => p && p.phase === 'commit' && 'aLire' in p), 'commit() passe le contexte F4a à avantLectures');

    // Espionne les requêtes SQL de readPartition(userId) avec SOCLE_RECEIPT_WINDOW=3.
    await Promise.allSettled([...enArrierePlan]);
    process.env.SOCLE_RECEIPT_WINDOW = '3';
    const seenSql = [];
    const origConnect = engine.pool.connect.bind(engine.pool);
    engine.pool.connect = async (...args) => {
      const client = await origConnect(...args);
      const origQuery = client.query.bind(client);
      client.query = (sql, ...rest) => {
        const text = typeof sql === 'string' ? sql : sql?.text;
        if (text) seenSql.push(text);
        return origQuery(sql, ...rest);
      };
      return client;
    };
    let part3;
    try {
      part3 = await engine.readPartition(ctx.userId);
    } finally {
      engine.pool.connect = origConnect;
    }
    const unionSql = seenSql.find((s) => s.includes('UNION ALL'));
    assert.ok(unionSql, 'UNION ALL exécuté pour les tables métier utilisateur');
    assert.ok(!/SY_creation_requests/i.test(unionSql), 'SY_creation_requests doit être exclu du UNION ALL');
    assert.ok(seenSql.some((s) => /SY_creation_requests/i.test(s) && /ORDER BY t\.ord DESC LIMIT \$2/i.test(s)), 'requête bornée O(1) sur SY_creation_requests');
    assert.deepEqual(Object.keys(part3.collections.creationRequests), reqKeys.slice(-3));

    // Fenêtre 0 : zéro reçu chargé en RAM, mais store.receipt() O(1) et l'idempotence restent 100 % intacts !
    process.env.SOCLE_RECEIPT_WINDOW = '0';
    const part0 = await engine.readPartition(ctx.userId);
    assert.deepEqual(part0.collections.creationRequests, {});

    const oldest = await socle.store.receipt(firstInput.requestKey);
    assert.ok(oldest, 'store.receipt() retrouve un reçu hors fenêtre RAM par PK O(1)');
    assert.equal(oldest.requestKey, firstInput.requestKey);

    const replay = await socle.store.within(ctx.userId, () => socle.modules.budget.createOperation(ctx, firstInput));
    assert.equal(replay.replayed, true);
    assert.equal(replay.operation?.id ?? replay.operationId, firstRes.operation?.id ?? firstRes.operationId);

    // findAll('creationRequests') charge l'intégralité sans troncature.
    const allReceipts = await engine.findAll('creationRequests');
    assert.ok(allReceipts.length >= 6, `tous les reçus sont lus sans troncature (${allReceipts.length})`);

    // Vérification des DDL F2 / F3b / F5 sur le schéma fraîchement installé.
    const { rows: idxs } = await engine.pool.query(
      `SELECT tablename, indexname FROM pg_indexes
       WHERE schemaname = current_schema()
         AND indexname IN ('M_journal_at', 'SY_creation_requests_completedAt')`,
    );
    const idxSet = new Set(idxs.map((r) => r.indexname));
    assert.ok(idxSet.has('M_journal_at'), 'index M_journal_at créé');
    assert.ok(idxSet.has('SY_creation_requests_completedAt'), 'index partiel SY_creation_requests_completedAt créé');

    const { rows: relopts } = await engine.pool.query(
      `SELECT c.relname, c.reloptions
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = current_schema()
         AND c.relname IN ('SY_creation_requests', 'PT_life_goals', 'MQ_operations', 'MB_recurrences')`,
    );
    const optMap = new Map(relopts.map((r) => [r.relname, r.reloptions ?? []]));
    assert.ok(optMap.get('SY_creation_requests')?.includes('autovacuum_vacuum_scale_factor=0.02'));
    for (const tbl of ['PT_life_goals', 'MQ_operations', 'MB_recurrences']) {
      const opts = optMap.get(tbl) ?? [];
      assert.ok(opts.includes('fillfactor=85'), `${tbl} doit avoir fillfactor=85 (reçu: ${opts})`);
      assert.ok(opts.includes('autovacuum_vacuum_scale_factor=0.02'), `${tbl} doit avoir autovacuum 2 %`);
    }
  } finally {
    if (prevWin === undefined) delete process.env.SOCLE_RECEIPT_WINDOW;
    else process.env.SOCLE_RECEIPT_WINDOW = prevWin;
    await socle.close();
    await essai.supprimer();
  }
});

test('pg · F2 + F3a + F3b + F3d : M_PROC_clean_cache par lots (M_runs + SY_creation_requests + sentinelle *), M_PROC_archive_journal par lots et entretenir()', async () => {
  const essai = await ouvrirBaseEssai({ frais: true });
  const client = new pg.Client({ connectionString: essai.url });
  await client.connect();
  try {
    // 1. Prépare 7 M_runs anciens + 2 récents, 5 SY_creation_requests expirés + 2 récents + 1 NULL,
    //    et des lignes sentinelles '*' + fantômes dans M_fingerprints et CL_res_periodes.
    for (let i = 0; i < 7; i += 1) {
      await client.query(
        `INSERT INTO "M_runs" (procedure, user_id, mode, issue, "lanceLe", "dureeMs", lignes)
         VALUES ('PROC_CL_periodes', 'usr_x', 'total', 'recalcule', now() - interval '15 days', 1.2, 3)`,
      );
    }
    for (let i = 0; i < 2; i += 1) {
      await client.query(
        `INSERT INTO "M_runs" (procedure, user_id, mode, issue, "lanceLe", "dureeMs", lignes)
         VALUES ('PROC_CL_periodes', 'usr_x', 'total', 'recalcule', now() - interval '1 day', 1.2, 3)`,
      );
    }
    for (let i = 0; i < 5; i += 1) {
      await client.query(
        `INSERT INTO "SY_creation_requests" (id, user_id, revision, "requestKey", command, fingerprint, status, "createdObjects", result, "completedAt")
         VALUES ($1, 'usr_x', 1, $1, 'createOp', 'fp', 'completed', '[]'::jsonb, '{}'::jsonb, now() - interval '12 days')`,
        [`rk_old_${i}`],
      );
    }
    for (let i = 0; i < 2; i += 1) {
      await client.query(
        `INSERT INTO "SY_creation_requests" (id, user_id, revision, "requestKey", command, fingerprint, status, "createdObjects", result, "completedAt")
         VALUES ($1, 'usr_x', 1, $1, 'createOp', 'fp', 'completed', '[]'::jsonb, '{}'::jsonb, now() - interval '1 day')`,
        [`rk_new_${i}`],
      );
    }
    await client.query(
      `INSERT INTO "SY_creation_requests" (id, user_id, revision, "requestKey", command, fingerprint, status, "createdObjects", result, "completedAt")
       VALUES ('rk_null', 'usr_x', 1, 'rk_null', 'createOp', 'fp', 'completed', '[]'::jsonb, '{}'::jsonb, NULL)`,
    );
    await client.query(
      `INSERT INTO "M_fingerprints" (procedure, user_id, parametres, "empreinteEntrees", "empreinteResultat", lignes) VALUES
        ('PROC_CL_periodes', '*', 'jour=2026-12-20', 'g', 'g', 0),
        ('PROC_CL_periodes', 'usr_fantome', 'jour=2026-12-20', 'f', 'f', 0)`,
    );
    await client.query(
      `INSERT INTO "CL_res_periodes" (user_id, id, "cycleLinkId", "periodKey", "periodStart", "periodEnd", rank, opened, "current") VALUES
        ('*', 'global@2026-12', 'global', '2026-12', '2026-12-01', '2026-12-31', 0, true, true),
        ('usr_fantome', 'fantome@2026-12', 'fantome', '2026-12', '2026-12-01', '2026-12-31', 0, true, true)`,
    );

    // Exécution par lots de 2.
    const { rows: [clean] } = await client.query('CALL "M_PROC_clean_cache"(7, NULL, NULL, 7, 2, NULL)');
    assert.equal(Number(clean.lancements_supprimes), 7);
    assert.equal(Number(clean.recus_supprimes), 5);
    assert.ok(Number(clean.orphelins_supprimes) >= 2);

    assert.equal((await client.query('SELECT count(*)::int AS n FROM "M_runs"')).rows[0].n, 2);
    assert.equal((await client.query('SELECT count(*)::int AS n FROM "SY_creation_requests"')).rows[0].n, 3);
    assert.equal((await client.query(`SELECT count(*)::int AS n FROM "M_fingerprints" WHERE user_id = '*'`)).rows[0].n, 1, 'sentinelle * préservée dans M_fingerprints');
    assert.equal((await client.query(`SELECT count(*)::int AS n FROM "CL_res_periodes" WHERE user_id = '*'`)).rows[0].n, 1, 'sentinelle * préservée dans CL_res_periodes');

    // Rétro-compatibilité stricte de l'appel à 3 arguments.
    const { rows: [compat] } = await client.query('CALL "M_PROC_clean_cache"(30, NULL, NULL)');
    assert.equal(Number(compat.lancements_supprimes), 0);

    // 2. M_PROC_archive_journal par lots (p_lot = 2) + rétro-compatibilité 3 arguments.
    const iso = (daysAgo) => new Date(Date.now() - daysAgo * 86400 * 1000).toISOString();
    for (let i = 0; i < 5; i += 1) {
      await client.query(`INSERT INTO "M_journal" (at, command, user_id, outcome) VALUES ($1, $2, 'u1', 'committed')`, [iso(45 + i), `old.${i}`]);
    }
    for (let i = 0; i < 2; i += 1) {
      await client.query(`INSERT INTO "M_journal" (at, command, user_id, outcome) VALUES ($1, $2, 'u1', 'committed')`, [iso(2 + i), `new.${i}`]);
    }
    const { rows: [dry] } = await client.query('CALL "M_PROC_archive_journal"(30, true, NULL, 2)');
    assert.equal(Number(dry.supprimees), 5);
    assert.equal((await client.query('SELECT count(*)::int AS n FROM "M_journal"')).rows[0].n, 7);

    const { rows: [arch] } = await client.query('CALL "M_PROC_archive_journal"(30, false, NULL, 2)');
    assert.equal(Number(arch.supprimees), 5);
    assert.equal((await client.query('SELECT count(*)::int AS n FROM "M_journal"')).rows[0].n, 2);

    const { rows: [archCompat] } = await client.query('CALL "M_PROC_archive_journal"(30, false, NULL)');
    assert.equal(Number(archCompat.supprimees), 0);

    // 3. Commande unifiée entretenir() : dry-run puis purge réelle.
    await client.query(
      `INSERT INTO "M_runs" (procedure, user_id, mode, issue, "lanceLe", "dureeMs", lignes)
       VALUES ('PROC_CL_periodes', 'usr_x', 'total', 'recalcule', now() - interval '20 days', 1.0, 1)`,
    );
    await client.query(
      `INSERT INTO "SY_creation_requests" (id, user_id, revision, "requestKey", command, fingerprint, status, "createdObjects", result, "completedAt")
       VALUES ('rk_ent_old', 'usr_x', 1, 'rk_ent_old', 'createOp', 'fp', 'completed', '[]'::jsonb, '{}'::jsonb, now() - interval '20 days')`,
    );
    await client.query(`INSERT INTO "M_journal" (at, command, user_id, outcome) VALUES ($1, 'ent.old', 'u1', 'committed')`, [iso(60)]);

    const { rows: [{ sch }] } = await client.query('SELECT current_schema() AS sch');
    const bilanDry = await entretenir(essai.url, { retentionRuns: 7, retentionRecus: 7, retentionJournal: 30, lot: 2, dryRun: true });
    assert.equal(bilanDry.dryRun, true);
    assert.equal(bilanDry.schemas[sch].lancementsSupprimes, 1);
    assert.equal(bilanDry.schemas[sch].recusSupprimes, 1);
    assert.equal(bilanDry.schemas[sch].journalSupprimees, 1);

    const bilanReel = await entretenir(essai.url, { retentionRuns: 7, retentionRecus: 7, retentionJournal: 30, lot: 2, dryRun: false });
    assert.equal(bilanReel.dryRun, false);
    assert.equal(bilanReel.schemas[sch].lancementsSupprimes, 1);
    assert.equal(bilanReel.schemas[sch].recusSupprimes, 1);
    assert.equal(bilanReel.schemas[sch].journalSupprimees, 1);
  } finally {
    await client.end();
    await essai.supprimer();
  }
});

test('pg · F3c : 2M_PROC_purger_journal par lots, index 2M_IDX_journal_at et rétro-compatibilité 2 arguments', async () => {
  const schema = `essai_2iam_f3c_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const client = new pg.Client({ connectionString: adresseDesEssais() });
  await client.connect();
  try {
    await _2m_install(client, { assembly: _2m_assemble(), schema });

    const { rows: idxs } = await client.query(
      `SELECT indexname FROM pg_indexes WHERE schemaname = $1 AND tablename = '2M_journal'`,
      [schema],
    );
    assert.ok(idxs.some((r) => r.indexname === '2M_IDX_journal_at'), 'index 2M_IDX_journal_at créé');

    for (let i = 0; i < 5; i += 1) {
      await client.query(
        `INSERT INTO "${schema}"."2M_journal" (scope_id, at, action) VALUES ('sc1', now() - interval '45 days', 'act.old')`,
      );
    }
    for (let i = 0; i < 2; i += 1) {
      await client.query(
        `INSERT INTO "${schema}"."2M_journal" (scope_id, at, action) VALUES ('sc1', now() - interval '2 days', 'act.new')`,
      );
    }

    // Purge par lots bornés (p_lot = 2) + resynchronisation 2M_journal_stats.
    const { rows: [res] } = await client.query(`CALL "${schema}"."2M_PROC_purger_journal"(30, NULL, 2)`);
    assert.equal(Number(res.p_deleted), 5);

    const { rows: [cnt] } = await client.query(`SELECT count(*)::int AS n FROM "${schema}"."2M_journal"`);
    assert.equal(cnt.n, 2);
    const { rows: [stats] } = await client.query(`SELECT coalesce(sum(total), 0)::int AS total FROM "${schema}"."2M_journal_stats"`);
    assert.equal(stats.total, 2, '2M_journal_stats resynchronisé exactement après purge par lots');

    // Rétro-compatibilité stricte de l'appel à 2 arguments.
    const { rows: [compat] } = await client.query(`CALL "${schema}"."2M_PROC_purger_journal"(30, NULL)`);
    assert.equal(Number(compat.p_deleted), 0);
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`).catch(() => {});
    await client.end();
  }
});
