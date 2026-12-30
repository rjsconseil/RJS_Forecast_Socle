// MOTEUR 2IAM (2M_) — Installateur autonome PG 17 : monte, met à niveau ou retire le moteur sans trace.
// `client` : une connexion `pg` ouverte ayant le droit de créer le schéma cible (défaut `"2IAM"`).
import { _2M_DEFAULT_SCHEMA, _2m_createNames, _2m_quote } from './2m_names.mjs';
import { _2m_createScript, _2m_dropSql } from './2m_script.mjs';
import { _2m_installedVersion } from './2m_version.mjs';

async function _2m_exclusively(client, schema, transaction, work) {
  if (transaction) await client.query('BEGIN');
  try {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`2M_ENGINE:${schema}`]);
    const { rows: [quiet] } = await client.query(
      "SELECT current_setting('client_min_messages') AS level, set_config('client_min_messages', 'warning', true)",
    );
    const result = await work();
    await client.query("SELECT set_config('client_min_messages', $1, true)", [quiet.level]);
    if (transaction) await client.query('COMMIT');
    return result;
  } catch (cause) {
    if (transaction) await client.query('ROLLBACK');
    throw cause;
  }
}

/**
 * Installe ou met à niveau le Moteur 2IAM de façon atomique et idempotente.
 * @param {any} client
 * @param {{ assembly: any, schema?: string, transaction?: boolean, force?: boolean }} options
 * @returns {Promise<{ schema: string, version: string, previous: string | null, changed: boolean }>}
 */
export async function _2m_install(client, { assembly, schema = _2M_DEFAULT_SCHEMA, sensors = true, transaction = true, force = false }) {
  const script = _2m_createScript({ assembly, schema, sensors });
  return _2m_exclusively(client, schema, transaction, async () => {
    const previous = await _2m_installedVersion(client, schema);
    const changed = force || previous !== script.version;
    for (const step of changed ? script.steps : []) {
      try {
        await client.query(step.sql);
      } catch (cause) {
        throw new Error(`Installation Moteur 2IAM, étape « ${step.name} » : ${cause.message}`, { cause });
      }
    }
    return { schema, version: script.version, previous, changed };
  });
}

/**
 * Désinstalle le Moteur 2IAM du schéma cible. Avec `data: true`, retire aussi les tables de données et le schéma s'il est vide.
 * @returns {Promise<boolean>} faux si le moteur n'était pas installé dans ce schéma.
 */
export async function _2m_uninstall(client, { schema = _2M_DEFAULT_SCHEMA, data = false, transaction = true } = {}) {
  const names = _2m_createNames(schema);
  return _2m_exclusively(client, schema, transaction, async () => {
    const { rows: [register] } = await client.query('SELECT to_regclass($1) IS NOT NULL AS yes', [names.of('2M_objets')]);
    if (!register.yes) return false;
    await client.query(names.sql(_2m_dropSql({ data })));
    if (data) {
      const { rows: [left] } = await client.query(
        'SELECT EXISTS (SELECT 1 FROM pg_class c WHERE c.relnamespace = to_regnamespace($1)) OR EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = to_regnamespace($1)) AS some',
        [_2m_quote(schema)],
      );
      if (!left.some) await client.query(`DROP SCHEMA ${_2m_quote(schema)}`);
    }
    return true;
  });
}
