// Contrôle des sources du moteur de Financement : le préfixe F_ n'est qu'à lui, et tout ce qui est à lui le porte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { f_controlSources } from '../../f_moteur/f_control.mjs';
import { CONTROLE_FINANCEMENT } from '../../scripts/controle-moteur.mjs';

const RACINE = fileURLToPath(new URL('../..', import.meta.url));

/** Un dépôt d'essai : `fichiers` = chemin → texte. */
function depot(t, fichiers = {}) {
  const racine = mkdtempSync(join(tmpdir(), 'f-controle-'));
  t.after(() => rmSync(racine, { recursive: true, force: true }));
  const poser = (chemin, texte) => {
    mkdirSync(dirname(join(racine, chemin)), { recursive: true });
    writeFileSync(join(racine, chemin), texte);
  };
  for (const [chemin, texte] of Object.entries(fichiers)) poser(chemin, texte);
  return { racine, poser };
}

test('le dépôt de Forecast respecte les règles du moteur de Financement', () => {
  const { files, problems } = f_controlSources({ root: RACINE, ...CONTROLE_FINANCEMENT });
  assert.deepEqual(problems, []);
  assert.ok(files > 1000, `${files} fichiers lus`);
});

test('chez un hôte, le préfixe est réservé : fichiers, dossiers, code, base, propriétés et réglages', (t) => {
  const { racine } = depot(t, {
    'src/f_pirate.mjs': 'export const ok = 1;',
    'src/F_dossier/ok.mjs': 'export const ok = 1;',
    'src/noms.mjs': 'const f_calcul = 1;\nclass F_Clandestin {}\nexport const ligne = { f_montant: 2 };\nligne.F_total = 3;',
    'src/table.sql': 'CREATE TABLE "F_pirate" (id text);\n-- "F_commentaire" est permis',
    'src/reglages.json': '{ "F_reglage": 1 }',
    'src/lecture.mjs': 'export const sql = `SELECT id FROM "Financement"."vue"`;',
    'src/branchements.mjs': [
      'export const mal = { F_EXT_X_inconnu: 1, F_EXT_MAUVAIS: 2, F_EXT_10_trop: 3 };',
      'export const bien = { F_EXT_C_host: 1, F_EXT_0_movements: 2, F_EXT_sql: 3, F_EXT_G_plafond: 4 };',
    ].join('\n'),
    'src/correct.mjs': '// f_libre dans un commentaire\nimport { x } from "./f_moteur/index.mjs";\nexport const pdf_moteur = 1; const F = 2; const fF_x = 3;',
    'web/hors-champ.mjs': 'const f_ailleurs = 1;',
  });
  const { files, problems } = f_controlSources({ root: racine, folders: ['src'] });
  const attendus = {
    'src/f_pirate.mjs': ['f_pirate.mjs'],
    'src/F_dossier/ok.mjs': ['F_dossier'],
    'src/noms.mjs': ['f_calcul', 'F_Clandestin', 'f_montant', 'F_total'],
    'src/table.sql': ['F_pirate'],
    'src/reglages.json': ['F_reglage'],
    'src/lecture.mjs': ['Financement'],
    'src/branchements.mjs': ['F_EXT_X_inconnu', 'F_EXT_MAUVAIS', 'F_EXT_10_trop'],
  };
  for (const [chemin, noms] of Object.entries(attendus)) {
    const trouves = problems.filter((p) => p.startsWith(`${chemin} : `));
    assert.deepEqual(trouves.map((p) => p.match(/« (.+?) »/)[1]).sort(), [...noms].sort(), chemin);
  }
  assert.equal(problems.length, Object.values(attendus).flat().length, problems.join('\n'));
  assert.ok(files > 8);
});

test('ceux qui parlent au moteur emploient ses noms, sans en ajouter', (t) => {
  const { racine } = depot(t, {
    'src/relais/index.mjs': 'import { f_createEngine } from "../../f_moteur/api/f_engine.mjs";\nexport const sql = `SELECT id FROM "Financement"."F_envelopes"`;\nexport const F_EXT_C_host = {};',
    'src/relais/intrus.mjs': 'export const f_ajout = 1;\nexport const sql = `CREATE TABLE "F_ajout" (id text)`;',
    'src/outil.mjs': 'import { f_assemble } from "../f_moteur/shared/f_assembly.mjs";',
    'src/autre.mjs': 'import { f_assemble } from "../f_moteur/shared/f_assembly.mjs";',
  });
  const { problems } = f_controlSources({ root: racine, folders: ['src'], callers: ['src/relais/', 'src/outil.mjs'] });
  assert.deepEqual(problems.map((p) => p.replace(/ : ce.*| : le.*/, '')), [
    'src/autre.mjs : « f_assemble »', 'src/autre.mjs : « f_assembly »',
    'src/relais/intrus.mjs : « f_ajout »', 'src/relais/intrus.mjs : « F_ajout »',
  ]);
});

