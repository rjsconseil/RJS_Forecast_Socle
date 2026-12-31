// Banc de torture, concurrence ACID, injection de pannes & fuzzing — Lot L01 (`2m_moteur/`).
// Connexions PostgreSQL 17 avec `-c search_path=` (vide) : zéro dépendance au schéma par défaut.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import pg from 'pg';
import {
  _2M_ENGINE_ORGANS,
  _2M_LETTERS,
  _2M_PARTS,
  _2m_assemble,
  _2m_createEngine,
  _2m_install,
  _2m_installedVersion,
  _2m_uninstall,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';
import { _2m_controlSources } from '../../2m_moteur/2m_control.mjs';
import { _2m_query } from '../../2m_moteur/api/2m_storage/2m_database.mjs';
import { _2m_createNames, _2m_pgIdent, _2m_pgText } from '../../2m_moteur/base-de-donnees/2m_names.mjs';
import { _2m_resolveLocale } from '../../2m_moteur/shared/2m_assembly.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { CONTROLE_MOTEUR_2IAM } from '../../scripts/controle-moteur-2iam.mjs';

const RACINE = resolve(import.meta.dirname, '../..');

function ouvrirPoolStress(t, max = 16) {
  const schema = `2IAM_st_${randomUUID().slice(0, 8)}`;
  const pool = new pg.Pool({ connectionString: adresseDesEssais(), max, options: '-c search_path=' });
  t.after(async () => {
    await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await pool.end();
  });
  return { schema, pool };
}

test('L01 STRESS · Tempête de 12 _2m_install simultanés + 8 force:true concurrents (advisory lock)', async (t) => {
  const { schema, pool } = ouvrirPoolStress(t, 16);
  const assembly = _2m_assemble({ locale: 'fr' });

  // 12 installations simultanées sur un schéma vierge.
  const results = await Promise.all(Array.from({ length: 12 }, async () => {
    const client = await pool.connect();
    try {
      return await _2m_install(client, { assembly, schema });
    } finally {
      client.release();
    }
  }));

  const changedCount = results.filter((r) => r.changed).length;
  assert.equal(changedCount, 1, `Exactement 1 installation doit créer le schéma (reçu : ${changedCount})`);
  const versions = new Set(results.map((r) => r.version));
  assert.equal(versions.size, 1);

  // 8 réinstallations forcées simultanées : aucune collision DDL ni deadlock.
  const forced = await Promise.all(Array.from({ length: 8 }, async () => {
    const client = await pool.connect();
    try {
      return await _2m_install(client, { assembly, schema, force: true });
    } finally {
      client.release();
    }
  }));
  assert.equal(forced.every((r) => r.changed === true), true);

  const moteur = _2m_createEngine({ assembly, pool, schema });
  const check = await moteur.coherence.checkIntegrity({}, { scope: 'schema' });
  assert.equal(check.ok, true);
  assert.deepEqual(check.anomalies, []);
});

test('L01 STRESS · Concurrence withReceipt : 20 appels simultanés même requestKey → work exécuté 1 seule fois', async (t) => {
  const { schema, pool } = ouvrirPoolStress(t, 24);
  const assembly = _2m_assemble();
  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema });
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema });
  let executions = 0;

  const outcomes = await Promise.all(Array.from({ length: 20 }, (_, i) => moteur.storage.withReceipt(
    { scopeId: 'proj-conc' },
    { requestKey: 'storm-key-001', action: 'seq.allocate', payload: { idx: 42, items: ['a', 'b'] } },
    async (client) => {
      executions += 1;
      await new Promise((r) => setTimeout(r, 15));
      const ver = await moteur.storage.bumpVersion(client, '2M_seq_mapping', 'proj-conc');
      return { winner: i, ver };
    },
  )));

  assert.equal(executions, 1, `work() ne doit s'exécuter qu'une seule fois sous 20 appels concurrents (reçu : ${executions})`);
  const fresh = outcomes.filter((o) => o.replayed === false);
  const replayed = outcomes.filter((o) => o.replayed === true);
  assert.equal(fresh.length, 1);
  assert.equal(replayed.length, 19);
  for (const o of outcomes) {
    assert.deepEqual(o.result, fresh[0].result);
  }

  // Conflit concurrent : même clé, payload différent (ordre de tableau modifié !) → 100 % 409 IDEMPOTENCY_CONFLICT.
  const conflicts = await Promise.allSettled(Array.from({ length: 6 }, () => moteur.storage.withReceipt(
    { scopeId: 'proj-conc' },
    { requestKey: 'storm-key-001', action: 'seq.allocate', payload: { idx: 42, items: ['b', 'a'] } },
    async () => ({ illegal: true }),
  )));
  assert.equal(conflicts.every((r) => r.status === 'rejected' && r.reason.code === 'IDEMPOTENCY_CONFLICT' && r.reason.status === 409), true);

  // Rafale mixte : 20 clés distinctes × 5 rejeux simultanés = 100 appels → exactement 20 exécutions, 80 rejeux.
  let burstExecs = 0;
  const burstJobs = [];
  for (let k = 0; k < 20; k += 1) {
    for (let r = 0; r < 5; r += 1) {
      burstJobs.push(moteur.storage.withReceipt(
        { scopeId: 'proj-burst' },
        { requestKey: `burst-${k}`, action: 'burst.op', payload: { k, at: new Date('2026-12-29T00:00:00Z') } },
        async () => {
          burstExecs += 1;
          return { k };
        },
      ));
    }
  }
  const burstRes = await Promise.all(burstJobs);
  assert.equal(burstExecs, 20);
  assert.equal(burstRes.filter((x) => !x.replayed).length, 20);
  assert.equal(burstRes.filter((x) => x.replayed).length, 80);

  // Payload contenant une Date différente → doit déclencher 409 (ne jamais confondre deux Date en {}).
  await assert.rejects(
    () => moteur.storage.withReceipt(
      { scopeId: 'proj-burst' },
      { requestKey: 'burst-0', action: 'burst.op', payload: { k: 0, at: new Date('2027-01-01T00:00:00Z') } },
      async () => ({ k: 0 }),
    ),
    (err) => err.code === 'IDEMPOTENCY_CONFLICT' && err.status === 409,
  );

  // Une _2M_EngineError métier commençant par E (ex. EXHAUSTED) ne doit JAMAIS être réécrite en 503 STORAGE_UNAVAILABLE.
  await assert.rejects(
    () => moteur.storage.database.transaction(async () => {
      moteur.registry.fail('EXHAUSTED', 'context.missing');
    }),
    (err) => err.code === 'EXHAUSTED' && err.status === 500,
  );
});

