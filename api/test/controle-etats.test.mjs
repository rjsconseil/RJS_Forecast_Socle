// Garde-fou des états en dur dans les modules (Lot B.4) : accepte les modules alignés sur ETATS.* / PREDICATS_ETATS.*
// et refuse toute comparaison directe sur une colonne gouvernée par PARAM_etats.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scan, verify } from '../../scripts/controle-etats.mjs';

test('controle:etats : aucun état en dur dans api/src/modules (plafond 0)', () => {
  const rapport = scan();
  const { problems, max } = verify(rapport);
  assert.equal(max, 0);
  assert.deepEqual(rapport.trouves, []);
  assert.deepEqual(problems, []);
});

test('controle:etats : détecte les comparaisons directes et ensembles en dur sur les colonnes PARAM_etats', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'etats-'));
  fs.writeFileSync(path.join(dir, 'mauvais.mjs'), [
    '// Commentaire ignoré : op.status === \'realized\'',
    'const ok = op.status === ETATS.statutMouvement.realized;',
    'const bad1 = op.status === \'realized\';',
    'const bad2 = \'charge\' !== line.direction;',
    'const bad3 = [\'pending\', \'awaiting-life\'].includes(req.status);',
    'const bad4 = new Set([\'approved\', \'billed\']);',
  ].join('\n'));
  try {
    const rapport = scan(dir);
    assert.equal(rapport.total, 4);
    assert.deepEqual(rapport.trouves.map((t) => t.ligne), [3, 4, 5, 6]);
    const { problems } = verify(rapport);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /4 comparaison\(s\)/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