test('dans le moteur, tout porte son préfixe, rien ne sort de lui, et aucune pièce ne tourne à vide', async (t) => {
  const { racine, poser } = depot(t);
  const moteur = join(racine, 'moteur-copie');
  cpSync(join(RACINE, 'f_moteur'), moteur, { recursive: true });
  const { f_controlSources: controler } = await import(pathToFileURL(join(moteur, 'f_control.mjs')).href);
  const problemes = () => controler({ root: racine, folders: [], hostWords: /\bMP_\w+/ }).problems;
  assert.deepEqual(problemes(), [], 'la copie se contrôle elle-même');

  const ajouter = (chemin, texte) => poser(join('moteur-copie', chemin), `${readFileSync(join(moteur, chemin), 'utf8')}\n${texte}\n`);
  poser('moteur-copie/api/autre/f_piece.mjs', 'export const f_piece = 1;');
  poser('moteur-copie/api/f_time/sans_prefixe.mjs', 'export const libre = 1;');
  poser('moteur-copie/base-de-donnees/pistons/F_EXT_9_orphan.sql', 'CREATE FUNCTION "F_EXT_9_orphan"() RETURNS TABLE (x text) AS $$ SELECT \'\' $$;');
  ajouter('base-de-donnees/pistons/F_EXT_1_rules.sql', '-- rien\nSELECT * FROM "F_EXT_3_balances"();');
  ajouter('base-de-donnees/f_core.sql', 'CREATE TABLE "nue" (id text); SELECT * FROM "F_envelopes";');
  ajouter('api/f_time/f_time.mjs', 'import pg from "pg";\nimport { x } from "../../../ailleurs.mjs";\nconst f_sql = "DROP TABLE x"; const f_hote = "MP_tasks";');
  ajouter('api/f_objects/f_guards.mjs', 'export const f_fuite = "f_envelopes";');

  const trouves = problemes().join('\n');
  for (const attendu of [
    /api\/autre\/f_piece\.mjs : « autre »/,
    /sans_prefixe\.mjs : « sans_prefixe\.mjs »/, /sans_prefixe\.mjs : « libre »/,
    /F_EXT_9_orphan\.sql : ce piston n’est dans aucune fiche/,
    /F_EXT_1_rules\.sql : l’étage 1 ne lit pas « F_EXT_3_balances »/,
    /f_core\.sql : « "nue" »/, /f_core\.sql : la partie générale ne connaît pas « F_envelopes »/,
    /f_time\.mjs : importe « pg »/, /f_time\.mjs : importe « \.\.\/\.\.\/\.\.\/ailleurs\.mjs »/,
    /f_time\.mjs : change la forme de la base/, /f_time\.mjs : « MP_tasks » vient de l’hôte/,
    /f_guards\.mjs : la partie générale ne connaît pas « f_envelopes »/,
  ]) assert.match(trouves, attendu);
  assert.equal(trouves.split('\n').length, 12, trouves);
});

test('une pièce que personne n’emploie est signalée', async (t) => {
  const { racine } = depot(t);
  const moteur = join(racine, 'moteur-copie');
  cpSync(join(RACINE, 'f_moteur'), moteur, { recursive: true });
  const fiche = join(moteur, 'shared/f_organs/f_lifecycle.mjs');
  const texte = readFileSync(fiche, 'utf8');
  const complete = texte.replace(/messages: \{/, "messages: {\n    'return.silent': { en: 'Never said.', fr: 'Jamais dit.' },");
  assert.notEqual(complete, texte);
  writeFileSync(fiche, complete);
  const { f_controlSources: controler } = await import(pathToFileURL(join(moteur, 'f_control.mjs')).href);
  assert.deepEqual(controler({ root: racine, folders: [] }).problems, ['« return.silent » (F10) : aucune pièce ne l’emploie.']);
});
