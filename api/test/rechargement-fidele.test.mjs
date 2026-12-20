import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../base-de-donnees/installation/base-essai.mjs';
import { rechargerDepuis } from '../../base-de-donnees/installation/recharger.mjs';

test('migration : préserve les grands entiers et les séquences, refuse les tables oubliées', async t => {
  async function ouvrir() {
    const base = await ouvrirBaseEssai({ installer: false });
    const client = new pg.Client({ connectionString: base.url });
    await client.connect();
    t.after(async () => { await client.end(); await base.supprimer(); });
    await client.query('CREATE TABLE "TEST_entiers" (id bigserial PRIMARY KEY, valeur bigint NOT NULL)');
    return { client, url: base.url };
  }
  const source = await ouvrir();
  const cible = await ouvrir();
  const plan = [{ table: 'TEST_entiers' }];
  await source.client.query('INSERT INTO "TEST_entiers" (id,valeur) SELECT n,9007199254740992::bigint+n FROM generate_series(1,2001) n');
  await rechargerDepuis(source.url, cible.client, plan);
  const { rows } = await cible.client.query('SELECT valeur FROM "TEST_entiers" WHERE id = 2001');
  assert.equal(rows[0].valeur, '9007199254742993');
  const insertion = await cible.client.query('INSERT INTO "TEST_entiers" (valeur) VALUES (0) RETURNING id');
  assert.equal(insertion.rows[0].id, '2002');
  await source.client.query('CREATE TABLE "TEST_oublie" AS SELECT 1 AS id');
  await assert.rejects(rechargerDepuis(source.url, cible.client, plan), /table non reprise TEST_oublie/);
});