test('L01 STRESS · Martelage 100 bumpVersion + 20 changeSetting concurrents sans perte ni deadlock', async (t) => {
  const { schema, pool } = ouvrirPoolStress(t, 16);
  const assembly = _2m_assemble();
  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema });
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema });

  // 100 incréments concurrents sur la même clé chaude.
  const vers = await Promise.all(Array.from({ length: 100 }, () => moteur.storage.database.transaction(
    (client) => moteur.storage.bumpVersion(client, '2M_seq_mapping', 'hot-scope'),
  )));
  assert.equal(new Set(vers).size, 100);
  assert.equal(Math.max(...vers), 100);
  assert.equal(Math.min(...vers), 1);

  const finalVer = await moteur.storage.database.transaction(
    (client) => moteur.storage.readVersion(client, '2M_seq_mapping', 'hot-scope'),
  );
  assert.equal(finalVer, 100);

  // 20 mutations concurrentes du réglage `protocole.iso_strict`.
  await Promise.all(Array.from({ length: 20 }, (_, i) => moteur.calculations.changeSetting(
    { actorId: `worker-${i}` },
    'protocole.iso_strict',
    { value: i % 2 === 0, scopeId: 'proj-set' },
  )));

  const { rows: [hist] } = await pool.query(`SELECT count(*)::int AS n FROM "${schema}"."2M_reglages_historique" WHERE scope_id = 'proj-set'`);
  assert.equal(hist.n, 20);
  const settingVer = await moteur.storage.database.transaction(
    (client) => moteur.storage.readVersion(client, '2M_reglages_valeurs', 'proj-set'),
  );
  assert.equal(settingVer, 20);
});

