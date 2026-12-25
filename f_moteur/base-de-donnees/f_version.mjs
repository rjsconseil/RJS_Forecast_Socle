// MOTEUR DE FINANCEMENT — Version installée dans une base : lue par l'installateur, et par le serveur avant de servir.
import { F_DEFAULT_SCHEMA, f_createNames } from './f_names.mjs';

/** Version du moteur installée dans un schéma, ou `null` quand il n'y est pas. */
export async function f_installedVersion(client, schema = F_DEFAULT_SCHEMA) {
  const name = `${f_createNames(schema).of('F_FUNC_version_code')}()`;
  const { rows: [found] } = await client.query('SELECT to_regprocedure($1) IS NOT NULL AS yes', [name]);
  if (!found.yes) return null;
  const { rows: [installed] } = await client.query(`SELECT ${name} AS version`);
  return installed.version;
}
