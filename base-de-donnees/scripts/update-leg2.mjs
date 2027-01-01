// CODE D'INSTALLATION DE LA BASE — mise à jour SUR PLACE de la jambe 2 (`npm run base:mettre-a-jour -- --jambe2`).
//
// `base:mettre-a-jour` recopie toute la base dans une neuve : juste, mais sans intérêt quand seule la jambe 2 a changé et que le
// reste pèse plusieurs Go. Ici, seuls ses schémas (`LEG2_SCHEMAS`) sont réinstallés et rechargés. Une base modèle, installée à côté par les
// scripts à jour, donne la structure attendue du reste : au premier écart, rien n'est changé.
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { CLE_VERSION, versionInstallation } from '../../m_moteur/base-de-donnees/m_version.mjs';
import { schemaFinancementDe } from '../installation/financement.mjs';
import { schemaGenealogieDe } from '../installation/ops-genealogie.mjs';
import { installerMoteurExploitation, schemasExploitationDe } from '../installation/programme-exploitation.mjs';
import { structure, structureGaps } from '../installation/rename-engine.mjs';
import { installChub } from './chubs.mjs';
import { avecBase, avecClient, horodatage, nomDeBase } from './sauvegarde.mjs';
import { verifier } from './verifier.mjs';

const q = (name) => `"${String(name).replaceAll('"', '""')}"`;
const literal = (text) => `'${String(text).replaceAll("'", "''")}'`;

const { program: PROGRAM, ...APPLICATIONS } = schemasExploitationDe('public');
/** Les schémas de la jambe 2. 2IAM n'en est pas : il sert les deux jambes et garde son journal en place. */
export const LEG2_SCHEMAS = Object.freeze([PROGRAM, ...Object.values(APPLICATIONS), schemaFinancementDe(PROGRAM), schemaGenealogieDe()]);
const KEPT = new RegExp(`^(?:${LEG2_SCHEMAS.join('|')})_avant_\\d{8}_\\d{6}$`);
const outsideLeg2 = (schema) => !LEG2_SCHEMAS.includes(schema) && !KEPT.test(schema);

/** Catalogues écrits par l'installateur seul : leur contenu aussi doit être celui d'une base neuve. */
const CATALOGS = ['M_tables', 'M_columns', 'M_relations', 'M_details', 'M_procedures', 'M_readings', 'M_sql_objects'];

/** Schémas qui portent un moteur du site, hors jambe 2. */
async function engineSchemas(client) {
  const { rows } = await client.query(`SELECT n.nspname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relname = 'M_store' AND c.relkind = 'r' ORDER BY 1`);
  return rows.map((r) => r.name).filter(outsideLeg2);
}

/** Lignes des catalogues, sans la version ni la date d'installation : elles seules changent d'une installation à l'autre. */
async function catalogs(client, schemas) {
  const lines = new Set();
  for (const schema of schemas) {
    for (const table of CATALOGS) {
      const { rows } = await client.query(`SELECT (to_jsonb(t) - 'version' - 'installeLe')::text AS line FROM ${q(schema)}.${q(table)} t`);
      for (const { line } of rows) lines.add(`catalogue ${schema}.${table} ${line}`);
    }
  }
  return lines;
}