test('L01 STRESS · Retry SERIALIZABLE (40001) et rollback contrôlé abandon()', async (t) => {
  const { schema, pool } = ouvrirPoolStress(t, 8);
  const assembly = _2m_assemble();
  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema });
    await c.query(`CREATE TABLE "${schema}"."test_serial" (id int PRIMARY KEY, val int NOT NULL)`);
    await c.query(`INSERT INTO "${schema}"."test_serial" VALUES (1, 10), (2, 20)`);
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema });

  // Barrière pour forcer un conflit de sérialisation croisé (write skew → 40001).
  let arrived = 0;
  let releaseBarrier;
  const barrier = new Promise((r) => { releaseBarrier = r; });
  const syncOnce = async () => {
    arrived += 1;
    if (arrived === 2) releaseBarrier();
    else if (arrived < 2) await barrier;
  };

  let attemptsA = 0;
  let attemptsB = 0;
  const [resA, resB] = await Promise.all([
    moteur.storage.database.transaction(async (client) => {
      attemptsA += 1;
      const { rows: [r] } = await _2m_query(client, `SELECT sum(val)::int AS s FROM "${schema}"."test_serial"`);
      if (attemptsA === 1) await syncOnce();
      await _2m_query(client, `UPDATE "${schema}"."test_serial" SET val = $1 WHERE id = 1`, [r.s]);
      return r.s;
    }, { isolation: 'SERIALIZABLE', retries: 5 }),
    moteur.storage.database.transaction(async (client) => {
      attemptsB += 1;
      const { rows: [r] } = await _2m_query(client, `SELECT sum(val)::int AS s FROM "${schema}"."test_serial"`);
      if (attemptsB === 1) await syncOnce();
      await _2m_query(client, `UPDATE "${schema}"."test_serial" SET val = $1 WHERE id = 2`, [r.s]);
      return r.s;
    }, { isolation: 'SERIALIZABLE', retries: 5 }),
  ]);

  assert.ok(attemptsA >= 2 || attemptsB >= 2, `Au moins une transaction doit avoir été rejouée après 40001 (A=${attemptsA}, B=${attemptsB})`);
  assert.ok(resA !== resB, `En SERIALIZABLE, la seconde doit voir la somme mise à jour (resA=${resA}, resB=${resB})`);

  // Vérification abandon() : renvoie la valeur mais défait l'écriture.
  const dry = await moteur.storage.database.transaction(async (client, abandon) => {
    await moteur.storage.writeJournal(client, { scopeId: 'dry', action: 'should.rollback' });
    abandon();
    return { simulated: true };
  });
  assert.deepEqual(dry, { simulated: true });
  const { rows: [cnt] } = await pool.query(`SELECT count(*)::int AS n FROM "${schema}"."2M_journal" WHERE scope_id = 'dry'`);
  assert.equal(cnt.n, 0);
});

test('L01 STRESS · Trigger SQL 2M_FUNC_bump_versions() en mode own et all (INSERT/UPDATE/DELETE/TRUNCATE)', async (t) => {
  const { schema, pool } = ouvrirPoolStress(t, 4);
  const assembly = _2m_assemble();
  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema });
    await c.query(`
      CREATE TABLE "${schema}"."tmp_triggered" (id int PRIMARY KEY, scope_id text, label text);
      CREATE TRIGGER "tmp_trig_ins" AFTER INSERT ON "${schema}"."tmp_triggered"
        REFERENCING NEW TABLE AS lignes_nouvelles FOR EACH STATEMENT
        EXECUTE FUNCTION "${schema}"."2M_FUNC_incrementer_versions"('tmp_triggered', 'own');
      CREATE TRIGGER "tmp_trig_upd" AFTER UPDATE ON "${schema}"."tmp_triggered"
        REFERENCING OLD TABLE AS lignes_anciennes NEW TABLE AS lignes_nouvelles FOR EACH STATEMENT
        EXECUTE FUNCTION "${schema}"."2M_FUNC_incrementer_versions"('tmp_triggered', 'own');
      CREATE TRIGGER "tmp_trig_del" AFTER DELETE ON "${schema}"."tmp_triggered"
        REFERENCING OLD TABLE AS lignes_anciennes FOR EACH STATEMENT
        EXECUTE FUNCTION "${schema}"."2M_FUNC_incrementer_versions"('tmp_triggered', 'own');
      CREATE TRIGGER "tmp_trig_trc" AFTER TRUNCATE ON "${schema}"."tmp_triggered"
        FOR EACH STATEMENT
        EXECUTE FUNCTION "${schema}"."2M_FUNC_incrementer_versions"('tmp_triggered', 'own');
    `);
  } finally {
    c.release();
  }

  const moteur = _2m_createEngine({ assembly, pool, schema });

  // Multi-row INSERT touchant 2 scopes → +1 chacun.
  await pool.query(`INSERT INTO "${schema}"."tmp_triggered" VALUES (1, 's1', 'a'), (2, 's1', 'b'), (3, 's2', 'c')`);
  // UPDATE déplaçant la ligne 3 de 's2' vers 's3' → 's2' et 's3' incrémentés !
  await pool.query(`UPDATE "${schema}"."tmp_triggered" SET scope_id = 's3' WHERE id = 3`);
  // DELETE sur 's1' → 's1' incrémenté !
  await pool.query(`DELETE FROM "${schema}"."tmp_triggered" WHERE id = 1`);
  // TRUNCATE → '*' incrémenté !
  await pool.query(`TRUNCATE "${schema}"."tmp_triggered"`);

  await moteur.storage.database.transaction(async (client) => {
    assert.equal(await moteur.storage.readVersion(client, 'tmp_triggered', 's1'), 2);
    assert.equal(await moteur.storage.readVersion(client, 'tmp_triggered', 's2'), 2);
    assert.equal(await moteur.storage.readVersion(client, 'tmp_triggered', 's3'), 1);
    assert.equal(await moteur.storage.readVersion(client, 'tmp_triggered', '*'), 1);
  });
});

