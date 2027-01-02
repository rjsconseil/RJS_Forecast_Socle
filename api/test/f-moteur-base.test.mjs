// Moteur de Financement : sa base. Il s'installe dans son schéma, se met à niveau sans perdre une ligne, lit les tables d'un hôte à travers
// ses prises, se retire sans laisser de trace, et part seul dans une autre solution.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { f_createEngine } from '../../f_moteur/api/f_engine.mjs';
import { f_install, f_uninstall } from '../../f_moteur/base-de-donnees/f_installer.mjs';
import { f_assemble } from '../../f_moteur/shared/f_assembly.mjs';
import { F_GENERAL_ORGANS } from '../../f_moteur/shared/f_manifest.mjs';
import { cle, installer, ouvrirMoteur, ouvrirSchema } from './f-moteur-outils.mjs';

const ctx = { userId: 'nora' };
const MOTEUR = new URL('../../f_moteur/', import.meta.url).pathname;

/** Un travail dans une transaction que l'on défait toujours : personne d'autre ne voit ce qu'il pose. */
async function sansTrace(pool, travail) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    return await travail(client);
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}

test('Le moteur s’installe dans son seul schéma, reconnaît sa version, et signale ce qui porte son préfixe sans venir de lui', async (t) => {
  const { pool, schema, assembly, engine } = await ouvrirMoteur(t, {});
  const encore = await installer({ pool, schema }, assembly);
  assert.deepEqual([encore.changed, encore.previous], [false, encore.version], 'une base à jour n’est pas touchée');
  assert.match(encore.version, /^\d+\.\d+\.\d+\+[0-9a-f]{12}$/);
  assert.equal((await installer({ pool, schema }, assembly, { force: true })).changed, true);

  const { rows } = await pool.query('SELECT o.kind, count(*)::int AS n FROM (SELECT DISTINCT kind, name FROM "' + schema + '"."F_objects") o GROUP BY o.kind ORDER BY o.kind');
  assert.deepEqual(rows.map((r) => r.kind), ['function', 'procedure', 'table', 'trigger', 'view']);
  const { rows: ailleurs } = await pool.query(`SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = $1 AND c.relname !~ '^F_'`, [schema]);
  assert.deepEqual(ailleurs, [], 'tout ce que le moteur pose porte son préfixe');

  // Un intrus dans le schéma du moteur ou dans celui d'un hôte est vu ; un objet qui manque aussi.
  const integrite = (client) => client.query(`SELECT i.problem, i.kind, i.signature FROM "${schema}"."F_VIEW_integrity" i ORDER BY i.problem, i.kind, i.signature`).then((r) => r.rows.map((x) => `${x.problem} ${x.kind} ${x.signature}`));
  const vus = await sansTrace(pool, async (client) => {
    await client.query(`CREATE TABLE "${schema}"."F_perso" (id text); CREATE SCHEMA essai_hote_f; CREATE VIEW essai_hote_f.f_vue AS SELECT 1 AS un; CREATE FUNCTION essai_hote_f."F_calcul"() RETURNS integer LANGUAGE sql AS 'SELECT 1'; DROP VIEW "${schema}"."F_EXT_0_links" CASCADE`);
    return integrite(client);
  });
  assert.deepEqual(vus, ['intruder function essai_hote_f."F_calcul"()', 'intruder table "' + schema + '"."F_perso"', 'intruder view essai_hote_f.f_vue', `missing view "${schema}"."F_EXT_0_links"`]);
  await assert.rejects(sansTrace(pool, async (client) => {
    await client.query(`CREATE TABLE "${schema}"."F_perso" (id text)`);
    await f_install(client, { assembly, schema, force: true, transaction: false });
  }), /ne viennent pas du moteur.*F_perso/);

  // Une base d'une autre version, ou sans moteur, est refusée au premier appel ; rien n'est servi de travers.
  const servir = (options) => f_createEngine({ pool, schema, ...options }).envelopes.listEnvelopes(ctx);
  assert.deepEqual(await engine.envelopes.listEnvelopes(ctx), []);
  await assert.rejects(servir({ providers: [{ F_EXT_T_vocabulary: { source: { don: 'don' } } }] }), (err) => err.code === 'STORAGE_NOT_READY' && err.details.installed === encore.version);
  await assert.rejects(servir({ schema: 'essai_absent' }), (err) => err.code === 'STORAGE_NOT_READY' && err.details.installed === undefined);
});

