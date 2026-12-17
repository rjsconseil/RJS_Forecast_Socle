// Plancher de couverture de tests de l'API (Axe 5) : exécute `node --test --experimental-test-coverage`
// et échoue si la couverture globale descend sous les planchers fixés.
import { spawnSync } from 'node:child_process';

const FLOORS = { lines: 90, branches: 84, functions: 88 };

const res = spawnSync(
  process.execPath,
  ['--test', '--experimental-test-coverage', 'api/test/*.test.mjs'],
  { encoding: 'utf8', env: process.env, maxBuffer: 50 * 1024 * 1024 },
);

const output = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
const summaryMatch = /all files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/.exec(output);
const tail = output.split('\n').slice(-25).join('\n');
process.stdout.write(`${tail}\n`);
// Tests en échec : leur nom et leur erreur, sinon la CI ne montre que la fin du rapport de couverture.
const lignes = output.split('\n');
const echecs = lignes.flatMap((l, i) => (/^\s*not ok /.test(l) && !/# SKIP|# TODO/.test(l) ? [lignes.slice(i, i + 25).join('\n')] : []));
if (echecs.length) process.stdout.write(`\n✗ Tests en échec :\n${echecs.join('\n---\n')}\n`);

if (res.status !== 0) process.exit(res.status ?? 1);
if (!summaryMatch) {
  console.error('✗ Impossible de lire la ligne de couverture « all files » dans la sortie de node --test.');
  process.exit(1);
}

const actual = {
  lines: Number(summaryMatch[1]),
  branches: Number(summaryMatch[2]),
  functions: Number(summaryMatch[3]),
};

const failed = [];
for (const [metric, floor] of Object.entries(FLOORS)) {
  const ok = actual[metric] >= floor;
  console.log(`${ok ? '✓' : '✗'} API ${metric} : ${actual[metric].toFixed(2)} % (plancher ${floor} %)`);
  if (!ok) failed.push(`${metric} (${actual[metric]} % < ${floor} %)`);
}

if (failed.length) {
  console.error(`✗ Couverture API sous le plancher : ${failed.join(', ')}`);
  process.exit(1);
}
