// MOTEUR 2IAM (2M_) — Lecture de la version installée dans un schéma PostgreSQL 17.
import { _2M_DEFAULT_SCHEMA, _2m_createNames } from './2m_names.mjs';

/** Retourne la version installée du Moteur 2IAM dans `schema`, ou `null` si absent. */
export async function _2m_installedVersion(client, schema = _2M_DEFAULT_SCHEMA) {
  const fn = `${_2m_createNames(schema).of('2M_FUNC_version_code')}()`;
  const { rows: [found] } = await client.query('SELECT to_regprocedure($1) IS NOT NULL AS yes', [fn]);
  if (!found.yes) return null;
  const { rows: [installed] } = await client.query(`SELECT ${fn} AS version`);
  return installed.version;
}