test('Une remise à niveau à chaud, croisée par une lecture, se refait au lieu d’échouer', async (t) => {
  const { pool, schema, assembly } = await ouvrirMoteur(t, {});
  const client = await pool.connect();
  const poser = (refus, options = {}) => f_install({
    async query(sql, valeurs) {
      // Le même refus que PostgreSQL quand deux transactions s'attendent l'une l'autre, au milieu de l'installation.
      if (refus.reste > 0 && /F_TRIG_versions/.test(sql)) { refus.reste -= 1; await client.query("DO $$ BEGIN RAISE EXCEPTION 'deadlock detected' USING ERRCODE = '40P01'; END $$"); }
      return client.query(sql, valeurs);
    },
  }, { assembly, schema, force: true, ...options });
  try {
    const refus = { reste: 2 };
    assert.equal((await poser(refus)).changed, true);
    assert.equal(refus.reste, 0);
    await assert.rejects(poser({ reste: 99 }), /deadlock/, 'un blocage qui dure reste dit');
    await client.query('BEGIN');
    await assert.rejects(poser({ reste: 1 }, { transaction: false }), /deadlock/, 'dans la transaction d’un autre, c’est à lui de refaire');
    await client.query('ROLLBACK');
  } finally {
    client.release();
  }
});

test('Une version suivante garde les lignes, et leur donne la forme d’aujourd’hui', async (t) => {
  const { schema, pool } = ouvrirSchema(t);
  const notes = (fields, plus = {}) => f_assemble({ organs: [...F_GENERAL_ORGANS, { code: 'F11', id: 'notes', part: 'general', requires: ['objects'], label: 'Notes', purpose: 'Notes', kinds: { note: { collection: 'notes', table: 'F_notes', prefix: 'note', label: 'Note', fields, ...plus } } }] });
  const premiere = await installer({ pool, schema }, notes({ texte: 'text', rang: 'integer' }));
  await pool.query(`INSERT INTO "${schema}"."F_notes" (id, user_id, revision, texte) VALUES ('n1', 'nora', 1, 'bonjour'), ('n2', 'nora', 1, 'au revoir')`);
  const lignes = () => pool.query(`SELECT * FROM "${schema}"."F_notes" ORDER BY id`).then((r) => r.rows.map(({ id, texte, rang, important }) => ({ id, texte, rang, important })));

  const seconde = await installer({ pool, schema }, notes({ texte: 'text!', rang: 'integer>=1=1', important: 'boolean=false' }, { details: { auteurs: { table: 'F_note_authors', shape: 'map', key: 'nom', value: 'pages', type: 'integer>=0' } } }));
  assert.equal(seconde.previous, premiere.version);
  assert.deepEqual(await lignes(), [{ id: 'n1', texte: 'bonjour', rang: 1, important: false }, { id: 'n2', texte: 'au revoir', rang: 1, important: false }]);
  await assert.rejects(pool.query(`UPDATE "${schema}"."F_notes" SET texte = NULL`), /null/);
  await assert.rejects(pool.query(`UPDATE "${schema}"."F_notes" SET rang = 0`), /check/);

  // Un type qui change, ou une obligation que les lignes ne tiennent pas, arrête tout : la base reste dans sa version.
  await assert.rejects(installer({ pool, schema }, notes({ texte: 'integer' })), /F_notes\.texte \(text au lieu de integer\)/);
  await pool.query(`ALTER TABLE "${schema}"."F_notes" ALTER COLUMN texte DROP NOT NULL; UPDATE "${schema}"."F_notes" SET texte = NULL WHERE id = 'n2'`);
  await assert.rejects(installer({ pool, schema }, notes({ texte: 'text!', titre: 'text' })), /étape « tables »/);
  assert.equal((await installer({ pool, schema }, notes({ texte: 'text!', rang: 'integer>=1=1', important: 'boolean=false' }, { details: { auteurs: { table: 'F_note_authors', shape: 'map', key: 'nom', value: 'pages', type: 'integer>=0' } } }))).changed, false);
  await installer({ pool, schema }, notes({ texte: 'text', rang: 'integer' }));
  assert.deepEqual((await lignes()).map((l) => l.texte), ['bonjour', null], 'revenir en arrière ne perd rien non plus');
});

