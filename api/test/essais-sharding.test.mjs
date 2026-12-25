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
    run(f1, ['api/test/mode-pr.test.mjs']);
    run(f2, ['api/test/calculs-serveur.test.mjs']);
    run(fAll, ['api/test/mode-pr.test.mjs', 'api/test/calculs-serveur.test.mjs']);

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
