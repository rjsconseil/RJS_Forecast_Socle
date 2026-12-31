// Journalisation structurée légère (REV-11 / Palier 3) : JSON sur stdout/stderr quand `SOCLE_LOG_JSON=1`,
// filtrage par `SOCLE_LOG_LEVEL` (debug|info|warn|error), rédaction des champs sensibles,
// et silencieux par défaut sous `node --test` pour ne pas bruiter les sorties de tests.
import { currentCorrelation } from './m_correlation.mjs';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const SENSITIVE = /^(password|currentPassword|secret|totpSecret|totpCode|backupCodes|token|cookie|authorization|hash|salt)$/i;
const isTest = () => process.env.NODE_TEST_CONTEXT !== undefined || process.argv.some((a) => a.includes('--test'));
const jsonMode = () => process.env.SOCLE_LOG_JSON === '1';
const minLevel = () => LEVELS[String(process.env.SOCLE_LOG_LEVEL ?? 'info').toLowerCase()] ?? LEVELS.info;

function sanitize(fields) {
  if (!fields || typeof fields !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = SENSITIVE.test(k) ? '[REDACTED]' : v;
  }
  return out;
}

export function logEvent(level, event, fields = {}) {
  if (isTest() && process.env.SOCLE_LOG !== '1') return;
  if ((LEVELS[level] ?? LEVELS.info) < minLevel()) return;
  const corr = currentCorrelation();
  const safe = sanitize({
    ...(corr?.reqId && !('reqId' in fields) ? { reqId: corr.reqId } : {}),
    ...(corr?.traceId && !('traceId' in fields) ? { traceId: corr.traceId } : {}),
    ...fields,
  });
  const entry = { ts: new Date().toISOString(), level, event, ...safe };
  const line = jsonMode()
    ? JSON.stringify(entry)
    : `[${entry.ts}] ${level.toUpperCase()} ${event}${Object.keys(safe).length ? ' ' + JSON.stringify(safe) : ''}`;
  if (level === 'error' || level === 'warn') console.error(line);
  else console.log(line);
}
