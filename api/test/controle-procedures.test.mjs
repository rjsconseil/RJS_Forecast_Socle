// Garde-fou des procédures de calcul : il accepte le mécanisme commun et refuse une procédure qui s'en écarte.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { analyser } from '../../scripts/controle-procedures.mjs';

test('controle:procedures : le dépôt suit le mécanisme commun', () => {
  const r = analyser();
  assert.deepEqual(r.problemes, []);
  assert.ok(r.procedures.includes('CL_periodes') && r.procedures.includes('CL_lot'));
});

test('controle:procedures : une procédure hors mécanisme est refusée', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'procs-'));
  fs.writeFileSync(path.join(dir, '03-lectures.sql'), '-- lecture a\nSELECT 1;\n');
  fs.writeFileSync(path.join(dir, '08-procedures.sql'), `
CREATE OR REPLACE PROCEDURE "MB_plafonds"(profil text, jour date, mode text, seuil bigint,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$ BEGIN OPEN resultat FOR SELECT 1; END $$;
CREATE OR REPLACE PROCEDURE "calcul_libre"(x text)
LANGUAGE plpgsql AS $$ BEGIN NULL; END $$;
`);
  const { problemes, totaux } = analyser(dir);
  const texte = problemes.join('\n');
  assert.match(texte, /calcul_libre : nom attendu/);
  assert.match(texte, /MB_plafonds : paramètre « seuil bigint »/);
  assert.match(texte, /MB_plafonds : doit passer par outils.empreinte/);
  assert.match(texte, /table "MB_res_plafonds" manquante/);
  assert.match(texte, /Section MB : lot complet « MB_lot » manquant/);
  assert.equal(totaux.lecturesSansProcedure, 1);
  fs.rmSync(dir, { recursive: true, force: true });
});
