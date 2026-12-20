// Tests du pipeline de certification de session (`scripts/livraison/certifier.mjs`, Lot S1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  RACINE,
  construirePlanPhases,
  executerCertification,
  formaterRapport,
  verifierAuditNpm,
  verifierEnvironnementTravail,
  verifierFichiersSuivis,
  verifierLiensDocs,
} from '../../scripts/livraison/certifier.mjs';

test('livraison/certifier : un audit absent, non concluant ou défavorable bloque la livraison', () => {
  const rapport = (high, critical) => JSON.stringify({ metadata: { vulnerabilities: { high, critical } } });
  assert.equal(verifierAuditNpm({ status: 0, stdout: rapport(0, 0) }, 'web'), null);
  assert.match(verifierAuditNpm({ status: 1, stdout: rapport(1, 2) }, 'web'), /1 high, 2 critical/);
  for (const stdout of ['', '{}', '{"error":"hors ligne"}', rapport(0, null), rapport(0, 0)]) {
    assert.match(verifierAuditNpm({ status: 1, stdout }, 'web'), /non concluant/);
  }
  assert.match(verifierAuditNpm({ status: 0, stdout: '{}' }, 'web'), /non concluant/);
});

test('livraison/certifier : détection des fichiers sensibles suivis par Git', () => {
  assert.deepEqual(verifierFichiersSuivis([
    'README.md',
    'deploy/site.env.example',
    'api/src/http.mjs',
    'base-de-donnees/objets/00-filtres.sql',
  ]), []);

  const anomalies = verifierFichiersSuivis([
    'api/data/site.env',
    '.env.production',
    'deploy/tls.key',
    'base-de-donnees/sauvegardes/rjs_forecast-20261220.sql',
    'api/data/local.sqlite',
    'récupération/client.dump',
  ]);
  assert.equal(anomalies.length, 6);
  assert.ok(anomalies.some((a) => a.includes('site.env')));
  assert.ok(anomalies.some((a) => a.includes('tls.key')));
  assert.ok(anomalies.some((a) => a.includes('sauvegardes')));
});

test('livraison/certifier : garde anti-site.env et vérification deploy-check', () => {
  const dir = mkdtempSync(join(tmpdir(), 'certif-env-'));
  try {
    mkdirSync(join(dir, 'api/data'), { recursive: true });
    mkdirSync(join(dir, 'scripts'), { recursive: true });
    writeFileSync(join(dir, 'api/data/site.env'), 'SOCLE_PG_URL=postgres://localhost/rjs_forecast\n');
    const p1 = verifierEnvironnementTravail({ racine: dir, env: {}, exigerBaseEssai: true });
    assert.ok(p1.some((m) => m.includes('site.env')));
    assert.ok(p1.some((m) => m.includes('SOCLE_PG_URL_ESSAIS')));
    assert.ok(p1.some((m) => m.includes('deploy-check.mjs')));

    rmSync(join(dir, 'api/data/site.env'));
    writeFileSync(join(dir, 'scripts/deploy-check.mjs'), 'SOCLE_AUTH SOCLE_COOKIE_SECURE SOCLE_ALLOWED_HOSTS J1_ENABLE_RECETTE_RESET');
    assert.deepEqual(verifierEnvironnementTravail({ racine: dir, env: { SOCLE_PG_URL_ESSAIS: 'postgres://localhost/socle_test' }, exigerBaseEssai: true }), []);
    for (const base of ['postgres', 'rjs_forecast', 'rjs_forecast_avant_20261201', 'template1', 'test?database=postgres', '%ZZ']) {
      const problemes = verifierEnvironnementTravail({ racine: dir, env: { SOCLE_PG_URL_ESSAIS: 'postgres://localhost/' + base } });
      assert.match(problemes.join(' '), /SOCLE_PG_URL_ESSAIS/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('livraison/certifier : construction des plans et formatage du rapport', () => {
  assert.deepEqual(construirePlanPhases({ securiteSeulement: true }).map((p) => p.id), ['securite']);
  assert.deepEqual(construirePlanPhases({ rapide: true }).map((p) => p.id), ['securite', 'garde-fous']);
  assert.deepEqual(construirePlanPhases({}).map((p) => p.id), ['securite', 'garde-fous', 'base-vierge', 'api', 'site', 'recette-e2e']);
  const sansE2e = construirePlanPhases({ sansE2e: true }).find((p) => p.id === 'recette-e2e');
  assert.equal(sansE2e.commandes.length, 1);

  const okTxt = formaterRapport([{ id: 'securite', titre: 'Sécurité', ok: true, dureeMs: 1200, detail: 'RAS' }], { dureeTotaleMs: 1200 });
  assert.match(okTxt, /✓ \[securite\]/);
  assert.match(okTxt, /Certification réussie/);

  const koTxt = formaterRapport([{ id: 'securite', titre: 'Sécurité', ok: false, dureeMs: 500, detail: 'KO' }], { dureeTotaleMs: 500 });
  assert.match(koTxt, /✗ \[securite\]/);
  assert.match(koTxt, /Certification en échec/);
});

test('livraison/certifier : vérification des liens locaux dans la documentation vivante', () => {
  const dir = mkdtempSync(join(tmpdir(), 'certif-docs-'));
  try {
    mkdirSync(join(dir, 'docs/archives'), { recursive: true });
    writeFileSync(join(dir, 'README.md'), '[ok](docs/ok.md) et [mort](docs/absent.md)\n```\n[ignore](docs/code.md)\n```\n');
    writeFileSync(join(dir, 'docs/ok.md'), '[ext](https://example.test) [ancre](#top)\n');
    writeFileSync(join(dir, 'docs/archives/vieux.md'), '[ignoreArchive](absent-archive.md)\n');
    const res = verifierLiensDocs(dir);
    assert.equal(res.fichiers, 2);
    assert.deepEqual(res.casses, ['README.md → docs/absent.md']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const reel = verifierLiensDocs(RACINE);
  assert.ok(reel.fichiers >= 15);
  assert.deepEqual(reel.casses, [], `Liens cassés dans la doc vivante :\n${reel.casses.join('\n')}`);
});

test('livraison/certifier : exécution réelle du mode --securite sur le dépôt courant', async () => {
  const bilan = await executerCertification(['--securite'], { racine: RACINE });
  assert.equal(bilan.ok, true, bilan.rapport);
  assert.equal(bilan.resultats.length, 1);
  assert.equal(bilan.resultats[0].id, 'securite');
});