test('L01 STRESS · Injection de pannes : base non installée → auto-récupération, version divergente, pool null, refus CASCADE', async (t) => {
  const { schema, pool } = ouvrirPoolStress(t, 6);
  const assembly = _2m_assemble();

  // 1. Pool null → 503 STORAGE_UNAVAILABLE.
  const sansPool = _2m_createEngine({ assembly, pool: null, schema });
  await assert.rejects(
    () => sansPool.coherence.checkIntegrity(),
    (err) => err.code === 'STORAGE_UNAVAILABLE' && err.status === 503,
  );

  // 2. Schéma non installé → 503 STORAGE_NOT_READY, puis le MÊME moteur récupère dès l'installation !
  const moteur = _2m_createEngine({ assembly, pool, schema });
  await assert.rejects(
    () => moteur.coherence.checkIntegrity(),
    (err) => err.code === 'STORAGE_NOT_READY' && err.status === 503,
  );

  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema });
  } finally {
    c.release();
  }
  assert.equal((await moteur.coherence.checkIntegrity()).ok, true);

  // 3. Version SQL trafiquée → un nouveau moteur refuse avec STORAGE_NOT_READY (outdated).
  await pool.query(`CREATE OR REPLACE FUNCTION "${schema}"."2M_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '0.0.0+tampered'::text $$`);
  const moteurB = _2m_createEngine({ assembly, pool, schema });
  await assert.rejects(
    () => moteurB.coherence.checkIntegrity(),
    (err) => err.code === 'STORAGE_NOT_READY' && err.status === 503 && err.details.installed === '0.0.0+tampered',
  );

  // Remise à niveau rétablit la version officielle.
  const c2 = await pool.connect();
  try {
    const fix = await _2m_install(c2, { assembly, schema });
    assert.equal(fix.changed, true);
    assert.equal(fix.previous, '0.0.0+tampered');
  } finally {
    c2.release();
  }
  assert.equal((await moteurB.coherence.checkIntegrity()).ok, true);

  // 4. Retrait sans CASCADE : une vue externe dépendant d'une table 2M_ bloque _2m_uninstall !
  await pool.query(`CREATE VIEW "${schema}"."vue_externe_bloquante" AS SELECT * FROM "${schema}"."2M_etats"`);
  const c3 = await pool.connect();
  try {
    await assert.rejects(() => _2m_uninstall(c3, { schema, data: false }), /depend/i);
    await c3.query(`DROP VIEW "${schema}"."vue_externe_bloquante"`);
    // Retrait `data: false` : enlève les objets non persistants mais conserve `2M_versions`, `2M_objects`, et le schéma !
    assert.equal(await _2m_uninstall(c3, { schema, data: false }), true);
    assert.equal(await _2m_installedVersion(c3, schema), null);
    const { rows: [kept] } = await c3.query('SELECT to_regclass($1) IS NOT NULL AS yes', [`"${schema}"."2M_versions"`]);
    assert.equal(kept.yes, true);
    // Retrait `data: true` : enlève tout y compris le schéma.
    assert.equal(await _2m_uninstall(c3, { schema, data: true }), true);
  } finally {
    c3.release();
  }
});

