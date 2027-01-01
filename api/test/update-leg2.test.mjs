// Mise à jour sur place de la jambe 2 (base:mettre-a-jour -- --jambe2) : le reste de la base ne bouge pas, les données de la jambe 2
// suivent, un écart ailleurs arrête tout avant d'écrire, un échec en cours de route rend la base d'avant.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { avecBase, avecClient } from '../../base-de-donnees/scripts/sauvegarde.mjs';
import { LEG2_SCHEMAS, updateLeg2 } from '../../base-de-donnees/scripts/update-leg2.mjs';
import { verifier } from '../../base-de-donnees/scripts/verifier.mjs';

const q = (name) => `"${name}"`;
const OLD = 'ancienne-version';

test('Jambe 2 mise à jour sur place : données gardées, reste de la base intact, retour en arrière au moindre échec', async (t) => {
  const maintenance = adresseDesEssais();
  const name = `essai_jambe2_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  await avecClient(maintenance, (c) => c.query(`CREATE DATABASE ${q(name)} TEMPLATE template0`));
  t.after(async () => {
    for (const base of [name, `${name}_modele`]) await avecClient(maintenance, (c) => c.query(`DROP DATABASE IF EXISTS ${q(base)} WITH (FORCE)`));
  });
  const url = avecBase(maintenance, name);
  await installer(url);

  const one = (sql, values) => avecClient(url, async (c) => Object.values((await c.query(sql, values)).rows[0])[0]);
  const run = (sql) => avecClient(url, (c) => c.query(sql));
  const schemas = () => one(`SELECT array_agg(nspname::text ORDER BY nspname) FROM pg_namespace WHERE nspname ~ '^(${LEG2_SCHEMAS.join('|')})'`);
  const publicOids = () => one(`SELECT md5(string_agg(c.oid || ':' || c.relfilenode, ',' ORDER BY c.oid)) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname IN ('public', 'Financement', '2IAM')`);

  // Une base d'une version précédente : des données des deux côtés, et une table de la jambe 2 qui n'existe pas encore.
  await run(`INSERT INTO "M_partitions" (user_id, revision) VALUES ('usr_essai', 4);
    INSERT INTO "Program"."M_partitions" (user_id, revision) VALUES ('usr_essai', 9);
    INSERT INTO "Program"."M_store" (key, value) VALUES ('essai', '"garde"');
    DROP TABLE "Program"."MP_tasks" CASCADE;
    UPDATE "M_store" SET value = '"${OLD}"' WHERE key = '@installation';
    UPDATE "Program"."M_store" SET value = '"${OLD}"' WHERE key = '@installation';
    CREATE OR REPLACE FUNCTION "M_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '${OLD}'::text $$`);
  const oids = await publicOids();
  const untouched = async () => {
    assert.deepEqual(await schemas(), [...LEG2_SCHEMAS].sort());
    assert.equal(await one('SELECT value FROM "M_store" WHERE key = \'@installation\''), `"${OLD}"`);
    assert.equal(await one('SELECT "M_FUNC_version_code"()'), OLD);
    assert.equal(await one(`SELECT to_regclass('"Program"."MP_tasks"') IS NULL`), true);
    assert.equal(await one(`SELECT revision::int FROM "Program"."M_partitions" WHERE user_id = 'usr_essai'`), 9);
  };

  // Autre chose que la jambe 2 a changé : refus avant d'écrire, et l'essai à blanc le dit sans rien toucher.
  await run('CREATE TABLE public."ZZ_inconnue" (id text PRIMARY KEY)');
  await assert.rejects(updateLeg2(url), /n'a pas été modifiée.*ZZ_inconnue/);
  const dry = await updateLeg2(url, { dryRun: true });
  assert.equal(dry.updated, false);
  assert.ok(dry.gaps.some((gap) => gap.includes('ZZ_inconnue')));
  await untouched();
  await run('DROP TABLE public."ZZ_inconnue"');

  // Une ligne d'inventaire absente n'arrête rien si l'objet est là ; une procédure d'ailleurs n'est laissée que si elle est nommée.
  const PURGE = '2IAM.2M_PROC_purger_journal';
  const purge = () => one(`SELECT md5(prosrc) FROM pg_proc WHERE proname = '2M_PROC_purger_journal'`);
  await run(`DELETE FROM "M_sql_objects" WHERE nom = 'M_runs_started_at';
    CREATE OR REPLACE PROCEDURE "2IAM"."2M_PROC_purger_journal"(p_retention_days integer DEFAULT 30, INOUT p_deleted bigint DEFAULT 0, p_lot integer DEFAULT 50000)
      LANGUAGE plpgsql AS $$ BEGIN p_deleted := 0; END $$`);
  const kept = await purge();
  const leave = [PURGE];
  await assert.rejects(updateLeg2(url), /1 écart\(s\)\) : différent : fonction 2IAM\.2M_PROC_purger_journal/);
  await untouched();

  // Un échec après la réinstallation : les anciens schémas reprennent leur place.
  await assert.rejects(updateLeg2(url, { leave, beforeVerify: async () => { throw new Error('panne'); } }), /retrouvé son état d'avant : panne/);
  await untouched();

  // Les tables de Ticketing et de Connaissance telles qu'une base d'avant le 1/1/2027 les porte : autre nom, autre schéma.
  await run(`INSERT INTO "Knowledge"."KB_articles" (id, user_id, revision, code, title, tags) VALUES ('kba_essai', 'usr_essai', 2, 'KB-1', 'Panne réseau', ARRAY['x']);
    INSERT INTO "Ticketing"."TCK_tickets" (id, user_id, revision, code, title, status, "kbArticleId") VALUES ('tck_essai', 'usr_essai', 3, 'TCK-1', 'Coupure', 'resolu', 'kba_essai');
    INSERT INTO "Ticketing"."TCK_events" (id, user_id, revision, "ticketId", message) VALUES ('tev_essai', 'usr_essai', 1, 'tck_essai', 'Ouvert')`);
  const sisters = (names) => one(`SELECT jsonb_agg(x ORDER BY x->>'id') FROM (${names.map((n) => `SELECT to_jsonb(t) AS x FROM ${n} t`).join(' UNION ALL ')}) s`);
  const before = await sisters(['"Knowledge"."KB_articles"', '"Ticketing"."TCK_tickets"', '"Ticketing"."TCK_events"']);
  await run(['tickets', 'events'].map((n) => `ALTER TABLE "Ticketing"."TCK_${n}" RENAME TO "EP_TCK_${n}"; ALTER TABLE "Ticketing"."EP_TCK_${n}" SET SCHEMA "Operations"`)
    .concat(['spaces', 'articles', 'revisions'].map((n) => `ALTER TABLE "Knowledge"."KB_${n}" RENAME TO "PRG_kb_${n}"; ALTER TABLE "Knowledge"."PRG_kb_${n}" SET SCHEMA "Program"`))
    .concat('DROP SCHEMA "Ticketing"; DROP SCHEMA "Knowledge"').join('; '));

  const report = await updateLeg2(url, { leave });
  assert.equal(report.updated, true);
  assert.equal(report.keptSchemas.length, LEG2_SCHEMAS.length - 2);
  assert.equal(report.left.length, 2, 'les deux écarts laissés sont dits');
  assert.equal(await purge(), kept, 'la procédure laissée n’est pas réécrite');
  assert.equal(await one(`SELECT count(*)::int FROM "M_sql_objects" WHERE nom = 'M_runs_started_at'`), 0);
  assert.deepEqual(await sisters(['"Knowledge"."KB_articles"', '"Ticketing"."TCK_tickets"', '"Ticketing"."TCK_events"']), before);
  assert.equal(await one(`SELECT to_regclass('"Operations"."EP_TCK_tickets"') IS NULL AND to_regclass('"Program"."PRG_kb_articles"') IS NULL`), true);
  assert.equal((await verifier(url)).aJour, true);
  assert.equal(await one(`SELECT to_regclass('"Program"."MP_tasks"') IS NOT NULL`), true);
  assert.equal(await one(`SELECT revision::int FROM "Program"."M_partitions" WHERE user_id = 'usr_essai'`), 9);
  assert.equal(await one(`SELECT value FROM "Program"."M_store" WHERE key = 'essai'`), '"garde"');
  assert.equal(await one(`SELECT revision::int FROM "M_partitions" WHERE user_id = 'usr_essai'`), 4);
  assert.equal(await publicOids(), oids, 'le reste de la base n’est ni recopié ni réécrit');
  assert.equal(await one('SELECT count(*)::int FROM pg_database WHERE datname = $1', [`${name}_modele`]), 0);

  // La fois suivante, les schémas gardés laissent la place aux nouveaux : il n'y en a jamais qu'un jeu.
  const again = await updateLeg2(url, { leave });
  assert.deepEqual([...again.droppedKept].sort(), [...report.keptSchemas].sort());
  assert.equal((await schemas()).length, LEG2_SCHEMAS.length * 2);
});
