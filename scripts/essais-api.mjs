// Même contrat d'exécution pour les tests interactifs, le sharding CI (`SOCLE_TEST_SHARD=k/n`) et la mesure de couverture.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { purgerPoolEssais } from '../m_moteur/base-de-donnees/m_test_database.mjs';

/** Liste triée et déterministe des fichiers de tests API (`api/test/*.test.mjs`). */
export function listerFichiersEssais(repertoire = 'api/test') {
  return fs.readdirSync(repertoire)
    .filter((f) => f.endsWith('.test.mjs'))
    .sort((a, b) => a.localeCompare(b, 'en'))
    .map((f) => path.posix.join(repertoire, f));
}

/** Découpe une spec `k/n` (ex. `2/3`) en `{ index, total }`. */
export function lireShard(spec) {
  if (!spec) return null;
  const m = /^(\d+)\/(\d+)$/.exec(String(spec).trim());
  if (!m) throw new Error(`SOCLE_TEST_SHARD invalide : « ${spec} » (attendu k/n, ex. 1/3).`);
  const [index, total] = [Number(m[1]), Number(m[2])];
  if (total < 1 || index < 1 || index > total) throw new Error(`SOCLE_TEST_SHARD hors bornes : ${index}/${total}.`);
  return { index, total };
}

/** Répartition entrelacée (round-robin) : équilibre les suites lentes entre lots sans chevauchement ni oubli. */
export function partitionnerFichiers(fichiers, index, total) {
  if (!Number.isSafeInteger(total) || total < 1 || !Number.isSafeInteger(index) || index < 1 || index > total) {
    throw new Error(`Lot invalide : ${index}/${total}.`);
  }
  return fichiers.filter((_, i) => (i % total) === (index - 1));
}

export function configurationEssais(source = process.env) {
  const env = { ...source };
  const concurrence = env.SOCLE_TEST_CONCURRENCY ? Number(env.SOCLE_TEST_CONCURRENCY) : Math.min(availableParallelism(), 6);
  if (!Number.isSafeInteger(concurrence) || concurrence < 1) throw new Error('SOCLE_TEST_CONCURRENCY doit être un entier positif.');
  env.SOCLE_PG_POOL ||= '4';
  env.SOCLE_PG_IDLE_TIMEOUT_MS ||= '500';
  const propre = !env.SOCLE_ESSAI_POOL;
  if (propre) env.SOCLE_ESSAI_POOL = 't' + process.pid + '_' + Date.now().toString(36);
  return { env, concurrence, aPurger: propre ? env.SOCLE_ESSAI_POOL : null };
}

/** Trie une liste de fichiers par taille décroissante (ordonnancement LPT : lance les suites les plus lourdes en premier et équilibre les lots). */
function trierParTailleDecroissante(fichiers) {
  return [...fichiers].sort((a, b) => (fs.statSync(b).size - fs.statSync(a).size) || a.localeCompare(b, 'en'));
}

export async function lancerEssais({ couverture = false, fichiers = [], shard = process.env.SOCLE_TEST_SHARD, lcovPath = null } = {}) {
  const { env, concurrence, aPurger } = configurationEssais();
  const lot = lireShard(shard);
  const cibles = fichiers.length
    ? fichiers
    : lot
      ? partitionnerFichiers(trierParTailleDecroissante(listerFichiersEssais()), lot.index, lot.total)
      : ['api/test/*.test.mjs'];
  if (lcovPath) fs.mkdirSync(path.dirname(lcovPath), { recursive: true });
  const reporters = couverture
    ? lcovPath
      ? ['--experimental-test-coverage', '--test-reporter=lcov', `--test-reporter-destination=${lcovPath}`, '--test-reporter=spec', '--test-reporter-destination=stdout']
      : ['--experimental-test-coverage', '--test-reporter=tap']
    : [];
  const capture = couverture && !lcovPath;
  try {
    const resultat = spawnSync(
      process.execPath,
      ['--test', '--test-concurrency=' + concurrence, ...reporters, ...cibles],
      capture ? { encoding: 'utf8', env, maxBuffer: 50 * 1024 * 1024 } : { stdio: 'inherit', env },
    );
    if (resultat.error) throw resultat.error;
    return resultat;
  } finally {
    if (aPurger) await purgerPoolEssais(aPurger);
  }
}