test('L01 STRESS · Fuzzing identifiants, injections SQL, cache LRU, locales, routeur et immuabilité', async (t) => {
  const { schema, pool } = ouvrirPoolStress(t, 4);
  const assembly = _2m_assemble({ locale: 'en' });
  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema });
  } finally {
    c.release();
  }

  // Fuzz noms de schémas & identifiants.
  for (const bad of ['', 'a;DROP', '2IAM"x', 'a.b', 'a b', 'x'.repeat(64)]) {
    assert.throws(() => _2m_createNames(bad), /Nom de schéma refusé/);
  }
  assert.equal(_2m_createNames('2IAM_' + 'a'.repeat(58)).schema.length, 63);

  for (const bad of ['', '9_bad', '2M_x;y', '2M_x"y', 'a'.repeat(64)]) {
    assert.throws(() => _2m_pgIdent(bad), /Identifiant SQL 2M_ refusé/);
  }

  // Round-trip de textes SQL piégeux sur PG 17.
  const pieges = ["O'Reilly", "a''b", '$$dollar$$', 'ligne1\nligne2', '-- comment', '/* bloc */', 'éàü🚀2M_'];
  for (const val of pieges) {
    const { rows: [r] } = await pool.query(`SELECT ${_2m_pgText(val)} AS out`);
    assert.equal(r.out, val);
  }

  // Locales & fallback.
  assert.deepEqual(_2m_resolveLocale('en-US'), { locale: 'en', requestedLocale: 'en-US', localeFallback: false });
  assert.deepEqual(_2m_resolveLocale('de-DE'), { locale: 'fr', requestedLocale: 'de-DE', localeFallback: true });
  assert.deepEqual(_2m_resolveLocale(''), { locale: 'fr', requestedLocale: null, localeFallback: false });

  // Cache LRU (capacité 256) : récence + éviction + deletePrefix chirurgical.
  const moteur = _2m_createEngine({ assembly, pool, schema });
  const { cache } = moteur.storage;
  for (let i = 0; i < 256; i += 1) cache.set(`s1:t:${i}`, i);
  assert.equal(cache.size(), 256);
  // Toucher la clé 0 la promeut en MRU ; l'insertion de 256 doit donc évincer la clé 1 (et garder 0) !
  assert.equal(cache.get('s1:t:0'), 0);
  cache.set('s1:t:256', 256);
  assert.equal(cache.size(), 256);
  assert.equal(cache.get('s1:t:0'), 0);
  assert.equal(cache.get('s1:t:1'), undefined);
  cache.set('s10:t:0', 999);
  cache.deletePrefix('s1:t:');
  assert.equal(cache.get('s1:t:0'), undefined);
  assert.equal(cache.get('s10:t:0'), 999);

  // Routeur 2M5 : 404 propre, refus de collision d'adresse, levier fournisseur dynamique, erreurs en anglais.
  await assert.rejects(
    () => moteur.services.handle({}, { method: 'GET', path: '/inexistant' }),
    (err) => err.code === 'NOT_FOUND' && err.status === 404 && /Unknown lever route/.test(err.message),
  );
  const avecLevier = _2m_createEngine({
    pool,
    schema,
    providers: [{
      id: 'ext-levier',
      '2M_EXT_L_ping': { method: 'GET', path: '/ping/:id', label: 'Ping', run: (_ctx, id) => ({ pong: id }) },
    }],
  });
  assert.deepEqual(await avecLevier.services.handle({}, { method: 'GET', path: '/ping/abc%20123' }), { pong: 'abc 123' });

  const collision = _2m_createEngine({
    pool,
    schema,
    providers: [{
      id: 'ext-collision',
      '2M_EXT_L_dup': { method: 'GET', path: '/describe', label: 'Dup', run: () => ({}) },
    }],
  });
  assert.throws(() => collision.services.routes(), /déjà prise/);

  // Immuabilité stricte des exports.
  assert.equal(Object.isFrozen(moteur), true);
  assert.equal(Object.isFrozen(_2M_LETTERS), true);
  assert.equal(Object.isFrozen(_2M_PARTS), true);
  assert.equal(Object.isFrozen(_2M_ENGINE_ORGANS), true);
  assert.throws(() => _2m_createEngine({ assembly, providers: [] }), /jamais les deux ensemble/);
});

