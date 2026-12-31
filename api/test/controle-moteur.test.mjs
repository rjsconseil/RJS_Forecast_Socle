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
  assert.equal(estNomMExtValide('M_EXT_flows'), true);
  assert.equal(estNomMExtValide('M_EXT_items'), true);
  assert.equal(estNomMExtValide('M_EXT_0_movements'), true);
  assert.equal(estNomMExtValide('M_EXT_1_flows'), true);
  assert.equal(estNomMExtValide('M_EXT_2_envelopes'), true);
  assert.equal(estNomMExtValide('M_EXT_C_schema'), true);
  assert.equal(estNomMExtValide('M_EXT_G_transition'), true);
  assert.equal(estNomMExtValide('M_EXT_H_afterWrite'), true);
  assert.equal(estNomMExtValide('M_EXT_T_projectEnvelope'), true);
  assert.equal(estNomMExtValide('M_EXT_L_mutate'), true);

  assert.equal(estNomMExtValide('M_EXT_X_inconnu'), false);
  assert.equal(estNomMExtValide('M_EXT_MAUVAIS'), false);
  assert.equal(estNomMExtValide('M_EXT_'), false);
});

test('controle:moteur · bloque M_/m_ hors moteur, M_EXT_ malformé et violation du DAG j < k', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ctrl-moteur-'));
  try {
    fs.mkdirSync(path.join(tmp, 'api/src/modules/demo'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'm_moteur/api'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'base-de-donnees/objets'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'm_moteur/base-de-donnees'), { recursive: true });

    // Fichier m_* interdit hors moteur
    fs.writeFileSync(path.join(tmp, 'api/src/modules/demo/m_pirate.mjs'), 'export const ok = 1;\n');
    // Déclarations interdites + branchement M_EXT_ autorisé + M_EXT_ malformé
    fs.writeFileSync(path.join(tmp, 'api/src/modules/demo/service.mjs'), [
      'const m_interdit = 1;',
      'function m_calculation() { return 2; }',
      'class M_Clandestin {}',
      'export const M_EXT_T_adapter = (x) => x;',
      'export const M_EXT_Z_invalide = 3;',
    ].join('\n'));
    // Fichier moteur légitime + violation d'isolation moteur vers modules/
    fs.writeFileSync(path.join(tmp, 'm_moteur/api/m_core.mjs'), 'export class M_Core {}\nexport function m_run() {}\n');
    fs.writeFileSync(path.join(tmp, 'm_moteur/api/m_fuite.mjs'), "import '../../api/src/modules/demo/service.mjs';\n");
    // Objet SQL M_* déclaré hors m_moteur/base-de-donnees/
    fs.writeFileSync(path.join(tmp, 'base-de-donnees/objets/99-test.sql'), 'CREATE TABLE "M_pirate" (id text);\n');
    // DAG M_EXT_ : un étage valide (2 -> 1, 0) et deux étages invalides (1 -> 2, 1 -> 1)
    fs.writeFileSync(path.join(tmp, 'm_moteur/base-de-donnees/m_ext_test.sql'), `
      CREATE OR REPLACE VIEW "M_EXT_2_envelopes" AS SELECT * FROM "M_EXT_1_flows" JOIN "M_EXT_0_items" USING (id);
      CREATE OR REPLACE VIEW "M_EXT_1_flows" AS SELECT * FROM "M_EXT_2_envelopes";
      CREATE OR REPLACE VIEW "M_EXT_1_taxonomy" AS SELECT * FROM "M_EXT_1_flows";
    `);

    const r = analyserMoteur(tmp, { sousDossiers: ['m_moteur', 'api/src', 'base-de-donnees'] });
    const txt = r.problemes.join('\n');
    assert.match(txt, /m_pirate\.mjs : nom de fichier réservé au moteur/);
    assert.match(txt, /identifiant « m_interdit » interdit/);
    assert.match(txt, /identifiant « m_calculation » interdit/);
    assert.match(txt, /identifiant « M_Clandestin » interdit/);
    assert.doesNotMatch(txt, /M_EXT_T_adapter/);
    assert.doesNotMatch(txt, /m_core\.mjs/);
    assert.match(txt, /m_fuite\.mjs : violation d’isolation moteur/);
    assert.match(txt, /identifiant « M_EXT_Z_invalide » non conforme/);
    assert.match(txt, /déclaration SQL « M_pirate » interdite/);
    assert.match(txt, /violation DAG M_EXT_ — l'étage M_EXT_1_flows \(k=1\) ne peut pas référencer M_EXT_2_envelopes \(j=2 >= 1\)/);
    assert.match(txt, /violation DAG M_EXT_ — l'étage M_EXT_1_taxonomy \(k=1\) ne peut pas référencer M_EXT_1_flows \(j=1 >= 1\)/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('controle:moteur · bloque les fuites produit dans moteur/ (règle 5) et les pistons morts M_EXT_ (règle 6)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ctrl-moteur-v3-'));
  try {
    fs.mkdirSync(path.join(tmp, 'm_moteur/api'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'api/src/modules/demo'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'm_moteur/base-de-donnees'), { recursive: true });
    fs.mkdirSync(path.join(tmp, 'base-de-donnees/objets'), { recursive: true });

    // Fuite produit dans moteur JS et SQL (règle 5)
    fs.writeFileSync(path.join(tmp, 'm_moteur/api/m_fuite_route.mjs'), "export const r = '/bpm-astra/home';\n");
    fs.writeFileSync(path.join(tmp, 'm_moteur/base-de-donnees/m_fuite_sql.sql'), 'CREATE OR REPLACE VIEW "M_VIEW_bad" AS SELECT * FROM "MQ_operations";\n');
    // Pistons morts (règle 6) : bus étage 0 non alimenté et étage 2 non consommé hors définition
    fs.writeFileSync(path.join(tmp, 'm_moteur/base-de-donnees/m_extensions_sql.mjs'), 'export const M_EXT_C_stage0Contracts = { M_EXT_0_orphan: [] };\n');
    fs.writeFileSync(path.join(tmp, 'm_moteur/base-de-donnees/m_piston_mort.sql'), 'CREATE OR REPLACE VIEW "M_EXT_2_dead" AS SELECT 1;\n');

    const r = analyserMoteur(tmp, { sousDossiers: ['m_moteur', 'api/src', 'base-de-donnees'], verifierPistonsMorts: true });
    const txt = r.problemes.join('\n');
    assert.match(txt, /m_fuite_route\.mjs : fuite produit dans le moteur — référence interdite à « \/bpm-astra »/);
    assert.match(txt, /m_fuite_sql\.sql : fuite produit dans le moteur — référence interdite à « MQ_operations »/);
    assert.match(txt, /piston mort — le bus « M_EXT_0_orphan » n'est alimenté par aucun module/);
    assert.match(txt, /piston mort — le bus « M_EXT_0_orphan » n'est consommé par aucun organe SQL/);
    assert.match(txt, /m_piston_mort\.sql : piston mort — l'étage « M_EXT_2_dead » n'est consommé par aucun objet SQL externe/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
