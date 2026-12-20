// Lanceur des tests de l'API : borne la concurrence sur les postes très multi-cœurs (ex. 18 cœurs sur Mac pour un
// PostgreSQL à max_connections = 100) afin d'éviter la saturation des connexions, sans ralentir la CI (2–4 cœurs),
// et active un pool de schémas pré-installés (`SOCLE_ESSAI_POOL`) purgé en fin d'exécution.
import { spawnSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { purgerPoolEssais } from '../base-de-donnees/installation/base-essai.mjs';

const concurrency = Math.max(1, Number(process.env.SOCLE_TEST_CONCURRENCY) || Math.min(availableParallelism(), 6));
const env = { ...process.env };
if (!env.SOCLE_PG_POOL) env.SOCLE_PG_POOL = '4';
if (!env.SOCLE_PG_IDLE_TIMEOUT_MS) env.SOCLE_PG_IDLE_TIMEOUT_MS = '500';
const runId = env.SOCLE_ESSAI_POOL === '0' ? null : (env.SOCLE_ESSAI_POOL || `t${process.pid}_${Date.now().toString(36)}`);
if (runId) env.SOCLE_ESSAI_POOL = runId;

const extra = process.argv.slice(2);
const targets = extra.length ? extra : ['api/test/*.test.mjs'];
let status = 1;
try {
  const res = spawnSync(
    process.execPath,
    ['--test', `--test-concurrency=${concurrency}`, ...targets],
    { stdio: 'inherit', env },
  );
  status = res.status ?? 1;
} finally {
  if (runId && !process.env.SOCLE_ESSAI_POOL) await purgerPoolEssais(runId);
}
process.exit(status);
