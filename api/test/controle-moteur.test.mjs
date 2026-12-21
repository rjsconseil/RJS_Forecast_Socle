// Garde-fou du moteur : vérifie l'exclusivité du préfixe M_/m_, la grammaire M_EXT_ et le DAG strict j < k.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { analyserMoteur, estNomMExtValide } from '../../scripts/controle-moteur.mjs';

test('controle:moteur · le dépôt respecte la règle M_/m_ et la grammaire M_EXT_', () => {
  const r = analyserMoteur();
  assert.deepEqual(r.problemes, []);
  assert.ok(r.fichiersScannes > 100);
});

test('controle:moteur · grammaire M_EXT_ accepte les 3 formes officielles et rejette les autres', () => {
  assert.equal(estNomMExtValide('M_EXT_flux'), true);
  assert.equal(estNomMExtValide('M_EXT_elements'), true);
  assert.equal(estNomMExtValide('M_EXT_0_mouvements'), true);
  assert.equal(estNomMExtValide('M_EXT_1_flux'), true);
  assert.equal(estNomMExtValide('M_EXT_2_enveloppes'), true);
  assert.equal(estNomMExtValide('M_EXT_C_schema'), true);
  assert.equal(estNomMExtValide('M_EXT_G_transition'), true);
  assert.equal(estNomMExtValide('M_EXT_H_apresEcriture'), true);
  assert.equal(estNomMExtValide('M_EXT_T_enveloppeProjet'), true);
  assert.equal(estNomMExtValide('M_EXT_L_muter'), true);

  assert.equal(estNomMExtValide('M_EXT_X_inconnu'), false);
  assert.equal(estNomMExtValide('M_EXT_MAUVAIS'), false);
  assert.equal(estNomMExtValide('M_EXT_'), false);
});

test('controle:moteur · bloque M_/m_ hors moteur, M_EXT_ malformé et violation du DAG j < k', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ctrl-moteur-'));
  try {
    fs.mkdirSync(path.join(tmp, 'api/src/modules/demo'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'api/src/moteur'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'base-de-donnees/objets'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'base-de-donnees/moteur'), { recursive: true });

    // Fichier m_* interdit hors moteur
    fs.writeFileSync(path.join(tmp, 'api/src/modules/demo/m_pirate.mjs'), 'export const ok = 1;\n');
    // Déclarations interdites + branchement M_EXT_ autorisé + M_EXT_ malformé
    fs.writeFileSync(path.join(tmp, 'api/src/modules/demo/service.mjs'), [
      'const m_interdit = 1;',
      'function m_calcul() { return 2; }',
      'class M_Clandestin {}',
      'export const M_EXT_T_adaptateur = (x) => x;',
      'export const M_EXT_Z_invalide = 3;',
    ].join('\n'));
    // Fichier moteur légitime + violation d'isolation moteur vers modules/
    fs.writeFileSync(path.join(tmp, 'api/src/moteur/m_core.mjs'), 'export class M_Core {}\nexport function m_run() {}\n');
    fs.writeFileSync(path.join(tmp, 'api/src/moteur/m_fuite.mjs'), "import '../modules/demo/service.mjs';\n");
    // Objet SQL M_* déclaré hors base-de-donnees/moteur/
    fs.writeFileSync(path.join(tmp, 'base-de-donnees/objets/99-test.sql'), 'CREATE TABLE "M_pirate" (id text);\n');
    // DAG M_EXT_ : un étage valide (2 -> 1, 0) et deux étages invalides (1 -> 2, 1 -> 1)
    fs.writeFileSync(path.join(tmp, 'base-de-donnees/moteur/m_ext_test.sql'), `
      CREATE OR REPLACE VIEW "M_EXT_2_enveloppes" AS SELECT * FROM "M_EXT_1_flux" JOIN "M_EXT_0_elements" USING (id);
      CREATE OR REPLACE VIEW "M_EXT_1_flux" AS SELECT * FROM "M_EXT_2_enveloppes";
      CREATE OR REPLACE VIEW "M_EXT_1_taxonomie" AS SELECT * FROM "M_EXT_1_flux";
    `);

    const r = analyserMoteur(tmp, { sousDossiers: ['api/src', 'base-de-donnees'] });
    const txt = r.problemes.join('\n');
    assert.match(txt, /m_pirate\.mjs : nom de fichier réservé au moteur/);
    assert.match(txt, /identifiant « m_interdit » interdit/);
    assert.match(txt, /identifiant « m_calcul » interdit/);
    assert.match(txt, /identifiant « M_Clandestin » interdit/);
    assert.doesNotMatch(txt, /M_EXT_T_adaptateur/);
    assert.doesNotMatch(txt, /m_core\.mjs/);
    assert.match(txt, /m_fuite\.mjs : violation d’isolation moteur/);
    assert.match(txt, /identifiant « M_EXT_Z_invalide » non conforme/);
    assert.match(txt, /déclaration SQL « M_pirate » interdite/);
    assert.match(txt, /violation DAG M_EXT_ — l'étage M_EXT_1_flux \(k=1\) ne peut pas référencer M_EXT_2_enveloppes \(j=2 >= 1\)/);
    assert.match(txt, /violation DAG M_EXT_ — l'étage M_EXT_1_taxonomie \(k=1\) ne peut pas référencer M_EXT_1_flux \(j=1 >= 1\)/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