test('Un hôte branche ses propres tables : le moteur les lit, les surveille, et ne garde aucune copie', async (t) => {
  const lieu = ouvrirSchema(t);
  const chez = (table) => `"${lieu.hote}"."${table}"`;
  await lieu.pool.query(`CREATE SCHEMA "${lieu.hote}";
    CREATE TABLE ${chez('projets')} (id text PRIMARY KEY, proprietaire text NOT NULL, enveloppe text);
    CREATE TABLE ${chez('paiements')} (id text PRIMARY KEY, user_id text NOT NULL, projet text NOT NULL REFERENCES ${chez('projets')}, montant integer NOT NULL, jour date NOT NULL, paye boolean NOT NULL);
    CREATE VIEW ${chez('paiements_utiles')} AS SELECT p.* FROM ${chez('paiements')} p WHERE p.montant <> 0;`);
  const branches = [
    { bus: 'F_EXT_0_links', from: `${chez('projets')} p WHERE p.enveloppe IS NOT NULL`, select: { user_id: 'p.proprietaire', envelope_id: 'p.enveloppe', container_id: 'p.id' } },
    { bus: 'F_EXT_0_movements', from: `${chez('paiements_utiles')} m`, select: { user_id: 'm.user_id', id: 'm.id', container_id: 'm.projet', item_type: 'NULL', item_id: 'NULL', direction: '@code(direction.charge)', amount_cents: 'm.montant * 100', planned_amount_cents: 'm.montant * 100', imputation_date: 'm.jour', effective_date: 'm.jour', settled: 'm.paye' } },
  ];
  const providers = [{ id: 'chantier', F_EXT_sql: branches }];
  const assembly = f_assemble({ providers, locale: 'fr' });
  await installer(lieu, assembly);
  const engine = f_createEngine({ assembly, ...lieu, today: () => '2026-11-10' });
  const { envelope: { id } } = await engine.envelopes.createEnvelope(ctx, { requestKey: cle(), targetType: 'chantier', amount: 500, allocationDate: '2026-11-01' });
  const paye = async () => (await engine.envelopes.readEnvelope(ctx, id)).figures.paidCents;
  assert.equal(await paye(), 0);
  await lieu.pool.query(`INSERT INTO ${chez('projets')} VALUES ('p1', 'nora', '${id}')`);
  await lieu.pool.query(`INSERT INTO ${chez('paiements')} VALUES ('m1', 'nora', 'p1', 40, '2026-11-05', true), ('m2', 'nora', 'p1', 60, '2026-11-06', false)`);
  assert.equal(await paye(), 4000, 'une écriture de l’hôte périme les résultats gardés');
  await lieu.pool.query(`UPDATE ${chez('paiements')} SET paye = true`);
  assert.equal(await paye(), 10000);
  await lieu.pool.query(`DELETE FROM ${chez('paiements')} WHERE id = 'm1'`);
  assert.equal(await paye(), 6000);
  await lieu.pool.query(`TRUNCATE ${chez('paiements')}`);
  assert.equal(await paye(), 0);
  await assert.rejects(engine.storage.feed(ctx, { into: 'movements', rows: [] }), { code: 'FORBIDDEN_BY_RULE' });
  assert.equal((await engine.storage.feed(ctx, { into: 'series', rows: [] })).written, 0, 'une prise que l’hôte n’a pas branchée garde sa boîte');

  // Le moteur parti, l'hôte retrouve ses tables sans un déclencheur de plus ; ses données de financement restent, ou partent si on le demande.
  const retirer = async (options) => {
    const client = await lieu.pool.connect();
    try { return await f_uninstall(client, { schema: lieu.schema, ...options }); } finally { client.release(); }
  };
  assert.equal(await retirer({}), true);
  const capteurs = await lieu.pool.query(`SELECT t.tgname FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgrelid IN ('${chez('paiements')}'::regclass, '${chez('projets')}'::regclass)`);
  assert.deepEqual(capteurs.rows, []);
  await assert.rejects(f_createEngine({ assembly, ...lieu }).envelopes.listEnvelopes(ctx), { code: 'STORAGE_NOT_READY' });
  await installer(lieu, assembly);
  assert.equal((await f_createEngine({ assembly, ...lieu }).envelopes.listEnvelopes(ctx)).length, 1, 'les données attendaient le retour du moteur');
  assert.equal(await retirer({ data: true }), true);
  assert.equal(await retirer({ data: true }), false, 'il n’y a plus rien à retirer');
  assert.deepEqual((await lieu.pool.query('SELECT to_regnamespace($1) AS lieu', [`"${lieu.schema}"`])).rows, [{ lieu: null }]);
});

