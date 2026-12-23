// Garde-fou de la base : il accepte le mécanisme commun M_ et les noms « M_ (moteur) » / « sorte puis section »,
// refuse une procédure hors cadre, un objet mal nommé et toute DDL dans le code du site.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { analyser } from '../../scripts/controle-procedures.mjs';

test('controle:procedures : le dépôt suit le mécanisme commun M_', () => {
  const r = analyser();
  assert.deepEqual(r.problemes, []);
  assert.ok(r.procedures.includes('PROC_CL_periodes') && r.procedures.includes('PROC_CL_lot'));
  assert.deepEqual(r.ddl, [], 'aucune DDL dans le code du site');
  assert.deepEqual(r.totaux, { lecturesSansProcedure: 0, vues: 0 }, 'chaque lecture passe par une procédure, aucune vue métier');
});

test('controle:procedures : une procédure hors mécanisme est refusée', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'procs-'));
  fs.writeFileSync(path.join(dir, '03-lectures.sql'), `INSERT INTO "M_lectures" (nom, parametres, texte, version, "installeLe") VALUES ('a', '', 'SELECT 1', '1', now());\n`);
  fs.writeFileSync(path.join(dir, '08-test.sql'), `
CREATE OR REPLACE PROCEDURE "PROC_MB_plafonds"(profil text, jour date, mode text, seuil bigint,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$ BEGIN OPEN resultat FOR SELECT 1; END $$;
CREATE OR REPLACE PROCEDURE "calcul_libre"(x text)
LANGUAGE plpgsql AS $$ BEGIN NULL; END $$;
CREATE OR REPLACE VIEW forecast_vieille AS SELECT 1;
CREATE OR REPLACE FUNCTION "FUNC_XX_inconnue"() RETURNS int LANGUAGE sql AS $$ SELECT 1 $$;
CREATE OR REPLACE FUNCTION "FUNC_FN_valide"() RETURNS int LANGUAGE sql AS $$ SELECT 1 $$;
CREATE OR REPLACE FUNCTION "M_FUNC_commune"() RETURNS int LANGUAGE sql AS $$ SELECT 1 $$;
CREATE TRIGGER "TRIG_AFT_MB_recalcul" AFTER INSERT ON "MB_budgets" FOR EACH ROW EXECUTE FUNCTION f();
`);
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  fs.writeFileSync(path.join(site, 'moteur.mjs'), "// CREATE TABLE en commentaire : ignoré\nawait c.query('ALTER TABLE \"x\" ADD COLUMN y text');\n");
  const { problemes, totaux } = analyser(dir, { site });
  const texte = problemes.join('\n');
  assert.match(texte, /calcul_libre : une procedure se nomme PROC_<SECTION>_…/);
  assert.match(texte, /forecast_vieille : une view se nomme VIEW_<SECTION>_…/);
  assert.match(texte, /FUNC_XX_inconnue : section « XX » inconnue/);
  assert.doesNotMatch(texte, /FUNC_FN_valide|M_FUNC_commune|TRIG_AFT_MB_recalcul/);
  assert.match(texte, /PROC_MB_plafonds : paramètre « seuil bigint »/);
  assert.match(texte, /PROC_MB_plafonds : doit passer par "M_FUNC_empreinte"/);
  assert.match(texte, /table "MB_res_plafonds" manquante/);
  assert.match(texte, /Section MB : lot complet « PROC_MB_lot » manquant/);
  assert.match(texte, /moteur\.mjs:2 : instruction DDL dans le code du site/);
  assert.doesNotMatch(texte, /moteur\.mjs:1/);
  assert.equal(totaux.lecturesSansProcedure, 1);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.rmSync(site, { recursive: true, force: true });
});
