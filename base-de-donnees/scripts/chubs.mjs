// CODE D'INSTALLATION DE LA BASE — the stack of each extra CHUB: its own schema (every application table, the site engine)
// and, next to it, its own copy of the Financing engine. Leg 2 is never installed here: it belongs to no CHUB.
import { SOCLE_MODULES } from '../../api/src/modules/index.mjs';
import { schemaFinancementDe } from '../installation/financement.mjs';
import { rechargerDepuis } from '../installation/recharger.mjs';
import { m_urlWithSchema } from '../../m_moteur/base-de-donnees/m_standalone.mjs';
import { memeBase } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { avecClient } from './sauvegarde.mjs';
import { verifier } from './verifier.mjs';

const quote = (name) => `"${String(name).replaceAll('"', '""')}"`;

/** Extra CHUBs of the topology with the address of their own schema. A CHUB without address is an error, not a silence. */
export function chubStores(topology, { env = process.env, principalUrl = env.SOCLE_PG_URL } = {}) {
  return topology.chubs.filter((c) => !c.principal).map((chub) => {
    const database = chub.pgUrlEnv === 'SOCLE_PG_URL' ? principalUrl : env[chub.pgUrlEnv];
    if (!database) throw new Error(`CHUB « ${chub.id} » : la variable ${chub.pgUrlEnv} (adresse de sa base) manque.`);
    const financingSchema = chub.financing?.schema ?? schemaFinancementDe(chub.schema);
    if (financingSchema !== schemaFinancementDe(chub.schema)) {
      throw new Error(`CHUB « ${chub.id} » : schéma Financement incohérent (${financingSchema} ≠ ${schemaFinancementDe(chub.schema)}).`);
    }
    return { chub, database, financingSchema, url: m_urlWithSchema(database, chub.schema) };
  });
}

const isInstalled = (database, schema) => avecClient(database, async (c) => Boolean(
  (await c.query('SELECT to_regclass($1::text) IS NOT NULL AS installed', [`${quote(schema)}."M_store"`])).rows[0].installed));

/** Installs a CHUB that is not there yet. An installed CHUB is only checked: its data are never touched here. */
export async function installChub({ chub, database, url }) {
  if (await isInstalled(database, chub.schema)) return { chub: chub.id, schema: chub.schema, installed: false, check: await verifier(url) };
  await avecClient(database, (c) => c.query(`CREATE SCHEMA IF NOT EXISTS ${quote(chub.schema)}`));
  const report = await installer(url, { modules: SOCLE_MODULES });
  return { chub: chub.id, schema: chub.schema, installed: true, ...report, check: await verifier(url) };
}

/** Reinstalls in a new database the CHUBs that shared the old one, with their data. */
export async function reloadChubs(stores, { oldDatabase, newDatabase }) {
  const reports = [];
  for (const { chub, database } of stores) {
    if (!memeBase(database, oldDatabase) || !(await isInstalled(oldDatabase, chub.schema))) continue;
    const oldUrl = m_urlWithSchema(oldDatabase, chub.schema);
    const url = m_urlWithSchema(newDatabase, chub.schema);
    await avecClient(newDatabase, (c) => c.query(`CREATE SCHEMA IF NOT EXISTS ${quote(chub.schema)}`));
    const report = await installer(url, { modules: SOCLE_MODULES, ancienneUrl: oldUrl, recharger: (client, plan) => rechargerDepuis(oldUrl, client, plan) });
    const check = await verifier(url);
    if (!check.aJour || check.tablesManquantes.length) throw new Error(`CHUB « ${chub.id} » incomplet dans la base neuve : ${JSON.stringify(check)}`);
    reports.push({ chub: chub.id, schema: chub.schema, ...report });
  }
  return reports;
}
