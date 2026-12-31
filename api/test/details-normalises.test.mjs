// Lot S5b — Pureté des tables du cœur :
//   1. Zéro colonne de plomberie Object Management (data_id, data_revision, userId, kind, provenance, lastChange,
//      _forecast_json_nulls) sur les 49 tables d'entités ; métadonnées isolées dans PARAM_objet_meta.
//   2. Détails normalisés (SY_revoked_sessions, FN_abandons, PT_corrections) avec FUNC_* / PROC_* et fidélité
//      vérifiée à l'écriture, cascade à la suppression et rejet de tout lot altéré ou invalide.
//   3. Rechargement sans perte d'une base pré-S5b (data_revision → revision, OM meta → PARAM_objet_meta,
//      3 colonnes JSONB → tables de détails) puis idempotence S5b → S5b.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { rechargerDepuis } from '../../base-de-donnees/installation/recharger.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { loadCatalogSchemas } from '../../m_moteur/api/m_storage/m_payload.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';

async function avecClient(url, fn) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try { return await fn(client); } finally { await client.end(); }
}

test('S5b · zéro colonne de plomberie OM sur les tables métier et catalogue PARAM_details / PARAM_colonnes.stockage', async (t) => {
  const essai = await ouvrirBaseEssai();
  t.after(() => essai.supprimer());

  await avecClient(essai.url, async (c) => {
    const { rows: plomberie } = await c.query(`
      SELECT c.table_name, c.column_name
      FROM information_schema.columns c
      JOIN \"M_tables\" pt ON pt.table_name = c.table_name
      WHERE c.table_schema = current_schema()
        AND c.column_name IN (
          'data_id', 'data_revision', 'userId', 'kind', 'provenance', 'lastChange', '_forecast_json_nulls',
          'revokedSessions', 'abandonment', 'rules', 'corrections'
        )
    `);
    assert.deepEqual(plomberie, [], 'aucune colonne de plomberie OM ni JSONB de détail sur les tables d’entités');

    const { rows: details } = await c.query('SELECT table_name, field_key, detail_table, read_fn, write_proc, detail_type FROM \"M_details\" ORDER BY detail_table');
    assert.deepEqual(details, [
      { table_name: 'M_envelopes', field_key: 'rules', detail_table: 'FN_envelope_rules', read_fn: 'FUNC_FN_envelope_rules', write_proc: 'PROC_FN_envelope_rules', detail_type: 'object' },
      { table_name: 'M_envelopes', field_key: 'abandonment', detail_table: 'M_envelope_abandonments', read_fn: 'M_FUNC_envelope_abandonments', write_proc: 'M_PROC_envelope_abandonments', detail_type: 'object' },
      { table_name: 'M_envelopes', field_key: 'sources', detail_table: 'M_envelope_sources', read_fn: 'M_FUNC_envelope_sources', write_proc: 'M_PROC_envelope_sources', detail_type: 'object' },
      { table_name: 'PT_patrimoines', field_key: 'corrections', detail_table: 'PT_corrections', read_fn: 'FUNC_PT_corrections', write_proc: 'PROC_PT_corrections', detail_type: 'array' },
      { table_name: 'SY_credentials', field_key: 'revokedSessions', detail_table: 'SY_revoked_sessions', read_fn: 'FUNC_SY_revoked_sessions', write_proc: 'PROC_SY_revoked_sessions', detail_type: 'object' },
    ]);

    const { rows: stockages } = await c.query('SELECT stockage, count(*)::int AS n FROM \"M_columns\" GROUP BY stockage ORDER BY stockage');
    const parStockage = Object.fromEntries(stockages.map((r) => [r.stockage, r.n]));
    assert.equal(parStockage.detail, 5);
    assert.ok(parStockage.constante >= 40, 'natures constantes déclarées dans PARAM_tables.kind');
    assert.ok(parStockage.meta >= 80, 'provenance + lastChange classés en meta');
    assert.ok(parStockage.technique >= 120, 'id + userId + revision classés en technique');
  });
});

