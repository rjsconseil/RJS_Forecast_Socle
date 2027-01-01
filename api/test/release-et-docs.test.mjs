import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { genererSbom, verifierSbom } from '../../scripts/generer-sbom.mjs';
import { lireDocumentListeBlanche } from '../src/modules/exploitation/commun/docs-reader.mjs';
import { lireManifesteOutilsDisque as manifesteExploitation } from '../src/modules/exploitation/commun/manifeste-outils-reader.mjs';
import { lireManifesteOutilsDisque as manifesteProgramme } from '../src/modules/programme/manifeste-outils-reader.mjs';
import { PROGRAMME_EXPLOITATION_INITIAL } from '../src/modules/programme/seed-exploitation.mjs';
import { MANUELS_OFFICIELS, verifierDocsOfficielles } from '../../scripts/verifier-docs-officielles.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

/** Version attendue de chaque document officiel : 3.0, sauf ceux qui recevront une version plus récente. */
const VERSIONS_ATTENDUES = {};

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

  it('vérifie la synchronisation complète du corpus V3 (sources, PDF, renvois, liens et liste des fichiers)', async () => {
    const verif = await verifierDocsOfficielles();
    assert.equal(verif.ok, true, `Corpus désynchronisé : ${verif.anomalies.join('; ')}`);
    assert.equal(verif.manuels.length, MANUELS_OFFICIELS.length);
    for (const manuel of verif.manuels) {
      const attendue = VERSIONS_ATTENDUES[manuel.reference] ?? '3.0';
      assert.equal(manuel.version, attendue, `${manuel.reference} doit être en version ${attendue}`);
      assert.ok(manuel.pages > 10, `${manuel.reference} doit avoir un nombre de pages cohérent`);
    }
  });

  it('mène chaque ancien document au document V3 qui le remplace', () => {
    for (const [ancien, attendu] of [
      ['docs/Documentation_Outils/2_MCO/OUT-MCO-02_Incidents-Runbooks-I01-I12-et-PostMortems/OUT-MCO-02_Specification-Incidents-12-Runbooks-et-GameDay_v1.0.pdf', 'RJSF-ME-02'],
      ['docs/Documentation_Exploitation/1_Corpus_Exploitation/RJSF-ME-01_Methodes-installation-Forecast.pdf', 'RJSF-ME-01'],
      ['docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture.pdf', 'RJSF-DA-01'],
      ['docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/MANUEL-BPM-IA-FIRST-3D.md', 'RJSF-MA-01'],
    ]) {
      const lu = lireDocumentListeBlanche(ancien, { inclureContenu: false });
      assert.equal(lu.ok, true, `${ancien} : ${lu.message}`);
      assert.ok(lu.document.filename.startsWith(`${attendu}_`), `${ancien} doit mener à ${attendu}, pas à ${lu.document.filename}`);
    }
    assert.equal(lireDocumentListeBlanche('docs/Documentation_Outils/../../package.json').code, 'VALIDATION_ERROR');
    assert.equal(lireDocumentListeBlanche('docs/Documentation_Officielle/absent.pdf').code, 'NOT_FOUND');
  });

  it('relie les neuf outils de la jambe 2 à leur chapitre V3, empreintes à jour', () => {
    for (const lire of [manifesteExploitation, manifesteProgramme]) {
      const m = lire();
      assert.equal(m.disponible, true);
      assert.equal(m.outils.length, 9);
      assert.equal(m.derives, 0);
      for (const o of m.outils) assert.ok(existsSync(join(ROOT, o.pdf)) && existsSync(join(ROOT, o.source)), `${o.reference} mène à des fichiers présents`);
    }
    for (const t of PROGRAMME_EXPLOITATION_INITIAL.tools.filter((x) => x.specPdfPath)) {
      assert.ok(existsSync(join(ROOT, t.specPdfPath)) && existsSync(join(ROOT, t.specSourcePath)), `${t.code} : fiche d'origine à jour`);
    }
    for (const d of PROGRAMME_EXPLOITATION_INITIAL.deliverables) {
      for (const chemin of [d.sourcePath, d.pdfPath].filter(Boolean)) assert.ok(existsSync(join(ROOT, chemin)), `${d.code} : ${chemin}`);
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