test('L01 STRESS · Contrôleur statique _2m_controlSources : 6 classes de sabotage complémentaires (dossiers, SQL, pistons DAG, hôte)', (t) => {
  const bac = mkdtempSync(join(tmpdir(), 'm2-ctrl-torture-'));
  t.after(() => rmSync(bac, { recursive: true, force: true }));
  const copie = join(bac, '2m_moteur');
  cpSync(join(RACINE, '2m_moteur'), copie, { recursive: true });

  // 1. Mauvais nom de dossier + fichier non préfixé.
  mkdirSync(join(copie, 'api/intrus'), { recursive: true });
  writeFileSync(join(copie, 'api/intrus/sans_prefixe.mjs'), 'export const _2m_x = 1;\n');

  // 2. Création SQL non préfixée "2M_.
  writeFileSync(join(copie, 'base-de-donnees/2m_bad.sql'), 'CREATE TABLE "bad_table" (id int);\n');

  // 3. Piston SQL non déclaré + violation DAG j >= k.
  mkdirSync(join(copie, 'base-de-donnees/pistons'), { recursive: true });
  writeFileSync(join(copie, 'base-de-donnees/pistons/2M_EXT_2_bad.sql'), 'SELECT * FROM "2M_EXT_3_futur";\n');

  // 4. Faux positif commentaires : NE DOIT PAS déclencher sur // Forecast ou /* CREATE TABLE */.
  writeFileSync(join(copie, 'shared/2m_comment_only.mjs'), '// Forecast CHUB Angular\n/* CREATE TABLE bad (id int); */\nexport const _2m_clean = 1;\n');

  // 5. Dossier hôte volant le préfixe _2m_, utilisant 2M_EXT_A_bad, et violant la Règle 8 (`2m_shell` unique).
  mkdirSync(join(bac, 'host_app/relais'), { recursive: true });
  writeFileSync(join(bac, 'host_app/app.mjs'), "import { _2m_install } from '../2m_moteur/2m_shell/2m_shell.mjs';\nconst _2m_vole = '2M_EXT_A_bad';\n");
  writeFileSync(join(bac, 'host_app/relais/profond.mjs'), "import { _2m_query } from '../../2m_moteur/api/2m_storage/2m_database.mjs';\nexport const x = _2m_query;\n");
  writeFileSync(join(bac, 'host_app/relais/propre.mjs'), "import { _2m_createEngine } from '../../2m_moteur/2m_shell/2m_shell.mjs';\nexport const ok = _2m_createEngine;\n");

  const res = _2m_controlSources({
    root: bac,
    folders: ['host_app'],
    callers: ['host_app/relais/'],
    engine: copie,
    hostWords: CONTROLE_MOTEUR_2IAM.hostWords,
  });

  const joined = res.problems.join('\n');
  assert.match(joined, /dossier « intrus »/);
  assert.match(joined, /fichier « sans_prefixe\.mjs »/);
  assert.match(joined, /« "bad_table" » \(TABLE\) : viole la taxonomie SQL 2M_/);
  assert.match(joined, /piston SQL non déclaré/);
  assert.match(joined, /violation DAG — l’étage 2 ne peut pas lire « 2M_EXT_3_futur »/);
  assert.match(joined, /« _2m_vole » : le préfixe _2m_\/_2M_ est réservé/);
  assert.match(joined, /« 2M_EXT_A_bad » viole la grammaire/);
  assert.match(joined, /import profond interdit vers « 2m_moteur\/api\/2m_storage\/2m_database\.mjs »/);
  assert.match(joined, /importe « 2m_moteur\/2m_shell\/2m_shell\.mjs » sans être déclaré dans callers/);
  assert.equal(joined.includes('propre.mjs'), false, `Un relais autorisé passant par 2m_shell doit passer :\n${joined}`);
  assert.equal(joined.includes('2m_comment_only.mjs'), false, `Commentaires ne doivent pas déclencher de faux positif :\n${joined}`);
});

