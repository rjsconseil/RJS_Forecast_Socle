// Sharding CI API et fusion LCOV : garantit une partition sans trou ni doublon et une fusion exacte des couvertures.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { lireShard, listerFichiersEssais, partitionnerFichiers } from '../../scripts/essais-api.mjs';
import { fusionnerLcov } from '../../scripts/api-coverage-threshold.mjs';

test('sharding API · partitionne 100 % des fichiers sans doublon ni omission et rejette les bornes invalides', () => {
  const tous = listerFichiersEssais();
  assert.ok(tous.length > 100, `attendu > 100 suites API, trouvé ${tous.length}`);
  const lots = [1, 2, 3].map((k) => partitionnerFichiers(tous, k, 3));
  assert.ok(lots.every((l) => Math.abs(l.length - tous.length / 3) <= 1), 'lots équilibrés à ±1 fichier');
  const reunion = lots.flat().sort((a, b) => a.localeCompare(b, 'en'));
  assert.deepEqual(reunion, tous, 'réunion exacte, zéro oubli et zéro doublon');

  assert.deepEqual(lireShard('2/3'), { index: 2, total: 3 });
  assert.equal(lireShard(undefined), null);
  assert.throws(() => lireShard('0/3'));
  assert.throws(() => lireShard('4/3'));
  assert.throws(() => lireShard('abc'));
});

test('fusion LCOV · union exacte des compteurs (lignes, fonctions homonymes sur même ligne, branches)', () => {
  const lot1 = [
    'TN:',
    'SF:api/src/ex.mjs',
    'FN:10,(empty)',
    'FN:10,(empty)',
    'FNDA:2,(empty)',
    'FNDA:0,(empty)',
    'DA:10,2',
    'DA:11,0',
    'BRDA:10,0,0,1',
    'BRDA:10,0,1,-',
    'BRDA:51,6,0,4',
    'end_of_record',
  ].join('\n');
  const lot2 = [
    'TN:',
    'SF:api/src/ex.mjs',
    'FN:5,(empty)',
    'FN:10,(empty)',
    'FN:10,(empty)',
    'FNDA:1,(empty)',
    'FNDA:0,(empty)',
    'FNDA:1,(empty)',
    'DA:5,1',
    'DA:10,0',
    'DA:11,3',
    'BRDA:10,0,0,0',
    'BRDA:10,0,1,2',
    // Décalage d'indice bloc V8 (8 au lieu de 6 car une fonction amont a été compilée dans ce lot).
    'BRDA:51,8,0,0',
    'end_of_record',
  ].join('\n');
  const m = fusionnerLcov([lot1, lot2]);
  assert.equal(m.files, 1);
  assert.equal(m.totaux.fnf, 3, 'aucun doublon de fonction malgré une fonction amont en plus dans le lot 2');
  assert.equal(m.totaux.brf, 3, 'aucun doublon de branche malgré le décalage d’indice bloc V8 (6 vs 8)');
  assert.equal(m.lines, 100);
  assert.equal(m.functions, 100);
  assert.equal(m.branches, 100);
  const seul = fusionnerLcov([lot1]);
  assert.equal(seul.lines, 50);
  assert.equal(seul.functions, 50);
  assert.equal(seul.branches.toFixed(2), '66.67');
});

test('fusion LCOV · correspond exactement au rapport natif Node sur plusieurs fichiers de test', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rjs-lcov-'));
  try {
    const f1 = path.join(tmp, 's1.lcov');
    const f2 = path.join(tmp, 's2.lcov');
    const fAll = path.join(tmp, 'all.lcov');
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const run = (out, tests) => execFileSync(process.execPath, [
      '--test', '--experimental-test-coverage',
      '--test-reporter=lcov', `--test-reporter-destination=${out}`,
      ...tests,
    ], { stdio: 'pipe', env });
    // Deux suites 100 % déterministes (sans pool PostgreSQL asynchrone) pour comparer les taux exacts.
    run(f1, ['api/test/mode-pr.test.mjs']);
    run(f2, ['api/test/controle-etats.test.mjs']);
    run(fAll, ['api/test/mode-pr.test.mjs', 'api/test/controle-etats.test.mjs']);

    const separe = fusionnerLcov([fs.readFileSync(f1, 'utf8'), fs.readFileSync(f2, 'utf8')]);
    const ensemble = fusionnerLcov([fs.readFileSync(fAll, 'utf8')]);
    assert.equal(separe.files, ensemble.files);
    assert.equal(separe.lines.toFixed(2), ensemble.lines.toFixed(2));
    assert.equal(separe.functions.toFixed(2), ensemble.functions.toFixed(2));
    assert.equal(separe.branches.toFixed(2), ensemble.branches.toFixed(2));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
