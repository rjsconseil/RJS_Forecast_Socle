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
  verifierEnvironnementTravail,
  verifierFichiersSuivis,
} from '../../scripts/livraison/certifier.mjs';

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
  ]);
  assert.equal(anomalies.length, 5);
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

test('livraison/certifier : exécution réelle du mode --securite sur le dépôt courant', async () => {
  const bilan = await executerCertification(['--securite'], { racine: RACINE });
  assert.equal(bilan.ok, true, bilan.rapport);
  assert.equal(bilan.resultats.length, 1);
  assert.equal(bilan.resultats[0].id, 'securite');
});
