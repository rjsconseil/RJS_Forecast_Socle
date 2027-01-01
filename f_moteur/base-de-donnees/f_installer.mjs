// MOTEUR DE FINANCEMENT — Installateur : pose le moteur dans une base PostgreSQL, le remet à niveau, ou l'enlève sans laisser de trace.
// `client` : une connexion `pg` ouverte, qui a le droit de créer un schéma. Rien d'autre que PostgreSQL n'est nécessaire.
import { F_DEFAULT_SCHEMA, f_createNames, f_quote } from './f_names.mjs';
import { f_createScript, f_dropSql } from './f_script.mjs';
import { f_installedVersion } from './f_version.mjs';

/** Une lecture en cours peut croiser les verrous d'une remise à niveau à chaud : PostgreSQL annule alors l'une des deux, qui se refait. */
const F_DEADLOCK = '40P01';
const F_ATTEMPTS = 5;

/**
 * Une installation à la fois par schéma. Sans `transaction`, l'appelant tient déjà la sienne. Les avis « existe déjà, ignoré » que
 * PostgreSQL envoie à chaque remise à niveau sont tus le temps du travail ; un refus rend de toute façon la connexion à son état.
 */
async function f_exclusively(client, schema, transaction, work, attempt = 1) {
  if (transaction) await client.query('BEGIN');
  try {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`F_ENGINE:${schema}`]);
    const { rows: [quiet] } = await client.query("SELECT current_setting('client_min_messages') AS level, set_config('client_min_messages', 'warning', true)");
    const result = await work();
    await client.query("SELECT set_config('client_min_messages', $1, true)", [quiet.level]);
    if (transaction) await client.query('COMMIT');
    return result;
  } catch (cause) {
    if (!transaction) throw cause;
    await client.query('ROLLBACK');
    if ((cause.cause ?? cause).code !== F_DEADLOCK || attempt >= F_ATTEMPTS) throw cause;
    return f_exclusively(client, schema, transaction, work, attempt + 1);
  }
}

const F_STORAGE_PARAMS = Object.freeze([
  ['F_fingerprints', 'fillfactor = 80, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50'],
  ['F_movements', 'fillfactor = 85, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50'],
  ['F_series', 'fillfactor = 85, autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_threshold = 50'],
]);

/**
 * Installe le moteur, ou le remet à niveau ; les données sont gardées. Une base déjà à la bonne version n'est pas touchée.
 * @param {any} client
 * @param {{ assembly: any, schema?: string, sensors?: boolean, transaction?: boolean, force?: boolean }} options
 * @returns {Promise<{ schema: string, version: string, previous: string | null, changed: boolean }>}
 */
export async function f_install(client, { assembly, schema = F_DEFAULT_SCHEMA, sensors = true, transaction = true, force = false }) {
  const script = f_createScript({ assembly, schema, sensors });
  const names = f_createNames(schema);
  return f_exclusively(client, schema, transaction, async () => {
    const previous = await f_installedVersion(client, schema);
    const changed = force || previous !== script.version;
    for (const step of changed ? script.steps : []) {
      try {
        await client.query(step.sql);
      } catch (cause) {
        throw new Error(`Installation du moteur de financement, étape « ${step.name} » : ${cause.message}`, { cause });
      }
    }
    if (changed) {
      for (const [table, params] of F_STORAGE_PARAMS) {
        const ref = names.of(table);
        const { rows: [exists] } = await client.query('SELECT to_regclass($1) IS NOT NULL AS yes', [ref]);
        if (exists?.yes) {
          await client.query(`ALTER TABLE ${ref} SET (${params})`);
        }
      }
    }
    return { schema, version: script.version, previous, changed };
  });
}

/**
 * Enlève le moteur. Ses données restent, sauf avec `data` ; le schéma part alors aussi, s'il ne contient rien d'autre.
 * @returns {Promise<boolean>} faux quand le moteur n'y était pas
 */
export async function f_uninstall(client, { schema = F_DEFAULT_SCHEMA, data = false, transaction = true } = {}) {
  const names = f_createNames(schema);
  return f_exclusively(client, schema, transaction, async () => {
    const { rows: [register] } = await client.query('SELECT to_regclass($1) IS NOT NULL AS yes', [names.of('F_objects')]);
    if (!register.yes) return false;
    await client.query(names.sql(f_dropSql({ data })));
    if (data) {
      const { rows: [left] } = await client.query('SELECT EXISTS (SELECT 1 FROM pg_class c WHERE c.relnamespace = to_regnamespace($1)) OR EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = to_regnamespace($1)) AS some', [f_quote(schema)]);
      if (!left.some) await client.query(`DROP SCHEMA ${f_quote(schema)}`);
    }
    return true;
  });
}
