// Même contrat d'exécution pour les tests interactifs et la mesure de couverture.
import { spawnSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { purgerPoolEssais } from '../base-de-donnees/installation/base-essai.mjs';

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

export async function lancerEssais({ couverture = false, fichiers = [] } = {}) {
  const { env, concurrence, aPurger } = configurationEssais();
  try {
    const resultat = spawnSync(process.execPath, [
      '--test', '--test-concurrency=' + concurrence,
      ...(couverture ? ['--experimental-test-coverage', '--test-reporter=tap'] : []),
      ...(fichiers.length ? fichiers : ['api/test/*.test.mjs']),
    ], couverture ? { encoding: 'utf8', env, maxBuffer: 50 * 1024 * 1024 } : { stdio: 'inherit', env });
    if (resultat.error) throw resultat.error;
    return resultat;
  } finally {
    if (aPurger) await purgerPoolEssais(aPurger);
  }
}
