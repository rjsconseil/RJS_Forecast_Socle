// Essais réels PG 17 et contrôle statique — Lot L01 : Fondation du Moteur 2IAM (`2m_moteur/`) en deux parties.
// Toutes les connexions PG utilisent `-c search_path=` (vide) : aucune dépendance au schéma par défaut.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import pg from 'pg';
import {
  _2M_DEFAULT_SCHEMA,
  _2M_ENGINE_ORGANS,
  _2M_ENGINE_VERSION,
  _2M_GENERAL_ORGANS,
  _2M_LETTERS,
  _2M_PROTOCOLE_ORGANS,
  _2m_assemble,
  _2m_createEngine,
  _2m_install,
  _2m_installedVersion,
  _2m_isExtensionName,
  _2m_isValidSqlIdent,
  _2m_stageViolations,
  _2m_uninstall,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';
import { _2m_controlSources } from '../../2m_moteur/2m_control.mjs';
import { _2m_pgIdent } from '../../2m_moteur/base-de-donnees/2m_names.mjs';
import { _2m_assembleCatalog } from '../../2m_moteur/shared/2m_manifest.mjs';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { CONTROLE_MOTEUR_2IAM } from '../../scripts/controle-moteur-2iam.mjs';

const RACINE = resolve(import.meta.dirname, '../..');

function ouvrirSchema2Iam(t) {
  const schema = `2IAM_l01_${randomUUID().slice(0, 8)}`;
  const pool = new pg.Pool({ connectionString: adresseDesEssais(), max: 4, options: '-c search_path=' });
  t.after(async () => {
    await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await pool.end();
  });
  return { schema, pool };
}

test('L01 · Grammaire 2M_, table fermée _2M_LETTERS (8 lettres sans A) et loi DAG j < k', () => {
  assert.equal(_2M_DEFAULT_SCHEMA, '2IAM');
  assert.deepEqual(Object.keys(_2M_LETTERS), ['C', 'G', 'H', 'L', 'T', 'P', 'R', 'E']);
  assert.equal('A' in _2M_LETTERS, false);

  assert.equal(_2m_isExtensionName('2M_EXT_sql'), true);
  assert.equal(_2m_isExtensionName('2M_EXT_0_seq_mapping'), true);
  assert.equal(_2m_isExtensionName('2M_EXT_7_module_hote'), true);
  assert.equal(_2m_isExtensionName('2M_EXT_R_parseurAttributs'), true);
  assert.equal(_2m_isExtensionName('2M_EXT_P_projection'), true);
  assert.equal(_2m_isExtensionName('2M_EXT_A_latitudeInterdite'), false);
  assert.equal(_2m_isExtensionName('2M_EXT_Z_inconnu'), false);

  assert.equal(_2m_isValidSqlIdent('2M_seq_mapping'), true);
  assert.equal(_2m_isValidSqlIdent('2M_EXT_0_pivots'), true);
  assert.equal(_2m_isValidSqlIdent('colonne_classique'), true);
  assert.equal(_2m_isValidSqlIdent('1_invalide'), false);
  assert.equal(_2m_isValidSqlIdent('2M_bad;drop'), false);
  assert.equal(_2m_pgIdent('2M_seq_mapping'), '"2M_seq_mapping"');
  assert.throws(() => _2m_pgIdent('3X_interdit'), /Identifiant SQL 2M_ refusé/);

  assert.deepEqual(_2m_stageViolations('2M_EXT_3_graphe', ['2M_EXT_0_pivots', '2M_EXT_2_details']), []);
  assert.deepEqual(
    _2m_stageViolations('2M_EXT_2_details', ['2M_EXT_1_base', '2M_EXT_2_autre', '2M_EXT_5_couverture_iso']),
    ['2M_EXT_2_autre', '2M_EXT_5_couverture_iso'],
  );

  assert.equal(_2M_GENERAL_ORGANS.length, 5);
  assert.equal(_2M_PROTOCOLE_ORGANS.length, 5);
  assert.equal(_2M_ENGINE_ORGANS.length, 10);
});

test('L01 · Manifeste et Proxy runtime bloquent toute fuite Partie I → Partie II', () => {
  const organeFautif = {
    code: '2M99',
    id: 'intrusGeneral',
    part: 'general',
    requires: ['mapping'],
  };
  assert.throws(
    () => _2m_assembleCatalog([..._2M_ENGINE_ORGANS, organeFautif]),
    /la Partie Générale ne peut pas s’appuyer sur 2M6/,
  );

  // Même si l'organe ne déclare pas `mapping` dans requires, le Proxy runtime bloque l'accès direct.
  let fuiteCapturee = null;
  const organeSonde = {
    code: '2M98',
    id: 'sondeGenerale',
    part: 'general',
    requires: ['registry'],
    mount(parts) {
      return {
        tenterAccesPartie2() {
          return parts.mapping;
        },
      };
    },
  };
  const moteur = _2m_createEngine({ organs: [..._2M_ENGINE_ORGANS, organeSonde] });
  try {
    moteur.sondeGenerale.tenterAccesPartie2();
  } catch (err) {
    fuiteCapturee = err;
  }
  assert.ok(fuiteCapturee instanceof Error);
  assert.match(fuiteCapturee.message, /accès interdit à « mapping »/);
});

test('L01 · Contrôleur statique _2m_controlSources : 0 anomalie sur 2m_moteur/ et détection de 6 sabotages', (t) => {
  const reel = _2m_controlSources(CONTROLE_MOTEUR_2IAM);
  assert.equal(reel.problems.length, 0, `Anomalies inattendues :\n${reel.problems.join('\n')}`);
  assert.ok(reel.engineFiles >= 20);

  // Test négatif sur copie isolée en répertoire temporaire : chaque classe de violation est bloquée.
  const bac = mkdtempSync(join(tmpdir(), 'm2-control-sabotage-'));
  t.after(() => rmSync(bac, { recursive: true, force: true }));
  const copie = join(bac, '2m_moteur');
  cpSync(join(RACINE, '2m_moteur'), copie, { recursive: true });

  writeFileSync(
    join(copie, 'api/2m_registry/2m_sabotage.mjs'),
    [
      "import pg from 'pg';",
      'export const badName = "Forecast";',
      'export const _2m_ddl = "CREATE TABLE intrus (id int)";',
      'export const _2m_badExt = "2M_EXT_A_latitudeInterdite";',
      'export const _2m_leakPart2 = "_2m_mapping";',
    ].join('\n'),
  );
  writeFileSync(
    join(copie, 'base-de-donnees/2m_bad_taxo.sql'),
    [
      'CREATE INDEX "2M_sans_idx" ON "2M_etats" (list);',
      'CREATE VIEW "2M_sans_view" AS SELECT 1;',
    ].join('\n'),
  );
  writeFileSync(
    join(copie, 'shared/2m_bad_alias.mjs'),
    'export const M2_INTERDIT = 1;\n',
  );

  const sabotage = _2m_controlSources({
    root: bac,
    engine: copie,
    hostWords: CONTROLE_MOTEUR_2IAM.hostWords,
  });

  const joined = sabotage.problems.join('\n');
  assert.match(joined, /importe « pg »/);
  assert.match(joined, /« badName » : déclaration haut niveau non préfixée/);
  assert.match(joined, /« Forecast » appartient à l’hôte/);
  assert.match(joined, /instruction DDL hors de base-de-donnees\//);
  assert.match(joined, /« 2M_EXT_A_latitudeInterdite » viole la grammaire fermée/);
  assert.match(joined, /violation d’étanchéité Partie I → Partie II/);
  assert.match(joined, /« M2_ » : préfixe inversé ambigu interdit/);
  assert.match(joined, /« "2M_sans_idx" » \(INDEX\) : viole la taxonomie SQL 2M_/);
  assert.match(joined, /« "2M_sans_view" » \(VIEW\) : viole la taxonomie SQL 2M_/);
});

test('L01 · PG 17 Montage #1 nu : installation, idempotence, intégrité, versions O(1), reçus, réglages, mise à niveau et retrait propre', async (t) => {
  const { schema, pool } = ouvrirSchema2Iam(t);
  const assembly = _2m_assemble({ locale: 'fr' });

  // 1. Avant installation : version absente.
  const c0 = await pool.connect();
  try {
    assert.equal(await _2m_installedVersion(c0, schema), null);
    const install1 = await _2m_install(c0, { assembly, schema });
    assert.equal(install1.changed, true);
    assert.equal(install1.previous, null);
    assert.equal(install1.schema, schema);
    assert.ok(install1.version.startsWith(`${_2M_ENGINE_VERSION}+`));

    // 2. Idempotence stricte de _2m_install.
    const install2 = await _2m_install(c0, { assembly, schema });
    assert.equal(install2.changed, false);
    assert.equal(install2.previous, install1.version);
    assert.equal(await _2m_installedVersion(c0, schema), install1.version);
  } finally {
    c0.release();
  }

  // 3. Montage runtime nu + garde/suite + trace neutre.
  const traces = [];
  const hookEvents = [];
  const moteur = _2m_createEngine({
    locale: 'fr',
    pool,
    schema,
    clock: () => '2026-12-29T23:00:00.000Z',
    providers: [{
      id: 'sonde-test',
      '2M_EXT_E_trace': (ev) => traces.push(ev),
      '2M_EXT_G_nomNonVide': {
        kind: 'demo',
        mode: 'create',
        check(fields, _before, { fail }) {
          if (!fields.label) fail('VALIDATION', 'field.required', { field: 'label' });
        },
      },
      '2M_EXT_H_traceCreation': {
        kind: 'demo',
        mode: 'create',
        after(written) {
          hookEvents.push(written.label);
        },
      },
    }],
  });

  // Vérification garde (G) et suite (H) sur 2M3 (`objects.mutate`).
  await assert.rejects(
    () => moteur.objects.mutate({ kind: 'demo', mode: 'create', fields: { label: '' }, save: () => ({ label: '' }) }),
    (err) => err.code === 'VALIDATION' && err.status === 400,
  );
  const cree = await moteur.objects.mutate({
    kind: 'demo',
    mode: 'create',
    fields: { label: 'OK' },
    save: () => ({ id: 1, label: 'OK' }),
  });
  assert.equal(cree.label, 'OK');
  assert.deepEqual(hookEvents, ['OK']);

  // 4. Introspection & intégrité via le routeur de leviers neutre (`2M5` / `2M10`).
  const desc = await moteur.services.handle({}, { method: 'GET', path: '/describe' });
  assert.equal(desc.parts.length, 2);
  assert.equal(desc.organs.length, 10);
  assert.equal(traces.length, 1);

  const integrite = await moteur.services.handle({}, { method: 'GET', path: '/coherence/integrity' });
  assert.equal(integrite.ok, true);
  assert.deepEqual(integrite.anomalies, []);

  const inspection = await moteur.services.handle({}, { method: 'GET', path: '/inspect' });
  assert.equal(inspection.ok, true);
  assert.equal(inspection.checks.length, 1);
  assert.equal(inspection.checks[0].organ, '2M10');
  assert.equal(inspection.checks[0].ok, true);

  // 5. Détection en temps réel d'un objet intrus `2M_` dans le schéma.
  await pool.query(`CREATE TABLE "${schema}"."2M_intrus_temporaire" (id integer)`);
  const avecIntrus = await moteur.coherence.checkIntegrity({}, { scope: 'schema' });
  assert.equal(avecIntrus.ok, false);
  assert.equal(avecIntrus.anomalies.length, 1);
  assert.equal(avecIntrus.anomalies[0].problem, 'intruder');
  await pool.query(`DROP TABLE "${schema}"."2M_intrus_temporaire"`);
  assert.equal((await moteur.coherence.checkIntegrity({}, { scope: 'schema' })).ok, true);

  // 6. Compteurs de versions O(1) (`2M_versions`), journal ACID (`2M_journal`) et purge.
  await moteur.storage.database.transaction(async (client) => {
    assert.equal(await moteur.storage.readVersion(client, '2M_seq_mapping', 'proj-1'), 0);
    assert.equal(await moteur.storage.bumpVersion(client, '2M_seq_mapping', 'proj-1'), 1);
    assert.equal(await moteur.storage.bumpVersion(client, '2M_seq_mapping', 'proj-1'), 2);
    assert.equal(await moteur.storage.readVersion(client, '2M_seq_mapping', 'proj-1'), 2);

    const entree = await moteur.storage.writeJournal(client, {
      scopeId: 'proj-1',
      action: 'test.creation',
      requestKey: 'req-journal-1',
      created: ['seq:1'],
    });
    assert.ok(entree.id >= 1);
  });

  const purge = await moteur.services.handle({}, { method: 'POST', path: '/storage/purge-journal', body: { retentionDays: 30 } });
  assert.equal(purge.deleted, 0);
  await assert.rejects(
    () => moteur.storage.purgeJournal({}, { retentionDays: 0 }),
    (err) => err.code === 'VALIDATION' && err.status === 400,
  );

  // 7. Reçus d'idempotence (`2M_receipts`) : création → rejeu exact → rejet conflit payload.
  let executions = 0;
  const r1 = await moteur.storage.withReceipt(
    { scopeId: 'proj-1' },
    { requestKey: 'idem-001', action: 'element.register', payload: { seq: 1, tag: 'N3FRG01END' } },
    async () => {
      executions += 1;
      return { allocated: 1 };
    },
  );
  assert.equal(r1.replayed, false);
  assert.deepEqual(r1.result, { allocated: 1 });
  assert.equal(executions, 1);

  const r2 = await moteur.storage.withReceipt(
    { scopeId: 'proj-1' },
    { requestKey: 'idem-001', action: 'element.register', payload: { tag: 'N3FRG01END', seq: 1 } },
    async () => {
      executions += 1;
      return { allocated: 999 };
    },
  );
  assert.equal(r2.replayed, true);
  assert.deepEqual(r2.result, { allocated: 1 });
  assert.equal(executions, 1);

  await assert.rejects(
    () => moteur.storage.withReceipt(
      { scopeId: 'proj-1' },
      { requestKey: 'idem-001', action: 'element.register', payload: { seq: 2, tag: 'N3FRG11END' } },
      async () => ({ allocated: 2 }),
    ),
    (err) => err.code === 'IDEMPOTENCY_CONFLICT' && err.status === 409,
  );

  // 8. Transitions normatives (`2M3` / `2M6` / `2M8`) et gardes/suites (`G` / `H`).
  assert.equal(moteur.mapping.canTransitionSeq('actif', 'archive'), true);
  assert.equal(moteur.mapping.canTransitionSeq('sentinelle', 'actif'), false);
  assert.throws(
    () => moteur.mapping.assertSeqTransition('sentinelle', 'actif'),
    (err) => err.code === 'FORBIDDEN_BY_RULE' && err.status === 422,
  );
  assert.deepEqual(moteur.protocole.flowTypes().sort(), ['guide', 'libre']);

  // 9. Réglages natifs protocole (`protocole.iso_strict` & `reconciliation.auto_allouer`) : défauts, mutations, validation stricte & survie à réinstallation forcée.
  const reglagesInit = await moteur.services.handle({}, { method: 'GET', path: '/settings' });
  assert.equal(reglagesInit.find((s) => s.key === 'protocole.iso_strict')?.value, false);
  assert.equal(reglagesInit.find((s) => s.key === 'reconciliation.auto_allouer')?.value, true);

  await moteur.storage.database.transaction(async (client) => {
    assert.equal(await moteur.protocole.isIsoStrict(client), false);
    assert.equal(await moteur.reconciliation.isAutoAllocateEnabled(client), true);
  });

  await moteur.services.handle(
    { actorId: 'admin-test' },
    { method: 'PUT', path: '/settings/protocole.iso_strict', body: { value: true } },
  );
  await moteur.services.handle(
    { actorId: 'admin-test' },
    { method: 'PUT', path: '/settings/reconciliation.auto_allouer', body: { value: false } },
  );
  await moteur.storage.database.transaction(async (client) => {
    assert.equal(await moteur.protocole.isIsoStrict(client), true);
    assert.equal(await moteur.reconciliation.isAutoAllocateEnabled(client), false);
  });

  await assert.rejects(
    () => moteur.calculations.changeSetting({ actorId: 'admin-test' }, 'protocole.iso_strict', { value: 'invalide' }),
    (err) => err.code === 'VALIDATION' && err.status === 400,
  );

  // 10. Réinstallation forcée : conserve `2M_versions`, `2M_receipts`, `2M_journal`, `2M_reglages_valeurs`.
  const c1 = await pool.connect();
  try {
    const reinstall = await _2m_install(c1, { assembly, schema, force: true });
    assert.equal(reinstall.changed, true);
  } finally {
    c1.release();
  }
  await moteur.storage.database.transaction(async (client) => {
    assert.equal(await moteur.protocole.isIsoStrict(client), true);
    assert.equal(await moteur.reconciliation.isAutoAllocateEnabled(client), false);
    assert.equal(await moteur.storage.readVersion(client, '2M_seq_mapping', 'proj-1'), 2);
  });

  // 11. Prises de réconciliation Partie II (`2M7`) : vides en montage nu, actives dès qu'un fournisseur les branche.
  assert.deepEqual(moteur.reconciliation.listReconcilers(), []);
  const moteurAvecPlugR = _2m_createEngine({
    pool,
    schema,
    providers: [{
      id: 'hote-externe',
      '2M_EXT_R_parseurAttributs': () => ({ ok: true }),
    }],
  });
  assert.equal(moteurAvecPlugR.reconciliation.hasReconciler('2M_EXT_R_parseurAttributs'), true);
  assert.deepEqual(moteurAvecPlugR.reconciliation.listReconcilers(), ['2M_EXT_R_parseurAttributs']);

  // 12. Désinstallation complète (`data: true`) : supprime tous les objets ET le schéma vide sans résidu.
  const c2 = await pool.connect();
  try {
    assert.equal(await _2m_uninstall(c2, { schema, data: true }), true);
    assert.equal(await _2m_uninstall(c2, { schema, data: true }), false);
    const { rows: [ns] } = await c2.query('SELECT to_regnamespace($1) IS NOT NULL AS exists', [`"${schema}"`]);
    assert.equal(ns.exists, false);
  } finally {
    c2.release();
  }
});