test('Le dossier f_moteur part seul : copié ailleurs, il s’installe et sert avec PostgreSQL pour seul besoin', async (t) => {
  const fichiers = readdirSync(MOTEUR, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
  assert.ok(fichiers.length > 50);
  for (const fichier of fichiers) {
    const court = fichier.slice(MOTEUR.length);
    assert.match(court.split('/').at(-1), /^f_[a-z_]+\.(mjs|sql)$|^F_EXT_[0-9]_[a-z_]+\.sql$/, court);
    if (!fichier.endsWith('.mjs')) continue;
    for (const [, cible] of readFileSync(fichier, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"`]([^'"`]+)['"`]/g)) {
      const dedans = cible.startsWith('.') && new URL(cible.replaceAll(/\$\{\w+\}/g, 'x'), `file://${fichier}`).pathname.startsWith(MOTEUR);
      assert.ok(dedans || cible.startsWith('node:'), `${court} sort du moteur : ${cible}`);
    }
  }

  const ailleurs = mkdtempSync(join(tmpdir(), 'moteur-seul-'));
  t.after(() => rmSync(ailleurs, { recursive: true, force: true }));
  cpSync(MOTEUR, join(ailleurs, 'finances'), { recursive: true });
  const racine = new URL('../../node_modules/', import.meta.url).pathname;
  symlinkSync(racine, join(ailleurs, 'node_modules'));
  const { schema } = ouvrirSchema(t);
  writeFileSync(join(ailleurs, 'essai.mjs'), `import pg from 'pg';
import { f_createEngine } from './finances/api/f_engine.mjs';
import { f_install, f_uninstall } from './finances/base-de-donnees/f_installer.mjs';
const pool = new pg.Pool({ connectionString: process.env.BASE, options: '-c search_path=' });
const schema = process.env.SCHEMA;
const engine = f_createEngine({ pool, schema, locale: 'en' });
const client = await pool.connect();
await f_install(client, { assembly: engine.assembly, schema });
const ctx = { userId: 'ana' };
const opened = await engine.services.handle(ctx, { method: 'POST', path: '/envelopes', body: { requestKey: 'first-request', targetType: 'boat', amount: 250 } });
await engine.services.handle(ctx, { method: 'POST', path: \`/envelopes/\${opened.envelope.id}/overruns\`, body: { requestKey: 'second-request', reason: 'enveloppe', amount: 50, approve: true } });
const { figures } = await engine.services.handle(ctx, { method: 'GET', path: \`/envelopes/\${opened.envelope.id}\` });
const { objects, checks } = await engine.services.inspect(ctx);
await f_uninstall(client, { schema, data: true });
const { rows: [left] } = await client.query('SELECT to_regnamespace($1) IS NULL AS clean', ['"' + schema + '"']);
client.release();
await pool.end();
console.log(JSON.stringify({ ceiling: figures.ceilingCents, status: figures.statusLabel, objects, anomalies: checks.flatMap((c) => c.anomalies), clean: left.clean }));
`);
  const sortie = execFileSync(process.execPath, ['essai.mjs'], { cwd: ailleurs, encoding: 'utf8', env: { PATH: process.env.PATH, BASE: adresseDesEssais(), SCHEMA: schema } });
  assert.deepEqual(JSON.parse(sortie), { ceiling: 30000, status: 'Active', objects: [], anomalies: [], clean: true });
});
