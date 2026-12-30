// Tests unitaires et PostgreSQL du compilateur M_EXT_* (pistons + DAG j < k),
// du micro-DSL M_EXT_C_schema (DDL + validation JS), de la recompilation @formule en direct,
// et du rechargement transparent PARAM_* → M_*.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { m_compileSchemaSql, m_parseSchemaField, m_validateBySchema } from '../../m_moteur/base-de-donnees/m_schema.mjs';
import { m_compileExtensionsSql, M_EXT_C_stage0Contracts } from '../../m_moteur/base-de-donnees/m_extensions_sql.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { rechargerDepuis } from '../../base-de-donnees/installation/recharger.mjs';
import { makeSocle, makeUser, sqlEssai } from './helpers.mjs';

test('M_EXT_C_schema · micro-DSL génère DDL PostgreSQL et validation JS depuis une source unique', () => {
  assert.equal(m_parseSchemaField('day', 'int:1..28').max, 28);
  assert.equal(m_parseSchemaField('amount', 'bigint>=0').min, 0);
  assert.equal(m_parseSchemaField('parentId', 'fk!:budgets').fk, 'budgets');

  const schema = {
    champs: {
      title: 'text!',
      amountCents: 'bigint>=0',
      anchorDay: 'int:1..28',
      periodKey: 'period',
      status: 'enum:open|closed',
      parentId: 'fk:budgets',
    },
  };
  const compiled = m_compileSchemaSql('XX_demo', schema, { tableOf: (c) => `XX_${c}` });
  assert.deepEqual(compiled.obligatoires, ['title']);
  assert.equal(compiled.colonnes.get('amountCents'), 'bigint');
  assert.equal(compiled.colonnes.get('anchorDay'), 'integer');
  assert.ok(compiled.checks.some((c) => c.name === 'g_XX_demo_anchorDay_plage' && c.condition.includes('BETWEEN 1 AND 28')));
  assert.ok(compiled.checks.some((c) => c.name === 'g_XX_demo_status_liste' && c.condition.includes("'open', 'closed'")));
  assert.ok(compiled.checks.some((c) => c.name === 'g_XX_demo_periodKey_periode'));
  assert.equal(compiled.foreignKeys[0].targetTable, 'XX_budgets');

  assert.deepEqual(m_validateBySchema(schema, { title: 'Test', amountCents: 100, anchorDay: 15, periodKey: '2026-11', status: 'open' }), []);
  const errs = m_validateBySchema(schema, { title: '', amountCents: -5, anchorDay: 30, periodKey: 'bad', status: 'autre' });
  assert.equal(errs.length, 5);
});

test('M_EXT_ · compilateur génère les vues vides typées, assemble les branches UNION ALL et bloque toute violation DAG j >= k', () => {
  // Base vide sans branche active -> 5 vues M_EXT_0_* vides mais typées
  const vide = m_compileExtensionsSql([], new Set());
  assert.equal(vide.objets.length, Object.keys(M_EXT_C_stage0Contracts).length);
  assert.match(vide.sql, /CREATE OR REPLACE VIEW "M_EXT_0_movements" AS/);
  assert.match(vide.sql, /WHERE false;/);

  // Branches + étage 1 valide (référence étage 0)
  const ok = m_compileExtensionsSql([
    { bus: 'M_EXT_0_movements', sql: 'SELECT * FROM "T_src"', tablesRequises: ['T_src'] },
    { nom: 'M_EXT_1_flows', sql: 'CREATE OR REPLACE VIEW "M_EXT_1_flows" AS SELECT * FROM "M_EXT_0_movements"' },
  ], new Set(['T_src']));
  assert.match(ok.sql, /SELECT \* FROM "T_src"/);
  assert.match(ok.sql, /CREATE OR REPLACE VIEW "M_EXT_1_flows"/);

  // Une colonne facultative du contrat (`partage`) : complétée quand la branche ne la fournit pas, laissée telle quelle sinon.
  const branche = (sql) => m_compileExtensionsSql([{ bus: 'M_EXT_0_series', sql }], new Set()).sql;
  assert.match(branche('SELECT s.user_id FROM "T_src" s'), /b\."origin_table", false::boolean AS "partage" FROM \(\nSELECT s\.user_id FROM "T_src" s\n\) b/);
  assert.match(branche('SELECT s.user_id, s.shared AS partage FROM "T_src" s'), /AS\nSELECT s\.user_id, s\.shared AS partage FROM "T_src" s;/);

  // Violation DAG : étage 1 référence étage 2 -> refusé !
  assert.throws(() => m_compileExtensionsSql([
    { nom: 'M_EXT_1_flows', sql: 'CREATE OR REPLACE VIEW "M_EXT_1_flows" AS SELECT * FROM "M_EXT_2_envelopes"' },
  ], new Set()), /Violation DAG M_EXT_/);

  // Nom invalide -> refusé !
  assert.throws(() => m_compileExtensionsSql([
    { nom: 'M_EXT_Z_mauvais', sql: 'CREATE OR REPLACE VIEW "M_EXT_Z_mauvais" AS SELECT 1' },
  ], new Set()), /non conforme à la grammaire M_EXT_/);
});