test('S5b · aller-retour fidèle des 3 détails (SY_revoked_sessions, FN_abandons, PT_corrections), PARAM_objet_meta et garde-fous PROC_*', async (t) => {
  const essai = await ouvrirBaseEssai();
  t.after(() => essai.supprimer());

  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  try {
    const engine = socle.store.engine;
    const now = '2026-11-15T10:20:30.456Z';
    const u = 'usr_s5b';

    const abandonment = {
      regime: true,
      allocationBeforeCents: 200000,
      allocationAfterCents: 80000,
      releasedCents: 120000,
      paidCents: 80000,
      toPayCents: 0,
      cancelledEntries: 2,
      stoppedRecurrences: 1,
      cancelledRequests: 0,
      cancelledOverruns: 1,
      trimmedOverrunId: null,
      trimmedOverrunCents: null,
    };
    const corrections = [
      {
        champ: 'openingStock', field: 'openingStockCents',
        ancienne: 100000, nouvelle: 125000, motif: 'Relevé banque',
        by: { id: 'usr_admin', label: 'Admin' }, at: '2026-11-10T08:15:00.123Z',
      },
      {
        champ: 'openingDate', field: 'openingDate',
        ancienne: null, nouvelle: '2026-01-01', motif: 'Date initiale',
        by: null, at: '2026-11-12T19:00:00.000Z',
      },
    ];
    const revokedSessions = { sid_a: 1799000000000, sid_b: 1799500000000 };

    await engine.commit([{
      key: u,
      expected: null,
      revision: 1,
      updatedAt: now,
      upserts: [
        ['users', u, {
          id: u, kind: 'user', userId: u, revision: 1, createdAt: now, updatedAt: now,
          provenance: { source: 'test' }, lastChange: { command: 'register', at: now },
          label: 'Camille', userType: 'individuel',
        }, true],
        ['credentials', 'crd_1', {
          id: 'crd_1', kind: 'credential', userId: u, revision: 2, createdAt: now, updatedAt: now,
          provenance: { source: 'test' }, lastChange: { command: 'revoke', at: now },
          login: 'camille@example.test', role: 'member', sessionsFrom: 0, revokedSessions,
        }, true],
        ['envelopes', 'env_1', {
          id: 'env_1', kind: 'envelope', userId: u, revision: 4, createdAt: now, updatedAt: now,
          provenance: { source: 'test' }, lastChange: { command: 'abandonEnvelope', at: now },
          targetType: 'coreProject', fundingSource: 'cycle', amountCents: 80000, allocationDate: '2026-11-01',
          status: 'abandoned', abandonedAt: '2026-11-15', abandonReason: 'Fini', abandonment,
        }, true],
        ['patrimoines', 'pat_1', {
          id: 'pat_1', kind: 'patrimoine', userId: u, revision: 3, createdAt: now, updatedAt: now,
          provenance: { source: 'test' }, lastChange: { command: 'correctField', at: now },
          openingStockCents: 125000, openingDate: '2026-01-01', corrections,
        }, true],
      ],
    }]);

    // 1. Relecture complète de la partition : objets identiques au bit près, révisions d'objet préservées.
    const part = await engine.readPartition(u);
    assert.equal(part.collections.credentials.crd_1.revision, 2);
    assert.deepEqual(part.collections.credentials.crd_1.revokedSessions, revokedSessions);
    assert.deepEqual(part.collections.credentials.crd_1.provenance, { source: 'test' });
    assert.equal(part.collections.envelopes.env_1.revision, 4);
    assert.deepEqual(part.collections.envelopes.env_1.abandonment, abandonment);
    assert.equal(Object.hasOwn(part.collections.envelopes.env_1.abandonment, 'trimmedOverrunId'), true);
    assert.equal(part.collections.envelopes.env_1.abandonment.trimmedOverrunId, null);
    assert.equal(Object.hasOwn(part.collections.envelopes.env_1.abandonment, 'cancelledReturnCount'), false);
    assert.deepEqual(part.collections.patrimoines.pat_1.corrections, corrections);

    // 2. Vérifier le stockage normalisé réel dans les tables de détails et PARAM_objet_meta.
    await avecClient(essai.url, async (c) => {
      assert.equal((await c.query('SELECT count(*)::int AS n FROM "SY_revoked_sessions"')).rows[0].n, 2);
      assert.equal((await c.query('SELECT count(*)::int AS n FROM "M_envelope_abandonments"')).rows[0].n, 1);
      assert.equal((await c.query('SELECT count(*)::int AS n FROM "PT_corrections"')).rows[0].n, 2);
      assert.equal((await c.query('SELECT count(*)::int AS n FROM \"M_object_meta\" WHERE user_id = $1', [u])).rows[0].n, 4);

      // Garde-fous des PROC_* : type invalide, attribut inconnu (perte), parent absent.
      await assert.rejects(
        c.query(`CALL "M_PROC_envelope_abandonments"($1::text[], $2::jsonb)`, [['env_1'], JSON.stringify([{ regime: true, inconnu: 42 }])]),
        /relecture différente/,
      );
      await assert.rejects(
        c.query(`CALL "PROC_SY_revoked_sessions"($1::text[], $2::jsonb)`, [['crd_1'], JSON.stringify([['pas-un-objet']])]),
        /type de détail incorrect/,
      );
      await assert.rejects(
        c.query(`CALL "PROC_PT_corrections"($1::text[], $2::jsonb)`, [['pat_inexistant'], JSON.stringify([[]])]),
        /parent absent/,
      );
    });

    // 3. Mise à jour : vider abandonment → null (supprime la ligne FN_abandons), vider corrections → [] (fidèle).
    await engine.commit([{
      key: u,
      expected: 1,
      revision: 2,
      updatedAt: now,
      upserts: [
        ['envelopes', 'env_1', {
          ...part.collections.envelopes.env_1,
          revision: 5, status: 'active', abandonedAt: null, abandonReason: null, abandonment: null,
        }, false],
        ['patrimoines', 'pat_1', {
          ...part.collections.patrimoines.pat_1,
          revision: 4, corrections: [],
        }, false],
        ['credentials', 'crd_1', {
          ...part.collections.credentials.crd_1,
          revision: 3, revokedSessions: {},
        }, false],
      ],
    }]);

    const part2 = await engine.readPartition(u);
    assert.equal(part2.collections.envelopes.env_1.abandonment, null);
    assert.deepEqual(part2.collections.patrimoines.pat_1.corrections, []);
    assert.deepEqual(part2.collections.credentials.crd_1.revokedSessions, {});

    await avecClient(essai.url, async (c) => {
      assert.equal((await c.query('SELECT count(*)::int AS n FROM "M_envelope_abandonments"')).rows[0].n, 0);
      assert.equal((await c.query('SELECT count(*)::int AS n FROM "PT_corrections"')).rows[0].n, 0);
      assert.equal((await c.query('SELECT count(*)::int AS n FROM "SY_revoked_sessions"')).rows[0].n, 0);
    });

    // 4. Suppression du parent : cascade automatique sur la table de détail + purge PARAM_objet_meta.
    await engine.commit([{
      key: u, expected: 2, revision: 3, updatedAt: now,
      upserts: [['patrimoines', 'pat_1', { ...part2.collections.patrimoines.pat_1, revision: 5, corrections }, false]],
    }]);
    await engine.commit([{
      key: u, expected: 3, revision: 4, updatedAt: now,
      deletes: [['patrimoines', 'pat_1']],
    }]);
    await avecClient(essai.url, async (c) => {
      assert.equal((await c.query('SELECT count(*)::int AS n FROM "PT_corrections"')).rows[0].n, 0);
      assert.equal((await c.query(`SELECT count(*)::int AS n FROM \"M_object_meta\" WHERE table_name = 'PT_patrimoines' AND object_id = 'pat_1'`)).rows[0].n, 0);
    });
  } finally {
    await socle.close();
  }
});

