import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { genererSbom, verifierSbom } from '../../scripts/generer-sbom.mjs';
import { MANUELS_OFFICIELS, verifierDocsOfficielles } from '../../scripts/verifier-docs-officielles.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

/** Version attendue de chaque manuel officiel : 1.1, sauf ceux qui ont reçu une version plus récente. */
const VERSIONS_ATTENDUES = { 'RJSF-MR-01': '1.2', 'RJSF-MR-02': '1.2' };

describe('Chaîne release, SBOM CycloneDX 1.5 et corpus officiel', () => {
  it('génère et valide un SBOM CycloneDX 1.5 complet avec les 3 paquets @rjs/* et pg', () => {
    const bom = genererSbom({ deterministe: true, horodatage: '2026-12-26T00:00:00.000Z' });
    const bilan = verifierSbom(bom);
    assert.equal(bilan.ok, true, `Anomalies SBOM : ${bilan.erreurs.join('; ')}`);
    assert.equal(bom.bomFormat, 'CycloneDX');
    assert.equal(bom.specVersion, '1.5');
    assert.equal(bilan.resume.internes, 3);
    assert.ok(bilan.resume.racine >= 1, 'Doit inclure les dépendances racine');
    assert.ok(bilan.resume.web >= 10, 'Doit inclure les dépendances web');

    const bom2 = genererSbom({ deterministe: true, horodatage: '2026-12-26T00:00:00.000Z' });
    assert.equal(bom.serialNumber, bom2.serialNumber, 'Le serialNumber déterministe doit être stable');

    const invalide = verifierSbom({ ...bom, specVersion: '1.4', components: [] });
    assert.equal(invalide.ok, false);
    assert.ok(invalide.erreurs.length >= 2);
  });

  it('vérifie la synchronisation complète des 4 manuels PDF officiels (sources ↔ plan.json ↔ PDF)', async () => {
    const verif = await verifierDocsOfficielles();
    assert.equal(verif.ok, true, `Corpus désynchronisé : ${verif.anomalies.join('; ')}`);
    assert.equal(verif.manuels.length, MANUELS_OFFICIELS.length);
    for (const manuel of verif.manuels) {
      const attendue = VERSIONS_ATTENDUES[manuel.reference] ?? '1.1';
      assert.equal(manuel.version, attendue, `${manuel.reference} doit être en version ${attendue}`);
      assert.ok(manuel.pages > 10, `${manuel.reference} doit avoir un nombre de pages cohérent`);
    }
  });

  it('déclare le workflow release.yml et les portes SBOM / corpus dans ci.yml', () => {
    const releaseYml = readFileSync(join(ROOT, '.github/workflows/release.yml'), 'utf8');
    for (const motif of [
      "tags:",
      "'v*'",
      'moteurs:empaqueter -- --tarballs',
      'chub:sdk',
      'sbom:generer',
      'docs:officielle:verifier',
      'SHA256SUMS.txt',
      'docker build',
      'gh release',
    ]) {
      assert.ok(releaseYml.includes(motif), `release.yml doit contenir ${motif}`);
    }

    const ciYml = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8');
    assert.ok(ciYml.includes('npm run docs:officielle:verifier'), 'ci.yml doit exécuter docs:officielle:verifier');
    assert.ok(ciYml.includes('npm run sbom:generer -- --verifier'), 'ci.yml doit exécuter sbom:generer -- --verifier');
  });
});