test('L01 STRESS · Cohabitation multi-instances (2 schémas 2IAM simultanés), cascade 3 niveaux réglages, purge datée & échec reçu', async (t) => {
  const suffix = randomUUID().slice(0, 8);
  const schemaA = `2IAM_instA_${suffix}`;
  const schemaB = `2IAM_instB_${suffix}`;
  const pool = new pg.Pool({ connectionString: adresseDesEssais(), max: 8, options: '-c search_path=' });
  t.after(async () => {
    await pool.query(`DROP SCHEMA IF EXISTS "${schemaA}", "${schemaB}" CASCADE`);
    await pool.end();
  });

  const assembly = _2m_assemble();
  const client = await pool.connect();
  try {
    await _2m_install(client, { assembly, schema: schemaA });
    await _2m_install(client, { assembly, schema: schemaB });
  } finally {
    client.release();
  }

  const moteurA = _2m_createEngine({ assembly, pool, schema: schemaA });
  const moteurB = _2m_createEngine({ assembly, pool, schema: schemaB });

  // 1. Aucun des deux schémas ne voit l'autre comme intrus (même avec scope='all' si aucun autre schéma 2M_ nu).
  assert.equal((await moteurA.coherence.checkIntegrity({}, { scope: 'schema' })).ok, true);
  assert.equal((await moteurB.coherence.checkIntegrity({}, { scope: 'schema' })).ok, true);

  // 2. Étanchéité totale des écritures entre instance A et instance B.
  await moteurA.storage.database.transaction((c) => moteurA.storage.bumpVersion(c, '2M_seq_mapping', 'shared-key'));
  await moteurB.storage.database.transaction(async (c) => {
    assert.equal(await moteurB.storage.readVersion(c, '2M_seq_mapping', 'shared-key'), 0);
  });

  // 3. Cascade 3 niveaux de 2M_FUNC_reglage (surcharge scope → surcharge globale * → défaut catalogue).
  await moteurA.calculations.changeSetting({ actorId: 'adm' }, 'protocole.iso_strict', { value: true, scopeId: '*' });
  await moteurA.calculations.changeSetting({ actorId: 'adm' }, 'protocole.iso_strict', { value: false, scopeId: 'proj-prive' });
  await moteurA.storage.database.transaction(async (c) => {
    assert.equal(await moteurA.protocole.isIsoStrict(c, 'proj-prive'), false);
    assert.equal(await moteurA.protocole.isIsoStrict(c, 'proj-autre'), true);
    assert.equal(await moteurA.protocole.isIsoStrict(c, '*'), true);
  });
  await moteurA.calculations.changeSetting({ actorId: 'adm' }, 'protocole.iso_strict', { value: null, scopeId: 'proj-prive' });
  await moteurA.storage.database.transaction(async (c) => {
    assert.equal(await moteurA.protocole.isIsoStrict(c, 'proj-prive'), true);
  });
  await moteurA.calculations.changeSetting({ actorId: 'adm' }, 'protocole.iso_strict', { value: null, scopeId: '*' });
  await moteurA.storage.database.transaction(async (c) => {
    assert.equal(await moteurA.protocole.isIsoStrict(c, 'proj-prive'), false);
  });
  // Instance B jamais affectée !
  await moteurB.storage.database.transaction(async (c) => {
    assert.equal(await moteurB.protocole.isIsoStrict(c, '*'), false);
  });

  // 4. Purge réelle du journal daté (lignes > 30 jours supprimées, récentes conservées).
  await pool.query(`
    INSERT INTO "${schemaA}"."2M_journal" (scope_id, at, action) VALUES
      ('s', now() - interval '45 days', 'old.1'),
      ('s', now() - interval '35 days', 'old.2'),
      ('s', now() - interval '5 days', 'recent.1')
  `);
  const purged = await moteurA.storage.purgeJournal({}, { retentionDays: 30 });
  assert.equal(purged.deleted, 2);
  const { rows: remaining } = await pool.query(`SELECT action FROM "${schemaA}"."2M_journal"`);
  assert.deepEqual(remaining.map((r) => r.action), ['recent.1']);

  // 5. Échec au milieu de withReceipt : rollback intégral, verrou relâché, puis 2e tentative réussit proprement !
  await assert.rejects(
    () => moteurA.storage.withReceipt(
      { scopeId: 's' },
      { requestKey: 'fail-then-ok', action: 'op', payload: { x: 1 } },
      async (c) => {
        await moteurA.storage.bumpVersion(c, '2M_seq_mapping', 'fail-scope');
        throw new Error('panne-simulee');
      },
    ),
    /panne-simulee/,
  );
  await moteurA.storage.database.transaction(async (c) => {
    assert.equal(await moteurA.storage.readVersion(c, '2M_seq_mapping', 'fail-scope'), 0);
  });
  const okAfterFail = await moteurA.storage.withReceipt(
    { scopeId: 's' },
    { requestKey: 'fail-then-ok', action: 'op', payload: { x: 1 } },
    async () => undefined,
  );
  assert.equal(okAfterFail.replayed, false);
  assert.equal(okAfterFail.result, null);
  const replayNull = await moteurA.storage.withReceipt(
    { scopeId: 's' },
    { requestKey: 'fail-then-ok', action: 'op', payload: { x: 1 } },
    async () => ({ never: true }),
  );
  assert.equal(replayNull.replayed, true);
  assert.equal(replayNull.result, null);

  // 6. Payload circulaire rejeté proprement sans StackOverflow silencieux.
  const circ = {};
  circ.self = circ;
  await assert.rejects(
    () => moteurA.storage.withReceipt({ scopeId: 's' }, { requestKey: 'circ', action: 'op', payload: circ }, async () => 1),
    /circulaire/i,
  );

  // 7. Retrait de l'instance A laisse l'instance B 100 % fonctionnelle et saine.
  const cEnd = await pool.connect();
  try {
    assert.equal(await _2m_uninstall(cEnd, { schema: schemaA, data: true }), true);
  } finally {
    cEnd.release();
  }
  assert.equal((await moteurB.coherence.checkIntegrity({}, { scope: 'schema' })).ok, true);
});