test('S5b · rechargerDepuis migre une base pré-S5b (data_revision, OM meta, 3 détails JSONB) puis reste idempotent S5b → S5b', async (t) => {
  const ancienne = await ouvrirBaseEssai({ installer: false });
  const neuve = await ouvrirBaseEssai({ installer: false });
  const seconde = await ouvrirBaseEssai({ installer: false });
  t.after(async () => {
    await Promise.allSettled([ancienne.supprimer(), neuve.supprimer(), seconde.supprimer()]);
  });

  // Simule une base pré-S5b : ajoute les anciennes colonnes OM + 3 JSONB de détails, retire PARAM_objet_meta & tables de détails.
  await installer(ancienne.url);
  const now = '2026-11-15T12:00:00.000Z';
  const ab = { regime: true, allocationBeforeCents: 150000, allocationAfterCents: 50000, releasedCents: 100000, trimmedOverrunId: null };
  const corr = [{ champ: 'openingStock', field: 'openingStockCents', ancienne: 10000, nouvelle: 20000, motif: 'Migration', by: { id: 'usr_1', label: 'Camille' }, at: now }];
  const rev = { sess_old: 1799999999000 };

  await avecClient(ancienne.url, async (c) => {
    await c.query(`
      DROP TABLE \"M_object_meta\", "SY_revoked_sessions", "M_envelope_abandonments", "PT_corrections" CASCADE;
      ALTER TABLE "SY_users"
        ADD COLUMN data_id text, ADD COLUMN data_revision bigint, ADD COLUMN "userId" text, ADD COLUMN kind text,
        ADD COLUMN provenance jsonb, ADD COLUMN "lastChange" jsonb, ADD COLUMN _forecast_json_nulls text[] NOT NULL DEFAULT '{}';
      ALTER TABLE "SY_credentials"
        ADD COLUMN data_id text, ADD COLUMN data_revision bigint, ADD COLUMN "userId" text, ADD COLUMN kind text,
        ADD COLUMN provenance jsonb, ADD COLUMN "lastChange" jsonb, ADD COLUMN _forecast_json_nulls text[] NOT NULL DEFAULT '{}',
        ADD COLUMN "revokedSessions" jsonb;
      ALTER TABLE "M_envelopes"
        ADD COLUMN data_id text, ADD COLUMN data_revision bigint, ADD COLUMN "userId" text, ADD COLUMN kind text,
        ADD COLUMN provenance jsonb, ADD COLUMN "lastChange" jsonb, ADD COLUMN _forecast_json_nulls text[] NOT NULL DEFAULT '{}',
        ADD COLUMN abandonment jsonb;
      ALTER TABLE "PT_patrimoines"
        ADD COLUMN data_id text, ADD COLUMN data_revision bigint, ADD COLUMN "userId" text, ADD COLUMN kind text,
        ADD COLUMN provenance jsonb, ADD COLUMN "lastChange" jsonb, ADD COLUMN _forecast_json_nulls text[] NOT NULL DEFAULT '{}',
        ADD COLUMN corrections jsonb;
      ALTER TABLE "M_closures"
        ADD COLUMN data_id text, ADD COLUMN data_revision bigint, ADD COLUMN "userId" text, ADD COLUMN kind text,
        ADD COLUMN provenance jsonb, ADD COLUMN "lastChange" jsonb, ADD COLUMN _forecast_json_nulls text[] NOT NULL DEFAULT '{}';
    `);
    await c.query(`INSERT INTO \"M_partitions\" (user_id, revision, updated_at) VALUES ('', 1, $1), ('usr_1', 99, $1)`, [now]);
    await c.query(`INSERT INTO \"M_store\" (key, value) VALUES ('schemaVersion', '"socle-store/0.6"'), ('migrations', '[]')`);
    await c.query(`
      INSERT INTO "SY_users" (id, user_id, revision, data_id, data_revision, "userId", kind, provenance, label, "userType")
      VALUES ('usr_1', 'usr_1', 99, 'usr_1', 1, 'usr_1', 'user', '{"source":"legacy"}'::jsonb, 'Camille', 'individuel')
    `);
    await c.query(`
      INSERT INTO "SY_credentials" (id, user_id, revision, data_id, data_revision, "userId", kind, "lastChange", login, role, "revokedSessions")
      VALUES ('crd_1', 'usr_1', 99, 'crd_1', 3, 'usr_1', 'credential', '{"command":"revoke"}'::jsonb, 'c@example.test', 'member', $1::jsonb)
    `, [JSON.stringify(rev)]);
    await c.query(`
      INSERT INTO "M_envelopes" (id, user_id, revision, data_id, data_revision, "userId", kind, "targetType", "fundingSource", "amountCents", "allocationDate", status, "abandonedAt", abandonment)
      VALUES ('env_1', 'usr_1', 99, 'env_1', 7, 'usr_1', 'envelope', 'coreProject', 'cycle', 50000, '2026-11-01', 'abandoned', '2026-11-15', $1::jsonb)
    `, [JSON.stringify(ab)]);
    await c.query(`
      INSERT INTO "PT_patrimoines" (id, user_id, revision, data_id, data_revision, "userId", kind, _forecast_json_nulls, "openingStockCents", corrections)
      VALUES ('pat_1', 'usr_1', 99, 'pat_1', 5, 'usr_1', 'patrimoine', ARRAY['targetCents'], 20000, $1::jsonb)
    `, [JSON.stringify(corr)]);
    await c.query(`INSERT INTO "M_cycle_links" (id, user_id, revision, state) VALUES ('cyc_1', 'usr_1', 1, 'active')`);
    await c.query(`
      INSERT INTO "M_closures" (id, user_id, revision, data_id, data_revision, "userId", kind, _forecast_json_nulls, "cycleLinkId", "periodKey")
      VALUES ('clo_1', 'usr_1', 99, 'clo_1', 2, 'usr_1', 'closure', ARRAY['savingsTargetCents'], 'cyc_1', '2026-11')
    `);
  });

  // 1. Rechargement pré-S5b → S5b : révisions d'objets restaurées, OM meta + 3 détails migrés sans perte.
  const cr = await installer(neuve.url, { recharger: (client, plan) => rechargerDepuis(ancienne.url, client, plan) });
  assert.equal(cr.garantiesNonValidees, 0);
  assert.equal(cr.recharge.s5bObjets.revisions, 5);
  assert.equal(cr.recharge.s5bObjets.meta, 4);
  assert.deepEqual(cr.recharge.s5bObjets.details, {
    SY_revoked_sessions: 1,
    M_envelope_abandonments: 1,
    PT_corrections: 1,
  });

  const socle = await createSocle({ pgUrl: neuve.url, modules: SOCLE_MODULES });
  try {
    const part = await socle.store.engine.readPartition('usr_1');
    assert.equal(part.collections.users.usr_1.revision, 1, 'data_revision restaurée dans revision (pas la révision de partition 99)');
    assert.deepEqual(part.collections.users.usr_1.provenance, { source: 'legacy' });
    assert.equal(part.collections.credentials.crd_1.revision, 3);
    assert.deepEqual(part.collections.credentials.crd_1.revokedSessions, rev);
    assert.deepEqual(part.collections.credentials.crd_1.lastChange, { command: 'revoke' });
    assert.equal(part.collections.envelopes.env_1.revision, 7);
    assert.deepEqual(part.collections.envelopes.env_1.abandonment, ab);
    assert.equal(part.collections.patrimoines.pat_1.revision, 5);
    assert.equal(part.collections.patrimoines.pat_1.targetCents, null);
    assert.deepEqual(part.collections.patrimoines.pat_1.corrections, corr);
    assert.equal(part.collections.closures.clo_1.revision, 2);
    assert.equal(part.collections.closures.clo_1.savingsTargetCents, null);
  } finally {
    await socle.close();
  }

  // 2. Idempotence S5b → S5b : aucune reprise s5bObjets, copie directe des détails et de PARAM_objet_meta.
  const cr2 = await installer(seconde.url, { recharger: (client, plan) => rechargerDepuis(neuve.url, client, plan) });
  assert.equal(cr2.garantiesNonValidees, 0);
  assert.equal(cr2.recharge.s5bObjets, undefined);
  assert.equal(cr2.recharge.tables.find((x) => x.table === 'SY_revoked_sessions').lignes, 1);
  assert.equal(cr2.recharge.tables.find((x) => x.table === 'M_envelope_abandonments').lignes, 1);
  assert.equal(cr2.recharge.tables.find((x) => x.table === 'PT_corrections').lignes, 1);
  assert.ok(cr2.recharge.tables.find((x) => x.table === 'M_object_meta').lignes >= 4);
  await avecClient(seconde.url, async (c) => {
    const { rows: [{ n }] } = await c.query(`SELECT count(*)::int AS n FROM \"M_object_meta\" WHERE user_id = 'usr_1'`);
    assert.equal(n, 4);
  });
});

test('S5b · le moteur refuse un champ de détail sans sa déclaration de lecture et écriture', async t => {
  const essai = await ouvrirBaseEssai();
  t.after(() => essai.supprimer());
  await avecClient(essai.url, async c => {
    await c.query('BEGIN');
    try {
      await c.query(`DELETE FROM \"M_details\" WHERE table_name = 'PT_patrimoines' AND field_key = 'corrections'`);
      await assert.rejects(loadCatalogSchemas(c), /M_details incomplet pour PT_patrimoines\.corrections/);
    } finally { await c.query('ROLLBACK'); }
    assert.ok((await loadCatalogSchemas(c)).has('PT_patrimoines'));
  });
});

test('Recherche unique · une ambiguïté empêche de choisir arbitrairement le premier objet', async () => {
  const { DataManager } = await import('../../m_moteur/api/m_storage/m_manager.mjs');
  const store = { engine: { findBy: async () => [{ id: 'a' }, { id: 'b' }] } };
  const chercher = options => DataManager.prototype.findBy.call(store, 'credentials', 'login', 'test', options);
  await assert.rejects(chercher({ unique: true }), { code: 'UNIQUENESS_VIOLATION' });
  assert.equal((await chercher({})).length, 2);
});