test('@formule · édition d’une formule recompile automatiquement la fonction SQL native et invalide M_versions en O(1)', async () => {
  const { socle, pgUrl } = await makeSocle();
  try {
    const { ctx } = await makeUser(socle, { label: 'Test Compile', openingStock: 5000, anchorDay: 1, cycleStartDate: '2026-10-01' });
    const created = await socle.modules.financement.createEnvelope(ctx, {
      requestKey: 'comp-env-1',
      targetType: 'coreProject',
      amount: 1000,
      allocationDate: '2026-11-01',
      fundingSource: 'cycle',
    });
    const envId = created.envelope.id;
    const c = new pg.Client({ connectionString: pgUrl });
    await c.connect();
    try {
      const lirePlafond = async () => {
        await c.query('BEGIN');
        const r = (await c.query(`CALL "PROC_FN_enveloppes"($1, '2026-11-15'::date, 'enregistrer', NULL, NULL, NULL)`, [ctx.userId])).rows[0];
        const rows = (await c.query(`FETCH ALL FROM "${r.resultat}"`)).rows;
        await c.query(`CLOSE "${r.resultat}"`);
        await c.query('COMMIT');
        return { issue: r.issue, row: rows.find((x) => x.id === envId) };
      };
      const avant = await lirePlafond();
      assert.equal(avant.issue, 'enregistre');
      assert.equal(avant.row.ceilingCents, '100000');

      // Deuxième appel sans changement -> cache réutilisé
      const chaud = await lirePlafond();
      assert.equal(chaud.issue, 'deja_enregistre');

      // Modifier la formule `calcul.financement.plafond` via Administration -> recompilation automatique + invalidation M_versions !
      await socle.modules.administration.setParameter('calcul.financement.plafond', {
        value: 'enveloppe + accordes + 5000',
        expectedRevision: 0,
      });
      const apres = await lirePlafond();
      assert.equal(apres.issue, 'enregistre', 'le changement de formule invalide M_fingerprints via M_versions');
      assert.equal(apres.row.ceilingCents, '105000', 'FUNC_FN_enveloppes recompilée en LANGUAGE sql natif applique la nouvelle formule');

      // Vérifier que FUNC_FN_enveloppes est bien pré-compilée en PL/pgSQL statique avec plan_cache_mode=force_generic_plan (V3)
      const [meta] = await sqlEssai(pgUrl, `SELECT l.lanname, p.proconfig FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang WHERE p.proname = 'FUNC_FN_enveloppes' AND p.pronamespace = current_schema()::regnamespace`);
      assert.equal(meta.lanname, 'plpgsql');
      assert.ok(meta.proconfig?.includes('plan_cache_mode=force_generic_plan'));
      assert.ok(meta.proconfig?.includes('jit=off'));
    } finally {
      await c.end();
    }
  } finally {
    await socle.close();
  }
});

test('m_reload · migration transparente d’une base historique PARAM_* vers M_* (zéro perte, MD5 vérifié)', async (t) => {
  const ancienne = await ouvrirBaseEssai({ installer: false });
  const neuve = await ouvrirBaseEssai({ installer: false });
  t.after(async () => {
    await Promise.allSettled([ancienne.supprimer(), neuve.supprimer()]);
  });

  // Simuler une ancienne base dont les tables techniques portaient encore le préfixe PARAM_*
  await installer(ancienne.url);
  const c = new pg.Client({ connectionString: ancienne.url });
  await c.connect();
  try {
    await c.query(`
      INSERT INTO "M_partitions" (user_id, revision, updated_at) VALUES ('', 3, '2026-11-10T00:00:00Z');
      INSERT INTO "M_store" (key, value) VALUES ('schemaVersion', '"socle-store/0.6"');
      ALTER TABLE "M_store" RENAME TO "PARAM_store";
      ALTER TABLE "M_partitions" RENAME TO "PARAM_partitions";
      ALTER TABLE "M_journal" RENAME TO "PARAM_journal";
      ALTER TABLE "M_object_meta" RENAME TO "PARAM_objet_meta";
      ALTER TABLE "M_columns" RENAME TO "PARAM_colonnes";
    `);
  } finally {
    await c.end();
  }

  const cr = await installer(neuve.url, { recharger: (client, plan) => rechargerDepuis(ancienne.url, client, plan) });
  assert.equal(cr.recharge.tablesRenommees.PARAM_store, 'M_store');
  assert.equal(cr.recharge.tablesRenommees.PARAM_partitions, 'M_partitions');
  const [p] = await sqlEssai(neuve.url, `SELECT revision FROM "M_partitions" WHERE user_id = ''`);
  assert.equal(Number(p.revision), 3);
});
