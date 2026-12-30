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
import { validerTopologie } from '../../shared/exploitation/topologie-plateforme.mjs';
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
