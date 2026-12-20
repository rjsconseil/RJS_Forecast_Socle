import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import pg from 'pg';
import {
  calculerSignatureAttestation,
  ETAPES_REQUISES,
  jsonCanonique,
  lireAttestation,
  scellerAttestation,
  sha256Fichier,
  verifierAttestation,
} from '../../scripts/livraison/attestation.mjs';
import {
  analyserArguments,
  environnementIsole,
  verifierPropreteArchive,
} from '../../scripts/livraison/certifier-installation.mjs';
import { construirePlanPhases } from '../../scripts/livraison/certifier.mjs';
import { collecterAutorisationsMigrations, MIGRATIONS } from '../../base-de-donnees/installation/migrations/index.mjs';
import { ouvrirBaseEssai, purgerPoolEssais } from '../../base-de-donnees/installation/base-essai.mjs';

test('attestation · scellage canonique et vérification SHA-256 (archive, commit, altération)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rjs-attest-'));
  try {
    const archivePath = join(dir, 'pkg.tar.gz');
    writeFileSync(archivePath, 'contenu-archive-test');
    const shaArchive = await sha256Fichier(archivePath);

    assert.equal(jsonCanonique({ b: 1, a: { d: 2, c: 3 } }), '{"a":{"c":3,"d":2},"b":1}');

    const attestation = scellerAttestation({
      horodatage: '2026-12-20T12:00:00.000Z',
      certifie: true,
      commit: '4d7982b1234567890abcdef1234567890abcdef1',
      versionInstallation: 'a'.repeat(64),
      archive: { fichier: 'pkg.tar.gz', octets: 20, sha256: shaArchive },
      build: { sha256IndexHtml: '1'.repeat(64), sha256Manifest: '2'.repeat(64) },
      verdicts: ETAPES_REQUISES.map(id => ({ id, ok: true })),
    });

    const attPath = join(dir, 'attestation-livraison.json');
    writeFileSync(attPath, JSON.stringify(attestation, null, 2));
    const relue = lireAttestation(attPath);
    assert.equal(calculerSignatureAttestation(relue), relue.signatureIntegrite);

    const ok = await verifierAttestation(relue, { cheminArchive: archivePath, commitAttendu: '4d7982b1' });
    assert.equal(ok.ok, true, ok.erreurs.join('; '));
    for (const incoherence of [
      { commit: '4d7982b1' },
      { build: null },
      { archive: { ...relue.archive, fichier: '../pkg.tar.gz' } },
      { verdicts: relue.verdicts.slice(1) },
      { verdicts: [...relue.verdicts, { id: 'archive', ok: true }] },
      { verdicts: [...relue.verdicts, { id: 'e2e-auth', ok: false }] },
    ]) {
      const bilan = await verifierAttestation(scellerAttestation({ ...relue, ...incoherence }));
      assert.equal(bilan.ok, false);
    }

    // Altération de l'attestation → signature invalide
    const alteree = { ...relue, commit: 'deadbeef1234567890abcdef1234567890abcdef' };
    const koSig = await verifierAttestation(alteree);
    assert.equal(koSig.ok, false);
    assert.ok(koSig.erreurs.some((e) => e.includes('Signature d’intégrité invalide')));

    // Altération de l'archive sur disque → SHA-256 divergent
    writeFileSync(archivePath, 'contenu-modifie');
    const koSha = await verifierAttestation(relue, { cheminArchive: archivePath });
    assert.equal(koSha.ok, false);
    assert.ok(koSha.erreurs.some((e) => e.includes('SHA-256 de l’archive divergent')));

    // Commit différent de celui attendu
    const koCommit = await verifierAttestation(relue, { commitAttendu: '00000000' });
    assert.equal(koCommit.ok, false);
    assert.ok(koCommit.erreurs.some((e) => e.includes('Commit divergent')));

    // Attestation non certifiée
    const nonCert = scellerAttestation({ ...relue, certifie: false });
    const koCert = await verifierAttestation(nonCert);
    assert.equal(koCert.ok, false);
    assert.ok(koCert.erreurs.some((e) => e.includes('certifie !== true')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('certifier-installation · analyse des arguments, propreté d’archive et intégration dans certifier', () => {
  assert.deepEqual(environnementIsole({
    PATH: '/usr/bin', J1_API_PORT: '3410', NODE_ENV: 'production', SOCLE_PG_URL: 'pg', SOCLE_MANIFEST_PATH: 'copie',
    SOCLE_AUTH_SECRET: 'secret', npm_config_omit: 'dev',
  }), { PATH: '/usr/bin' });
  const opts = analyserArguments(['--ref', 'v1.0.0', '--sortie', '/tmp/liv', '--sans-e2e', '--json']);
  assert.deepEqual(opts, { ref: 'v1.0.0', sortie: '/tmp/liv', sansE2e: true, enJson: true });

  const dir = mkdtempSync(join(tmpdir(), 'rjs-clean-'));
  try {
    assert.deepEqual(verifierPropreteArchive(dir), []);
    mkdirSync(join(dir, 'api/data'), { recursive: true });
    writeFileSync(join(dir, 'api/data/site.env'), 'SOCLE_AUTH=required\n');
    mkdirSync(join(dir, 'web/dist'), { recursive: true });
    const intrus = verifierPropreteArchive(dir);
    assert.deepEqual(intrus.sort(), ['api/data/site.env', 'web/dist']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  const plan = construirePlanPhases({ cleanRoom: true, sansE2e: true });
  assert.ok(plan.some((p) => p.id === 'clean-room'));
});

test('migrations · registre déclaratif cohérent et agrégation des autorisations', () => {
  const ids = MIGRATIONS.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length, 'Chaque migration doit avoir un id unique');
  assert.ok(ids.includes('financement-fn'));
  assert.ok(ids.includes('normalisation-jsonb'));

  const vide = collecterAutorisationsMigrations(new Set());
  assert.equal(vide.tablesAutorisees.size, 0);
  assert.equal(vide.colonnesAutorisees.size, 0);

  const complet = collecterAutorisationsMigrations(new Set(['FN_envelopes', 'MB_budget_caps']));
  assert.ok(complet.tablesAutorisees.has('MP_project_overruns'));
  assert.ok(complet.colonnesAutorisees.get('MB_budgets')?.has('allocationCents'));
  assert.ok(complet.colonnesAutorisees.get('MB_budgets')?.has('capsCents'));
  assert.ok(complet.colonnesAutorisees.get('CL_closures')?.has('capsCents'));
});

test('base-essai · réutilisation via pool SOCLE_ESSAI_POOL, réinitialisation TRUNCATE et purge finale', async () => {
  const precedent = process.env.SOCLE_ESSAI_POOL;
  const runId = `ut_${process.pid}_${Date.now().toString(36)}`.slice(0, 20);
  process.env.SOCLE_ESSAI_POOL = runId;
  try {
    const premier = await ouvrirBaseEssai();
    assert.ok(premier.schema.startsWith(`essai_pool_${runId}_`));

    // Écrire une ligne dans PARAM_store et dans SY_users puis libérer.
    const c1 = new pg.Client({ connectionString: premier.url });
    await c1.connect();
    try {
      await c1.query(`INSERT INTO "PARAM_store" (key, value) VALUES ('temoinPool', '"oui"')`);
    } finally {
      await c1.end();
    }
    await premier.supprimer();

    // Seconde ouverture : doit réutiliser le même schéma remis à neuf (0 donnée résiduelle, @installation conservée).
    const second = await ouvrirBaseEssai();
    assert.equal(second.schema, premier.schema);
    const c2 = new pg.Client({ connectionString: second.url });
    await c2.connect();
    try {
      const { rows } = await c2.query('SELECT key FROM "PARAM_store" ORDER BY key');
      assert.deepEqual(rows.map((r) => r.key), ['@installation']);
    } finally {
      await c2.end();
    }
    await second.supprimer();

    // Option frais: true contourne le pool.
    const frais = await ouvrirBaseEssai({ frais: true });
    assert.ok(frais.schema.startsWith('essai_') && !frais.schema.startsWith('essai_pool_'));
    await frais.supprimer();
  } finally {
    if (precedent === undefined) delete process.env.SOCLE_ESSAI_POOL;
    else process.env.SOCLE_ESSAI_POOL = precedent;
    const purges = await purgerPoolEssais(runId);
    assert.equal(purges, 1);
  }
});
