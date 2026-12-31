// Mise à niveau sur place (base:renommer-moteur) : une base aux anciens noms français prend les noms anglais sans recopier
// ses données, garde les formules réglées, et ne change en rien au premier écart avec une base modèle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { ENGINE_NAMES } from '../../base-de-donnees/installation/engine-names.mjs';
import { renameEngine, schemasToRename, structure } from '../../base-de-donnees/installation/rename-engine.mjs';
import { avecBase, avecClient } from '../../base-de-donnees/scripts/sauvegarde.mjs';
import { verifier } from '../../base-de-donnees/scripts/verifier.mjs';

const OLD_NAMES = new Map([...ENGINE_NAMES].map(([old, name]) => [name, old]));
const q = (name) => `"${name}"`;
const backward = (text) => text.replace(/(?<![A-Za-z0-9_])[Mm]_\w+/g, (word) => OLD_NAMES.get(word) ?? word);

/** Rend à une base neuve les anciens noms français : tables, vues, fonctions, déclencheurs et ce que les catalogues citent. */
async function backToFrench(client) {
  const functions = [...(await structure(client)).values()].filter((o) => o.kind === 'fonction');
  const rows = async (sql) => (await client.query(sql)).rows;
  for (const t of await rows(`SELECT n.nspname AS s, c.relname AS t, tg.tgname AS name FROM pg_trigger tg JOIN pg_class c ON c.oid = tg.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace WHERE NOT tg.tgisinternal`)) {
    if (OLD_NAMES.has(t.name)) await client.query(`ALTER TRIGGER ${q(t.name)} ON ${q(t.s)}.${q(t.t)} RENAME TO ${q(OLD_NAMES.get(t.name))}`);
  }
  for (const f of await rows(`SELECT p.proname AS name, p.oid::regprocedure::text AS signature FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname IN ('public', 'Program')`)) {
    if (OLD_NAMES.has(f.name)) await client.query(`ALTER ROUTINE ${f.signature} RENAME TO ${q(OLD_NAMES.get(f.name))}`);
  }
  for (const r of await rows(`SELECT n.nspname AS s, c.relname AS name, c.relkind AS kind FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname IN ('public', 'Program') AND c.relkind IN ('r', 'v', 'i')`)) {
    if (OLD_NAMES.has(r.name)) await client.query(`ALTER ${{ r: 'TABLE', v: 'VIEW', i: 'INDEX' }[r.kind]} ${q(r.s)}.${q(r.name)} RENAME TO ${q(OLD_NAMES.get(r.name))}`);
  }
  await client.query('SET check_function_bodies = off');
  for (const f of functions) if (backward(f.text) !== f.text) await client.query(backward(f.text));
  await client.query(`UPDATE "M_procedures" SET "tablesVersionnees" = array_replace("tablesVersionnees", 'M_settings', 'M_reglages')`);
}

test('Renommage sur place : données et formules réglées gardées, structure d’une base neuve, rien au moindre écart', async (t) => {
  const maintenance = adresseDesEssais();
  const name = `essai_renommage_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  await avecClient(maintenance, (c) => c.query(`CREATE DATABASE ${q(name)} TEMPLATE template0`));
  t.after(() => avecClient(maintenance, (c) => c.query(`DROP DATABASE IF EXISTS ${q(name)} WITH (FORCE)`)));
  const url = avecBase(maintenance, name);
  await installer(url);
  const reference = await avecClient(url, structure);

  await avecClient(url, async (c) => {
    // Une formule réglée par l'utilisateur est compilée dans les fonctions qui la lisent.
    await c.query(`INSERT INTO "M_formulas" (cle, formule, sql, origine, sorte, decimales, entrees)
      SELECT cle, '0 + ' || formule, '(0 + ' || sql || ')', false, sorte, decimales, entrees FROM "M_formulas" WHERE cle = 'budget.paye' AND origine`);
    await c.query(`INSERT INTO "REG_parameters" (id, key, value, "isDefault")
      SELECT 'par_essai', 'calcul.budget.paye', to_jsonb(formule), false FROM "M_formulas" WHERE cle = 'budget.paye' AND NOT origine`);
    await c.query(`INSERT INTO "M_versions" (user_id, table_name, ver) VALUES ('usr_essai', 'M_objet_meta', 7)`);
  });
  await avecClient(url, backToFrench);

  await avecClient(url, async (c) => {
    assert.deepEqual(await schemasToRename(c), ['Program', 'public']);
    // Un objet inconnu du modèle : tout est annulé.
    await c.query('CREATE TABLE public."ZZ_inconnue" (id text PRIMARY KEY)');
    await assert.rejects(renameEngine(c, reference), /n'a pas été modifiée.*ZZ_inconnue/);
    assert.deepEqual(await schemasToRename(c), ['Program', 'public']);
    await c.query('DROP TABLE public."ZZ_inconnue"');

    // Un reste connu d'une ancienne version sans déclencheur dépendant est supprimé proprement et signalé.
    await c.query(`CREATE FUNCTION public."FUNC_FN_trig_recompile_moteur"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NULL; END $$`);

    // Un moteur de Financement installé dans une autre version est remis à niveau dans la même opération, données gardées.
    await c.query(`INSERT INTO "Financement"."F_envelopes" (id, user_id, revision) VALUES ('env_essai', 'usr_essai', 1)`);
    await c.query(`CREATE OR REPLACE FUNCTION "Financement"."F_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT '1.0.0+ancienne'::text $$`);

    const report = await renameEngine(c, reference);
    assert.deepEqual(report.financing.map(({ schema, previous }) => [schema, previous]), [['Financement', '1.0.0+ancienne']]);
    assert.equal(Object.values((await c.query(`SELECT count(*)::int FROM "Financement"."F_envelopes" WHERE id = 'env_essai'`)).rows[0])[0], 1);
    assert.deepEqual(report.droppedLeftovers, ['fonction public.FUNC_FN_trig_recompile_moteur()']);
    assert.deepEqual(report.leftovers, []);
    assert.equal(
      Object.values((await c.query(`SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname = 'FUNC_FN_trig_recompile_moteur'`)).rows[0])[0],
      0,
    );
    assert.equal(report.renamed, true);
    assert.ok(report.customFormulas.length > 0 && report.customFormulas.every((key) => key.startsWith('fonction public.FUNC_')), report.customFormulas.join());
    assert.deepEqual(await schemasToRename(c), []);
    const one = async (sql) => Object.values((await c.query(sql)).rows[0])[0];
    assert.equal(await one(`SELECT ver::int FROM "M_versions" WHERE user_id = 'usr_essai' AND table_name = 'M_object_meta'`), 7);
    assert.equal(await one(`SELECT count(*)::int FROM "M_formulas" WHERE cle = 'budget.paye' AND NOT origine`), 1);
    assert.equal(await one(`SELECT count(*)::int FROM "M_procedures" WHERE 'M_reglages' = ANY("tablesVersionnees")`), 0);
    assert.deepEqual(await renameEngine(c, reference), { renamed: false, schemas: [] });
  });
  assert.equal((await verifier(url)).aJour, true);
});