const INVENTORY_GAP = /^absent : catalogue (.+)\.M_sql_objects (\{.+\})$/;
const ROUTINE_GAP = /^différent : fonction ([^(]+)\(/;

/**
 * Sépare les écarts qui n'empêchent pas la mise à jour : ils sont dits, et rien n'y est écrit.
 * - une ligne absente de l'inventaire `M_sql_objects` quand l'objet, lui, existe : l'inventaire n'est qu'une liste, et la structure
 *   de l'objet est comparée à part ;
 * - une fonction ou procédure au texte différent, seulement si elle est nommée dans `leave` (« schéma.nom »).
 */
async function splitGaps(client, gaps, leave) {
  const [blocking, left] = [[], []];
  for (const gap of gaps) {
    const [, schema, line] = INVENTORY_GAP.exec(gap) ?? [];
    let harmless = leave.includes(ROUTINE_GAP.exec(gap)?.[1]);
    if (line) {
      ({ rows: [{ found: harmless }] } = await client.query(`SELECT EXISTS (SELECT 1 FROM pg_class c WHERE c.relnamespace = n.oid AND c.relname = $2)
        OR EXISTS (SELECT 1 FROM pg_proc p WHERE p.pronamespace = n.oid AND p.proname = $2) AS found FROM pg_namespace n WHERE n.nspname = $1`, [schema, JSON.parse(line).nom]));
    }
    (harmless ? left : blocking).push(gap);
  }
  return { gaps: blocking, left };
}

/** Écarts du reste de la base avec le modèle. Le numéro de version, lui, est posé à la fin. */
async function gapsOutsideLeg2(client, model, engines, leave) {
  const report = await structureGaps(client, model.structure, engines, outsideLeg2);
  const gaps = report.gaps.filter((gap) => !/^différent : fonction .+\.M_FUNC_version_code\(\)$/.test(gap));
  const lines = await catalogs(client, engines);
  for (const line of model.catalogs) if (!lines.has(line)) gaps.push(`absent : ${line}`);
  for (const line of lines) if (!model.catalogs.has(line)) gaps.push(`en trop : ${line}`);
  return { ...await splitGaps(client, gaps, leave), customFormulas: report.customFormulas, leftovers: report.leftovers };
}

/** Écrit un numéro de version d'installation dans chaque moteur du reste de la base. */
async function stampVersions(client, versions) {
  await client.query('BEGIN');
  for (const [schema, version] of versions) {
    await client.query(`UPDATE ${q(schema)}."M_store" SET value = $2 WHERE key = $1`, [CLE_VERSION, JSON.stringify(version)]);
    await client.query(`CREATE OR REPLACE FUNCTION ${q(schema)}."M_FUNC_version_code"() RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT ${literal(version)}::text $$`);
  }
  await client.query('COMMIT');
}

async function readVersions(client, schemas) {
  const versions = [];
  for (const schema of schemas) {
    const { rows: [row] } = await client.query(`SELECT value FROM ${q(schema)}."M_store" WHERE key = $1`, [CLE_VERSION]);
    versions.push([schema, row ? JSON.parse(row.value) : null]);
  }
  return versions;
}

/** Retire les schémas gardés par la mise à jour précédente, un par un : une transaction à part pour chacun. */
async function dropKept(client) {
  const { rows } = await client.query('SELECT nspname AS name FROM pg_namespace ORDER BY 1');
  const kept = rows.map((r) => r.name).filter((name) => KEPT.test(name));
  for (const name of kept) await client.query(`DROP SCHEMA ${q(name)} CASCADE`);
  return kept;
}

/** Remet en place les schémas mis de côté : la base retrouve l'état d'avant. */
async function putBack(client, renamed, versions) {
  await client.query('ROLLBACK');
  for (const [name] of renamed) await client.query(`DROP SCHEMA IF EXISTS ${q(name)} CASCADE`);
  await client.query('BEGIN');
  for (const [name, kept] of renamed) await client.query(`ALTER SCHEMA ${q(kept)} RENAME TO ${q(name)}`);
  await client.query('COMMIT');
  await stampVersions(client, versions);
}

/**
 * Met la jambe 2 à jour sur place. Le site doit être arrêté.
 * 1. base modèle `<base>_modele` : installée neuve, avec les données de la jambe 2 rechargées (comparées ligne à ligne) ;
 * 2. le reste de la base est comparé au modèle : au premier écart qui compte, arrêt, rien n'a été touché ;
 * 3. les schémas de la jambe 2 sont mis de côté, réinstallés et rechargés depuis le modèle, puis la version est posée partout.
 * Un échec en 3 remet les schémas de côté à leur place.
 * @param {string} url
 * @param {{ stores?: object[], dryRun?: boolean, leave?: string[], beforeVerify?: () => Promise<void> }} [options] `stores` : CHUB de la topologie ;
 *   `dryRun` : étapes 1 et 2 seulement ; `leave` : fonctions d'ailleurs laissées telles quelles (« schéma.nom ») ; `beforeVerify` : pour les essais, appelé juste avant le contrôle final.
 */
export async function updateLeg2(url, { stores = [], dryRun = false, leave = [], beforeVerify = async () => {} } = {}) {
  const name = nomDeBase(url);
  const modelName = `${name}_modele`;
  const modelUrl = avecBase(url, modelName);
  const maintenance = avecBase(url, 'postgres');
  const engines = await avecClient(url, engineSchemas);
  const present = await avecClient(url, async (c) => (await c.query('SELECT to_regclass($1) IS NOT NULL AS ok', [`${q(PROGRAM)}."M_store"`])).rows[0].ok);
  if (!present || !engines.includes('public')) throw new Error('Mise à jour de la jambe 2 refusée : cette base ne porte pas les deux jambes du site.');
  await avecClient(maintenance, async (c) => {
    if ((await c.query('SELECT 1 FROM pg_database WHERE datname = $1', [modelName])).rowCount) throw new Error(`La base « ${modelName} » existe déjà : la supprimer ou la renommer d'abord.`);
    await c.query(`CREATE DATABASE ${q(modelName)} TEMPLATE template0`);
  });
  try {
    // Le modèle ne reçoit que les données de la jambe 2 : le reste n'y est qu'une structure vide.
    const installed = await installer(modelUrl, { ancienneUrl: url });
    for (const store of stores) {
      if (!engines.includes(store.chub.schema)) continue;
      const modelStore = new URL(store.url);
      modelStore.pathname = new URL(modelUrl).pathname;
      await installChub({ ...store, database: modelUrl, url: modelStore.href });
    }
    const model = await avecClient(modelUrl, async (c) => ({ structure: await structure(c), catalogs: await catalogs(c, await engineSchemas(c)) }));
    const { gaps, left, customFormulas, leftovers } = await avecClient(url, (c) => gapsOutsideLeg2(c, model, engines, leave));
    const rows = (installed.exploitation.recharge?.tables ?? []).reduce((n, t) => n + (t.lignes ?? 0), 0);
    const report = { base: name, updated: false, schemas: LEG2_SCHEMAS, rows, gaps: gaps.slice(0, 40), gapCount: gaps.length, left, customFormulas, leftovers };
    if (dryRun) return report;
    if (gaps.length) {
      throw new Error(`Mise à jour annulée, la base n'a pas été modifiée. Autre chose que la jambe 2 a changé (${gaps.length} écart(s)) : ${gaps.slice(0, 12).join(' ; ')}. Passer par « npm run base:mettre-a-jour » sans --jambe2.`);
    }
    return { ...report, ...await replaceLeg2(url, modelUrl, model, engines, leave, beforeVerify) };
  } finally {
    await avecClient(maintenance, (c) => c.query(`DROP DATABASE IF EXISTS ${q(modelName)}`));
  }
}

async function replaceLeg2(url, modelUrl, model, engines, leave, beforeVerify) {
  const version = versionInstallation();
  const suffix = `_avant_${horodatage()}`;
  return avecClient(url, async (client) => {
    const versions = await readVersions(client, engines);
    const droppedKept = await dropKept(client);
    const existing = new Set((await client.query('SELECT nspname AS name FROM pg_namespace')).rows.map((r) => r.name));
    const renamed = LEG2_SCHEMAS.filter((name) => existing.has(name)).map((name) => [name, `${name}${suffix}`]);
    const created = LEG2_SCHEMAS.filter((name) => !existing.has(name));
    await client.query('BEGIN');
    for (const [name, kept] of renamed) await client.query(`ALTER SCHEMA ${q(name)} RENAME TO ${q(kept)}`);
    await client.query('COMMIT');
    try {
      await installerMoteurExploitation(url, { ancienneUrl: modelUrl, version });
      await stampVersions(client, engines.map((schema) => [schema, version]));
      await beforeVerify();
      const { gaps } = await gapsOutsideLeg2(client, model, engines, leave);
      const check = await verifier(url);
      if (gaps.length || !check.aJour || check.tablesManquantes.length) throw new Error(`contrôle final : ${gaps.slice(0, 12).join(' ; ') || JSON.stringify(check)}`);
      return { updated: true, version, keptSchemas: renamed.map(([, kept]) => kept), droppedKept, check };
    } catch (err) {
      for (const name of created) await client.query(`DROP SCHEMA IF EXISTS ${q(name)} CASCADE`);
      await putBack(client, renamed, versions);
      throw new Error(`Mise à jour de la jambe 2 annulée, la base a retrouvé son état d'avant : ${err.message}`, { cause: err });
    }
  });
}
