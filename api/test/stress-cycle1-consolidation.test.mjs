// Consolidation du premier cycle de montée en charge (1,5 million de profils) : ce que ses 26 fichiers changent, prouvé sur
// PostgreSQL. Chaque essai vise un défaut trouvé pendant la relecture ou un mécanisme nouveau livré sans essai.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import test from 'node:test';
import pg from 'pg';
import { _2m_assemble, _2m_createEngine, _2m_install } from '../../2m_moteur/2m_shell/2m_shell.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { createBiChubRouter } from '../../scripts/dispatcheur-bi-chub.mjs';
import { httpIdentitySource, sqlIdentitySource } from '../../shared/exploitation/identity-directory.mjs';
import { validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { makeSocle } from './helpers.mjs';

const listen = (server) => new Promise((done) => { server.listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${server.address().port}`)); });

test('SSO · vingt premiers accès simultanés du même profil : un seul le crée, aucun n’est refusé', async (t) => {
  const { socle } = await makeSocle();
  t.after(() => socle.close());
  const id = `usr_${randomBytes(8).toString('hex')}`;
  const results = await Promise.allSettled(Array.from({ length: 20 }, () => socle.modules.users.assurerProfilSso({ id, label: 'Nora' })));
  assert.deepEqual(results.filter((r) => r.status === 'rejected').map((r) => r.reason?.code), []);
  assert.equal(results.filter((r) => r.value.created).length, 1);
  const { rows } = await socle.store.engine.pool.query('SELECT count(*)::integer AS total FROM "SY_users" WHERE id = $1::text', [id]);
  assert.equal(rows[0].total, 1);
});

test('Matérialisation · une procédure exclue calcule à la volée, puis reprend son résultat gardé quand on la rétablit', async (t) => {
  const { socle } = await makeSocle();
  t.after(() => socle.close());
  const { pool } = socle.store.engine;
  const { rows: [target] } = await pool.query('SELECT nom, "tableResultat" AS result_table FROM "M_procedures" WHERE "tableResultat" IS NOT NULL ORDER BY nom LIMIT 1');
  assert.ok(target, 'au moins une procédure garde ses résultats');

  const run = async (mode = 'total') => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: [out] } = await client.query(`CALL "${target.nom}"($1::text, $2::date, $3::text, NULL, NULL, NULL)`, ['usr_materialisation', '2026-12-30', mode]);
      await client.query('COMMIT');
      return out.issue;
    } finally {
      client.release();
    }
  };
  const kept = async () => (await pool.query('SELECT count(*)::integer AS total FROM "M_fingerprints" WHERE procedure = $1::text', [target.nom])).rows[0].total;

  await run('enregistrer');
  assert.equal(await kept(), 1);
  assert.notEqual(await run(), 'direct');

  await pool.query('CALL "M_PROC_set_materialization"($1::text, false, $2::text, true)', [target.nom, 'essai']);
  assert.equal(await kept(), 0, 'la purge retire ce qui était gardé');
  assert.equal(await run(), 'direct');

  await pool.query('CALL "M_PROC_set_materialization"($1::text, true)', [target.nom]);
  await run('enregistrer');
  assert.equal(await kept(), 1);
  assert.notEqual(await run(), 'direct');
});

test('Versions · les tables de détail d’un profil ne périment plus les résultats de tous les autres', async (t) => {
  const { socle } = await makeSocle();
  t.after(() => socle.close());
  const { rows } = await socle.store.engine.pool.query(`
    SELECT d.detail_table AS detail, array_agg(DISTINCT p.proname::text ORDER BY p.proname::text) AS functions
    FROM "M_details" d
    JOIN pg_attribute a ON a.attrelid = to_regclass(format('%I', d.table_name)) AND a.attname = 'user_id' AND NOT a.attisdropped
    JOIN pg_trigger g ON g.tgrelid = to_regclass(format('%I', d.detail_table)) AND g.tgname LIKE 'M\\_TRIG\\_ver\\_%'
    JOIN pg_proc p ON p.oid = g.tgfoid
    WHERE NOT EXISTS (SELECT 1 FROM pg_attribute u WHERE u.attrelid = to_regclass(format('%I', d.detail_table)) AND u.attname = 'user_id' AND NOT u.attisdropped)
    GROUP BY 1`);
  assert.ok(rows.length > 0);
  for (const { detail, functions } of rows) {
    assert.deepEqual(functions, [
      'M_FUNC_trig_version_global', 'M_FUNC_trig_version_parent_del', 'M_FUNC_trig_version_parent_ins', 'M_FUNC_trig_version_parent_upd',
    ], detail);
  }
});

test('2IAM · une lecture commencée avant une écriture ne remet jamais l’ancien état en mémoire', async (t) => {
  const schema = `2IAM_cache_${randomBytes(4).toString('hex')}`;
  const pool = new pg.Pool({ connectionString: adresseDesEssais(), max: 6, options: '-c search_path=' });
  t.after(async () => {
    await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await pool.end();
  });
  const assembly = _2m_assemble({ providers: [{ id: 'cache', '2M_EXT_T_host': () => ({ statutSortie: 200, reponse: {} }) }] });
  const client = await pool.connect();
  try { await _2m_install(client, { assembly, schema, sensors: true }); } finally { client.release(); }

  // Le bassin laisse retenir une validation : c'est la fenêtre où l'ancien état revenait en mémoire.
  let holdCommit = null;
  const slowPool = {
    connect: async () => {
      const real = await pool.connect();
      return {
        query: async (query, values) => {
          const text = typeof query === 'string' ? query : query.text;
          if (text === 'COMMIT' && holdCommit && real.__writes) { real.__writes = false; await holdCommit(); }
          if (/2M_FUNC_archiver_seq/.test(text)) real.__writes = true;
          return real.query(query, values);
        },
        release: (err) => { real.__writes = false; real.release(err); },
      };
    },
    query: (...args) => pool.query(...args),
  };
  const engine = _2m_createEngine({ assembly, pool: slowPool, schema, today: () => '2026-12-30' });
  const ctx = { scopeId: 'cache', actorId: 'essai' };
  await engine.mapping.creerProjet(ctx, { idProjet: 'proj-cache', nomProjet: 'Cache' });
  await engine.mapping.allouerSeq(ctx, 'proj-cache', { id2iam: 'N3CLI01ANDBTN_LIRE' });
  await engine.cartographie.enregistrerNoeudSitemap(ctx, 'proj-cache', { codeEcran: 'accueil', routeEcran: '/', libelle: 'Accueil', estPointEntree: true });
  await engine.cartographie.enregistrerElementEcran(ctx, 'proj-cache', 'accueil', { id2iam: 'N3CLI01ANDBTN_LIRE', typeControle: 'bouton', libelle: 'Lire', incidenceBack: false });
  const execute = () => engine.protocole.executerInteraction(ctx, 'proj-cache', { cible: 1 });
  assert.equal((await execute()).ok, true);

  let during = null;
  holdCommit = async () => { holdCommit = null; during = await execute(); };
  await engine.mapping.archiverSeq(ctx, 'proj-cache', 1);
  assert.equal(during?.ok, true, 'pendant l’écriture, la lecture parallèle voit encore l’état validé');
  const after = await execute().then((r) => r, (e) => ({ ok: false, code: e.code }));
  assert.equal(after.ok, false, 'dès la validation, l’élément archivé est refusé, sans attendre dix secondes');
});

test('Aiguilleur · plusieurs répliques d’un CHUB : chacun reste sur la sienne, et la santé les compte toutes', async (t) => {
  const replicas = ['a', 'b', 'c'].map((name) => createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, replica: name }));
  }));
  const urls = await Promise.all(replicas.map(listen));
  const { topologie } = validerTopologie({ mode: 'jambe1-seule', jambe1: { actif: true, port: 3410, url: urls[0] }, jambe2: { actif: false } });
  const router = createBiChubRouter(topologie, { jambe1ReplicasUrls: urls });
  const facade = createServer((req, res) => (req.url === '/healthz' ? router.gererHealthz(req, res) : router.relayerApi(req, res)));
  const base = await listen(facade);
  t.after(() => { for (const s of [facade, ...replicas]) { s.close(); s.closeAllConnections(); } });

  const ask = async (cookie) => (await (await fetch(`${base}/api/health`, { headers: { cookie } })).json()).replica;
  const seen = new Set();
  for (let i = 0; i < 24; i += 1) {
    const cookie = `rjs_session=profil-${i}.signature`;
    const first = await ask(cookie);
    assert.equal(await ask(cookie), first);
    seen.add(first);
  }
  assert.equal(seen.size, 3, 'les profils se répartissent sur les trois');

  const healthy = await (await fetch(`${base}/healthz`)).json();
  assert.deepEqual([healthy.jambe1.healthyReplicas, healthy.jambe1.totalReplicas], [3, 3]);
  await new Promise((done) => { replicas[2].close(done); replicas[2].closeAllConnections(); });
  const degraded = await (await fetch(`${base}/healthz`)).json();
  assert.deepEqual([degraded.jambe1.status, degraded.jambe1.healthyReplicas], ['degraded', 2]);
});

test('Thèse 1 · fastPool isole ping() et l’annuaire d’identité même quand le pool principal est 100 % saturé', async (t) => {
  const { socle } = await makeSocle();
  t.after(() => socle.close());
  const { userId } = await socle.modules.users.createUser({ label: 'Sonde FastPool', openingStock: 0, requestKey: `rk-fp-${randomBytes(6).toString('hex')}` });
  const { engine } = socle.store;
  assert.notEqual(engine.fastPool, engine.pool, 'fastPool doit être distinct du pool principal de calcul');

  // Sature 100 % des connexions du pool principal.
  const maxMain = engine.pool.options.max ?? 10;
  const held = [];
  for (let i = 0; i < maxMain; i += 1) held.push(await engine.pool.connect());
  try {
    const t0 = performance.now();
    await engine.ping();
    const idSource = sqlIdentitySource({ chub: { id: 'principal' }, pool: engine.fastPool, schema: engine.defaultSchema });
    const found = await idSource.find(userId);
    const elapsedMs = performance.now() - t0;
    assert.equal(found?.user?.id, userId, 'sqlIdentitySource sur fastPool doit répondre malgré pool principal saturé');
    assert.ok(elapsedMs < 1500, `ping + identité doivent contourner le pool saturé (${elapsedMs.toFixed(1)} ms)`);
  } finally {
    for (const c of held) c.release();
  }

  const httpSrc = httpIdentitySource({ chub: { id: 'principal' }, urls: ['http://127.0.0.1:1'], secret: 'secret-test' });
  assert.equal(typeof httpSrc.close, 'function', 'httpIdentitySource expose close() pour détruire son agent keep-alive');
  httpSrc.close();
});

test('Thèse 2 · aperçus concurrents (BPM#49 & BPM#50) ciblés sur 3–4 lots et zéro LOTS_ABSENTS sous écritures LOTS_SANS_RELECTURE', async (t) => {
  const { socle } = await makeSocle();
  t.after(() => socle.close());
  const handler = createHttpHandler(socle, { authMode: 'local', moteurs: {} });
  const srv = createServer((req, res) => handler(req, res));
  const base = await listen(srv);
  t.after(() => { srv.close(); srv.closeAllConnections(); });

  const call = async (userId, demande, entree = {}) => {
    const res = await fetch(`${base}/api/chub/demande`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: base, ...(userId ? { 'x-user-id': userId } : {}) },
      body: JSON.stringify({ demande, entree }),
    });
    return { status: res.status, json: await res.json() };
  };

  const { userId } = await socle.modules.users.createUser({ label: 'Concurrence Apercu', openingStock: 500, requestKey: `rk-t2u-${randomBytes(6).toString('hex')}` });
  const cycleRes = await call(userId, 'CHUB.CYCLE.CONFIGURER', { anchorDay: 1, startDate: '2026-12-01', expectedRevision: 1 });
  assert.equal(cycleRes.status, 200);

  // Espionne les appels apercu commit() : les aperçus BPM#49 et BPM#50 ne doivent jamais relire les 84 lots (noms === null).
  const origCommit = socle.store.engine.commit.bind(socle.store.engine);
  const apercuLotsCounts = [];
  socle.store.engine.commit = (changes, catalog, opts = {}) => {
    if (opts?.apercu) apercuLotsCounts.push(Array.isArray(opts.noms) ? opts.noms.length : null);
    return origCommit(changes, catalog, opts);
  };

  const capsBefore = await call(userId, 'CHUB.PLAFONDS.LIRE');
  const lifeBudgetRev = capsBefore.json.donnees.lifeBudget.revision;
  await call(userId, 'CHUB.PLAFONDS.DEFINIR', { caps: { 'std:alimentation': 400 }, expectedRevision: lifeBudgetRev });

  // Rafale concurrente sur le même profil : aperçus #49/#50 mélangés à des écritures LOTS_SANS_RELECTURE et LOTS_ALERTES_PLAFOND.
  const tasks = [];
  for (let i = 0; i < 6; i += 1) {
    tasks.push(call(userId, 'CHUB.PLAFONDS.APERCU.SIMULER', { direction: 'charge', amount: 25 + i, date: '2026-12-15', costCenterRef: 'std:alimentation', label: `SimCap-${i}` }));
    tasks.push(call(userId, 'CHUB.MOUVEMENTS.APERCU.SIMULER', { direction: 'charge', amount: 15 + i, date: '2026-12-15', costCenterRef: 'std:alimentation', label: `SimOp-${i}` }));
    tasks.push(call(userId, 'CHUB.ENTREE.CREER', { direction: 'charge', amount: 10, date: '2026-12-15', costCenterRef: 'std:alimentation', label: `Write-${i}`, requestKey: `rk-t2w-${i}-${randomBytes(4).toString('hex')}` }));
    tasks.push(call(userId, 'CHUB.OBJECTIFS.CREER', { label: `Goal-${i}`, targetToday: 1000, type: 'achat', date: '2028-06-01', requestKey: `rk-t2g-${i}-${randomBytes(4).toString('hex')}` }));
  }
  const results = await Promise.all(tasks);
  for (const r of results) {
    assert.ok(r.status === 200 || r.status === 201, `Erreur inattendue sous concurrence : HTTP ${r.status} ${JSON.stringify(r.json)}`);
    assert.notEqual(r.json?.error?.code, 'LOTS_ABSENTS');
  }
  assert.ok(apercuLotsCounts.length >= 12, 'les 12 aperçus doivent avoir sollicité commit(apercu:true)');
  assert.ok(apercuLotsCounts.every((n) => typeof n === 'number' && n > 0 && n <= 4), `tous les aperçus BPM#49/#50 doivent cibler ≤ 4 lots (observé : ${JSON.stringify(apercuLotsCounts)})`);
});

test('P7 · 2IAM statsJournal lit 2M_journal_stats en O(1) avec 0 seq_scan sur 2M_journal, y compris après purge', async (t) => {
  const schema = `2IAM_jstats_${randomBytes(4).toString('hex')}`;
  const pool = new pg.Pool({ connectionString: adresseDesEssais(), max: 6, options: '-c search_path=' });
  t.after(async () => {
    await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await pool.end();
  });
  const assembly = _2m_assemble();
  const client = await pool.connect();
  try { await _2m_install(client, { assembly, schema, sensors: true }); } finally { client.release(); }

  const engine1 = _2m_createEngine({ assembly, pool, schema, today: () => '2026-12-30' });
  await Promise.all(Array.from({ length: 24 }, (_, i) => engine1.storage.database.transaction((c) => engine1.storage.writeJournal(c, {
    scopeId: i % 2 === 0 ? 'scope-a' : 'scope-b',
    action: i % 3 === 0 ? 'act.alpha' : 'act.beta',
  }))));
  // Insertion SQL directe (ex. test ou migration) : le trigger `2M_TRIG_journal_stats_ins` doit la compter aussi.
  await pool.query(`INSERT INTO "${schema}"."2M_journal" (scope_id, at, action) VALUES ('scope-a', now() - interval '40 days', 'act.old'), ('scope-a', now() - interval '40 days', 'act.old')`);

  const seqOfJournal = async () => {
    await pool.query('SELECT pg_stat_clear_snapshot()');
    const { rows: [r] } = await pool.query('SELECT coalesce(seq_scan, 0)::bigint AS n FROM pg_stat_user_tables WHERE schemaname = $1 AND relname = $2', [schema, '2M_journal']);
    return Number(r?.n ?? 0);
  };
  // Force un moteur neuf (cache statsCache vide) pour garantir une vraie lecture SQL.
  const engine2 = _2m_createEngine({ assembly, pool, schema, today: () => '2026-12-30' });
  const seqBefore = await seqOfJournal();
  const allStats = await engine2.storage.statsJournal(null, {});
  const scopeAStats = await engine2.storage.statsJournal(null, { scopeId: 'scope-a' });
  const seqAfter = await seqOfJournal();

  assert.equal(seqAfter - seqBefore, 0, 'statsJournal ne doit exécuter AUCUN seq_scan sur 2M_journal');
  assert.equal(allStats.reduce((s, r) => s + r.total, 0), 26);
  assert.equal(scopeAStats.reduce((s, r) => s + r.total, 0), 14);
  assert.equal(scopeAStats.find((r) => r.action === 'act.old')?.total, 2);

  // Purge les lignes > 30 jours : `2M_PROC_purger_journal` resynchronise `2M_journal_stats`.
  const purged = await engine2.storage.purgeJournal(null, { retentionDays: 30 });
  assert.equal(purged.deleted, 2);
  const seqBeforePostPurge = await seqOfJournal();
  const afterPurge = await engine2.storage.statsJournal(null, { scopeId: 'scope-a' });
  const seqAfterPostPurge = await seqOfJournal();
  assert.equal(seqAfterPostPurge - seqBeforePostPurge, 0, 'statsJournal après purge reste sans seq_scan sur 2M_journal');
  assert.equal(afterPurge.reduce((s, r) => s + r.total, 0), 12);
  assert.equal(afterPurge.find((r) => r.action === 'act.old'), undefined);
});
