// Journalisation structurée légère (REV-11) : JSON sur stdout/stderr quand `SOCLE_LOG_JSON=1`,
// silencieux par défaut sous `node --test` pour ne pas bruiter les sorties de tests.
const isTest = () => process.env.NODE_TEST_CONTEXT !== undefined || process.argv.some((a) => a.includes('--test'));
const jsonMode = () => process.env.SOCLE_LOG_JSON === '1';

export function logEvent(level, event, fields = {}) {
  if (isTest() && process.env.SOCLE_LOG !== '1') return;
  const entry = { ts: new Date().toISOString(), level, event, ...fields };
  const line = jsonMode()
    ? JSON.stringify(entry)
    : `[${entry.ts}] ${level.toUpperCase()} ${event}${Object.keys(fields).length ? ' ' + JSON.stringify(fields) : ''}`;
  if (level === 'error' || level === 'warn') console.error(line);
  else console.log(line);
}
