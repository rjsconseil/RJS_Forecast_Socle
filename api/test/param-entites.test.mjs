import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../base-de-donnees/installation/base-essai.mjs';
import { installer, planDInstallation } from '../../base-de-donnees/installation/installer.mjs';

test('Entités · mêmes relations dans le catalogue, les clés et le contrôle des orphelins', async t => {
  const base = await ouvrirBaseEssai();
  t.after(() => base.supprimer());
  const c = new pg.Client({ connectionString: base.url });
  await c.connect();
  try {
    const { rows: liens } = await c.query(`SELECT r.nom, r.table_name, r.target_table, r.field_key,
      k.conname, k.convalidated, k.condeferrable, k.condeferred, k.confrelid = to_regclass(quote_ident(r.target_table)) AS cible
      FROM "PARAM_relations" r LEFT JOIN pg_constraint k
      ON k.conrelid = to_regclass(quote_ident(r.table_name)) AND k.conname = r.nom AND k.contype = 'f'`);
    const plan = await planDInstallation();
    assert.equal(liens.length, plan.flatMap(t => t.foreignKeys).length);
    assert.ok(liens.every(l => l.nom === l.conname && l.convalidated && l.condeferrable && l.condeferred && l.cible));
    const { rows: champs } = await c.query(`SELECT e.table_name, f.nom, a.attnotnull
      FROM "PARAM_entites" e CROSS JOIN LATERAL unnest(e.obligatoires) f(nom)
      LEFT JOIN pg_attribute a ON a.attrelid = to_regclass(quote_ident(e.table_name)) AND a.attname = f.nom`);
    assert.ok(champs.length > 20 && champs.every(r => r.attnotnull));
    await c.query('BEGIN');
    await c.query(`INSERT INTO "FN_envelope_returns" (id,user_id,revision,"envelopeId") VALUES ('r','u',1,'introuvable')`);
    assert.deepEqual((await c.query('SELECT collection, champ, cible FROM "VIEW_PARAM_orphelins"')).rows,
      [{ collection: 'envelopeReturns', champ: 'envelopeId', cible: 'introuvable' }]);
    await c.query('ROLLBACK');
  } finally { await c.end(); }
});

test('Présence progressive · une ancienne ligne incomplète est conservée, une nouvelle est refusée', async t => {
  const base = await ouvrirBaseEssai({ installer: false });
  t.after(() => base.supprimer());
  const resultat = await installer(base.url, { recharger: async c => {
    await c.query(`INSERT INTO "MB_budget_caps" (id,user_id,revision) VALUES ('ancien','u',1)`);
    return {};
  } });
  assert.equal(resultat.garantiesNonValidees, 1);
  const c = new pg.Client({ connectionString: base.url });
  await c.connect();
  try {
    assert.equal((await c.query('SELECT id FROM "MB_budget_caps"')).rowCount, 1);
    await assert.rejects(c.query(`INSERT INTO "MB_budget_caps" (id,user_id,revision) VALUES ('nouveau','u',1)`), { code: '23514' });
  } finally { await c.end(); }
});
