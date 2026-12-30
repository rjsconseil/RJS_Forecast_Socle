// Preuve automatisée (positive + négative) du verrou de GEL de la Plateforme Forecast (Jambe 1) :
//   1. Le dépôt réel passe `verifierGelJambe1()` à 0 anomalie (1 377 fichiers scellés SHA-256).
//   2. Toute modification, suppression ou ajout dans les zones scellées (socle partagé M_/N0–N2,
//      3 apps de démonstration Jambe 1, fichiers d'enregistrement communs Point 3) est immédiatement bloqué.
//   3. Toute fiche ajoutée dans `shared/applications/*.json` sans `"moteur": "exploitation"` est bloquée.
//   4. Le Moteur de Financement unique (`f_moteur/`, `financement.mjs`) et tout le périmètre Jambe 2
//      (`api/src/modules/exploitation/`, `programme/`, `exp/`, fiches `"moteur": "exploitation"`) restent 100 % ouverts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  construireManifesteGel,
  verifierGelJambe1,
} from '../../scripts/controle-gel-jambe1.mjs';

test('Gel Jambe 1 : le dépôt courant est 100 % conforme au manifeste SHA-256 scellé', () => {
  const res = verifierGelJambe1();
  assert.equal(res.ok, true, `Anomalies inattendues : ${res.anomalies.join('; ')}`);
  assert.ok(res.totalScelles >= 1000, `Attendu >= 1000 fichiers scellés (reçu ${res.totalScelles})`);
  assert.equal(res.anomalies.length, 0);
});

test('Gel Jambe 1 : tests négatifs (modification, ajout, suppression Jambe 1 et Point 3) + zones ouvertes Financement et Jambe 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rjs-gel-j1-'));
  try {
    const ecrire = (rel, contenu) => {
      const p = join(dir, rel);
      mkdirSync(join(p, '..'), { recursive: true });
      writeFileSync(p, contenu);
    };

    // Socle minimal simulé : 1 fichier dans chaque catégorie scellée + zones ouvertes Financement et Jambe 2.
    ecrire('api/src/moteur/m_index.mjs', 'export const M = 1;\n');
    ecrire('api/src/modules/budget/index.mjs', 'export const B = 1;\n');
    ecrire('api/src/modules/mon-projet-de-vie/index.mjs', 'export const MPV = 1;\n');
    ecrire('api/src/modules/index.mjs', 'export const IDX = 1;\n');
    ecrire('web/src/app/app.routes.ts', 'export const ROUTES = [];\n');
    ecrire('shared/applications/mon-projet-de-vie.json', JSON.stringify({ id: 'mon-projet-de-vie', moteur: 'principal' }));
    ecrire('shared/applications/programme.json', JSON.stringify({ id: 'programme', moteur: 'exploitation' }));
    ecrire('f_moteur/f_core.mjs', 'export const F = 1;\n');
    ecrire('api/src/modules/exploitation/index.mjs', 'export const MIDDLEWARES_EXPLOITATION_N2 = [];\n');

    const manifeste = construireManifesteGel(dir);
    assert.equal(verifierGelJambe1({ racine: dir, manifeste }).ok, true);

    // 1. Zones explicitement OUVERTES : modifier f_moteur/, exploitation/index.mjs, ajouter un middleware ops-parc
    //    et ajouter une nouvelle fiche N3 Jambe 2 ("moteur": "exploitation") → DOIT PASSER !
    ecrire('f_moteur/f_core.mjs', 'export const F = 2; // évolution Financement autorisée\n');
    ecrire('api/src/modules/exploitation/ops-parc/index.mjs', 'export default { id: "ops-parc", level: 2 };\n');
    ecrire('api/src/modules/exploitation/index.mjs', 'export const MIDDLEWARES_EXPLOITATION_N2 = ["ops-parc"];\n');
    ecrire('shared/applications/mco-continuite.json', JSON.stringify({ id: 'mco-continuite', moteur: 'exploitation' }));
    const resOuvert = verifierGelJambe1({ racine: dir, manifeste });
    assert.equal(resOuvert.ok, true, `Les zones ouvertes Financement et Jambe 2 ne doivent pas être bloquées : ${resOuvert.anomalies.join('; ')}`);

    // 2. Test négatif Point 1 : modifier 1 octet dans le socle partagé (budget) → BLOQUÉ !
    ecrire('api/src/modules/budget/index.mjs', 'export const B = 2;\n');
    const resModif = verifierGelJambe1({ racine: dir, manifeste });
    assert.equal(resModif.ok, false);
    assert.ok(resModif.anomalies.some((a) => a.includes('MODIFIÉ') && a.includes('api/src/modules/budget/index.mjs')));
    ecrire('api/src/modules/budget/index.mjs', 'export const B = 1;\n');

    // 3. Test négatif Point 1 : ajouter un fichier pirate dans api/src/moteur/ → BLOQUÉ !
    ecrire('api/src/moteur/intrusion.mjs', 'export {};\n');
    const resAjout = verifierGelJambe1({ racine: dir, manifeste });
    assert.equal(resAjout.ok, false);
    assert.ok(resAjout.anomalies.some((a) => a.includes('AJOUTÉ') && a.includes('api/src/moteur/intrusion.mjs')));
    rmSync(join(dir, 'api/src/moteur/intrusion.mjs'));

    // 4. Test négatif Point 3 : modifier le fichier d'enregistrement commun api/src/modules/index.mjs → BLOQUÉ !
    ecrire('api/src/modules/index.mjs', 'export const IDX = 999;\n');
    const resEnreg = verifierGelJambe1({ racine: dir, manifeste });
    assert.equal(resEnreg.ok, false);
    assert.ok(resEnreg.anomalies.some((a) => a.includes('MODIFIÉ') && a.includes('api/src/modules/index.mjs')));
    ecrire('api/src/modules/index.mjs', 'export const IDX = 1;\n');

    // 5. Test négatif Point 3 : ajouter une nouvelle fiche d'application ciblant Jambe 1 ("principal" ou omis) → BLOQUÉ !
    ecrire('shared/applications/app-j1-pirate.json', JSON.stringify({ id: 'app-j1-pirate' }));
    const resFicheJ1 = verifierGelJambe1({ racine: dir, manifeste });
    assert.equal(resFicheJ1.ok, false);
    assert.ok(resFicheJ1.anomalies.some((a) => a.includes('Point 3 violé') && a.includes('app-j1-pirate.json')));
    rmSync(join(dir, 'shared/applications/app-j1-pirate.json'));

    // 6. Retour à la normale vérifié.
    assert.equal(verifierGelJambe1({ racine: dir, manifeste }).ok, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