test('L01 STRESS · Assemblage hostile (conflits prises, pistons hors 7..9) et court-circuit gardes/suites 2M3', async () => {
  // Conflit prise `single`.
  assert.throws(
    () => _2m_assemble({
      providers: [
        { id: 'p1', '2M_EXT_T_host': () => 1 },
        { id: 'p2', '2M_EXT_T_host': () => 2 },
      ],
    }),
    /un autre fournisseur remplit déjà cette prise/,
  );

  // Piston SQL hôte tentant d'occuper un étage natif 1..6.
  assert.throws(
    () => _2m_assemble({
      providers: [{ id: 'p-bad', '2M_EXT_sql': [{ piston: '2M_EXT_3_vol', sql: 'SELECT 1' }] }],
    }),
    /exclusivement aux étages 7 à 9/,
  );

  // Lettre interdite A dans un fournisseur.
  assert.throws(
    () => _2m_assemble({ providers: [{ id: 'p-a', '2M_EXT_A_interdit': () => {} }] }),
    /table fermée C,G,H,L,T,P,R,E/,
  );

  // Prise inconnue dans une lettre de socket (C).
  assert.throws(
    () => _2m_assemble({ providers: [{ id: 'p-c', '2M_EXT_C_inexistant': {} }] }),
    /aucun organe monté ne déclare cette prise/,
  );

  // Court-circuit gardes/suites 2M3 : si garde 2 échoue, garde 3, save() et hooks ne tournent jamais ; before reste cloné intact.
  const order = [];
  const moteur = _2m_createEngine({
    providers: [{
      id: 'gh-test',
      '2M_EXT_G_first': { kind: 'item', mode: 'update', check: () => { order.push('g1'); } },
      '2M_EXT_G_second': {
        kind: 'item',
        mode: 'update',
        check: (fields, _b, { fail }) => {
          order.push('g2');
          if (fields.stop) fail('FORBIDDEN_BY_RULE', 'field.choice', { field: 'stop' });
        },
      },
      '2M_EXT_G_third': { kind: 'item', mode: 'update', check: () => { order.push('g3'); } },
      '2M_EXT_H_after': {
        kind: 'item',
        mode: 'update',
        after: (written, before) => {
          order.push(`h:${before.v}->${written.v}`);
        },
      },
    }],
  });

  await assert.rejects(
    () => moteur.objects.mutate({
      kind: 'item',
      mode: 'update',
      before: { v: 1 },
      fields: { stop: true },
      save: () => { order.push('save'); return { v: 2 }; },
    }),
    (err) => err.code === 'FORBIDDEN_BY_RULE',
  );
  assert.deepEqual(order, ['g1', 'g2']);

  order.length = 0;
  const orig = { v: 1 };
  await moteur.objects.mutate({
    kind: 'item',
    mode: 'update',
    before: orig,
    fields: { stop: false },
    save: () => {
      order.push('save');
      orig.v = 99;
      return orig;
    },
  });
  assert.deepEqual(order, ['g1', 'g2', 'g3', 'save', 'h:1->99']);
});

