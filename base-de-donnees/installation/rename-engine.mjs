// CODE D'INSTALLATION DE LA BASE — mise à niveau SUR PLACE d'une base aux anciens noms français du moteur du site.
//
// `base:mettre-a-jour` recopie toutes les lignes dans une base neuve : juste, mais trop long pour une base de plusieurs Go.
// Entre les deux versions, seuls les noms changent : ici les objets sont renommés, sans lire ni recopier une seule
// donnée du site. Tout tient dans une transaction, comparée avant validation à une base modèle installée par les scripts
// à jour : au premier écart, rien n'est gardé.
import { ENGINE_NAMES } from './engine-names.mjs';
import { remettreFinancementANiveau } from './financement.mjs';
import { CLE_VERSION, versionInstallation } from '../../m_moteur/base-de-donnees/m_version.mjs';

const q = (name) => `"${String(name).replaceAll('"', '""')}"`;
const WORD = /(?<![A-Za-z0-9_])[Mm]_\w+/g;
const TABLES = [...ENGINE_NAMES].filter(([old]) => /^M_[a-z]/.test(old)).sort((a, b) => b[0].length - a[0].length);
/** Traduit les noms du moteur dans un texte (corps de fonction, catalogue). */
export const translate = (text) => text.replace(WORD, (word) => ENGINE_NAMES.get(word) ?? word);
/** Nom d'un index, d'une contrainte ou d'un compteur : traduit, ou dérivé du nom de sa table par PostgreSQL. */
const derived = (name) => {
  if (ENGINE_NAMES.has(name)) return ENGINE_NAMES.get(name);
  const table = TABLES.find(([old]) => name.startsWith(`${old}_`));
  return table ? table[1] + name.slice(table[0].length) : name;
};

/** Catalogues du moteur : petites tables écrites par l'installateur, qui citent des noms d'objets. Aucune donnée du site. */
const CATALOGS = ['M_procedures', 'M_treatments', 'M_readings', 'M_sql_objects', 'M_diagnostics', 'M_details', 'M_relations',
  'M_columns', 'M_entities', 'M_tables', 'M_states', 'M_transitions', 'M_lists', 'M_versions'];

/**
 * Restes connus d'anciennes versions : retirés des scripts, encore présents dans une base installée avant.
 * S'ils n'ont aucun déclencheur dépendant dans `pg_trigger`, ils sont supprimés proprement (`droppedLeftovers`).
 * `LEFTOVERS` reste un garde-fou défensif dans `compare` si un reliquat est encore référencé ou hors schémas renommés.
 */
const LEFTOVERS = new Set(['fonction public.FUNC_FN_trig_recompile_moteur()']);

/** Supprime les reliquats connus d'anciennes versions sans aucun déclencheur dépendant dans `pg_trigger`. */
async function dropLeftoverFunctions(client, schemas) {
  const { rows } = await client.query(`
    SELECT n.nspname AS schema, p.proname AS name, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = ANY($1::text[])
      AND p.prokind = 'f'
      AND p.proname = 'FUNC_FN_trig_recompile_moteur'
      AND p.pronargs = 0
      AND NOT EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgfoid = p.oid)
    ORDER BY n.nspname, p.proname`, [schemas]);
  const dropped = [];
  for (const r of rows) {
    await client.query(`DROP FUNCTION ${q(r.schema)}.${q(r.name)}()`);
    dropped.push(`fonction ${r.schema}.${r.name}(${r.args})`);
  }
  return dropped;
}

/** Schémas qui portent encore le moteur sous ses anciens noms. */
export async function schemasToRename(client) {
  return (await client.query(`SELECT n.nspname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relname = 'M_objet_meta' AND c.relkind = 'r' ORDER BY 1`)).rows.map((r) => r.name);
}

/** Schémas de la base, hors système. */
const USER_SCHEMAS = `n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'`;

/** Structure d'une base : chaque objet avec son texte, noms toujours écrits avec leur schéma. */
export async function structure(client) {
  const [{ search_path: before }] = (await client.query('SHOW search_path')).rows;
  await client.query("SELECT set_config('search_path', '', false)");
  const { rows } = await client.query(`
    SELECT 'fonction' AS kind, n.nspname AS schema, p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' AS name, pg_get_functiondef(p.oid) AS text
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE p.prokind IN ('f', 'p') AND ${USER_SCHEMAS}
    UNION ALL
    SELECT 'vue', n.nspname, c.relname, pg_get_viewdef(c.oid) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'v' AND ${USER_SCHEMAS}
    UNION ALL
    SELECT 'index', n.nspname, c.relname, pg_get_indexdef(c.oid) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'i' AND ${USER_SCHEMAS}
    UNION ALL
    SELECT 'compteur', n.nspname, c.relname, '' FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'S' AND ${USER_SCHEMAS}
    UNION ALL
    SELECT 'déclencheur', n.nspname, c.relname || '.' || t.tgname, pg_get_triggerdef(t.oid) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace WHERE NOT t.tgisinternal AND ${USER_SCHEMAS}
    UNION ALL
    SELECT 'contrainte', n.nspname, c.relname || '.' || k.conname, pg_get_constraintdef(k.oid) FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace WHERE ${USER_SCHEMAS}
    UNION ALL
    SELECT 'colonne', n.nspname, c.relname || '.' || a.attname, format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped AND ${USER_SCHEMAS}`);
  await client.query("SELECT set_config('search_path', $1, false)", [before]);
  return new Map(rows.map((r) => [`${r.kind} ${r.schema}.${r.name}`, r]));
}

/** Traduit les colonnes de texte d'un catalogue, ligne par ligne, seulement là où un ancien nom est cité. */
async function translateCatalog(client, schema, table) {
  const ref = `${q(schema)}.${q(table)}`;
  const { rows: columns } = await client.query(`SELECT a.attname AS name, format_type(a.atttypid, NULL) AS type FROM pg_attribute a
    WHERE a.attrelid = $1::regclass AND a.attnum > 0 AND NOT a.attisdropped AND format_type(a.atttypid, NULL) IN ('text', 'text[]', 'jsonb')`, [ref]);
  let changed = 0;
  for (const { name, type } of columns) {
    const { rows } = await client.query(`SELECT DISTINCT ${q(name)}::text AS old FROM ${ref} WHERE ${q(name)}::text ~ '\\m[Mm]_'`);
    const pairs = rows.map((r) => ({ old: r.old, new: translate(r.old) })).filter((p) => p.old !== p.new);
    if (!pairs.length) continue;
    changed += (await client.query(`UPDATE ${ref} t SET ${q(name)} = p.new::${type} FROM jsonb_to_recordset($1::jsonb) AS p(old text, new text)
      WHERE t.${q(name)}::text = p.old`, [JSON.stringify(pairs)])).rowCount;
  }
  return changed;
}

/** Renomme les objets d'un schéma. Les vues, clés étrangères et déclencheurs suivent leurs tables d'eux-mêmes. */
async function renameObjects(client, schema) {
  const count = { tables: 0, others: 0 };
  const run = async (sql) => { await client.query(sql); count.others += 1; };
  const { rows: constraints } = await client.query(`SELECT c.relname AS table, k.conname AS name FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = $1`, [schema]);
  for (const k of constraints) if (derived(k.name) !== k.name) await run(`ALTER TABLE ${q(schema)}.${q(k.table)} RENAME CONSTRAINT ${q(k.name)} TO ${q(derived(k.name))}`);
  const { rows: triggers } = await client.query(`SELECT c.relname AS table, t.tgname AS name FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = $1 AND NOT t.tgisinternal`, [schema]);
  for (const t of triggers) if (ENGINE_NAMES.has(t.name)) await run(`ALTER TRIGGER ${q(t.name)} ON ${q(schema)}.${q(t.table)} RENAME TO ${q(ENGINE_NAMES.get(t.name))}`);
  const { rows: relations } = await client.query(`SELECT c.relname AS name, c.relkind AS kind FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = $1 AND c.relkind IN ('r', 'v', 'i', 'S')`, [schema]);
  const KIND = { r: 'TABLE', v: 'VIEW', i: 'INDEX', S: 'SEQUENCE' };
  for (const r of relations) {
    const name = r.kind === 'i' || r.kind === 'S' ? derived(r.name) : (ENGINE_NAMES.get(r.name) ?? r.name);
    if (name === r.name) continue;
    await run(`ALTER ${KIND[r.kind]} ${q(schema)}.${q(r.name)} RENAME TO ${q(name)}`);
    if (r.kind === 'r') count.tables += 1;
  }
  const { rows: functions } = await client.query(`SELECT p.proname AS name, p.oid::regprocedure::text AS signature, p.prokind AS kind FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = $1 AND p.prokind IN ('f', 'p')`, [schema]);
  for (const f of functions) {
    if (ENGINE_NAMES.has(f.name)) await run(`ALTER ${f.kind === 'p' ? 'PROCEDURE' : 'FUNCTION'} ${f.signature} RENAME TO ${q(ENGINE_NAMES.get(f.name))}`);
  }
  return count;
}

/**
 * Renomme le moteur sur place. `reference` : structure d'une base modèle installée par les scripts à jour, avec les mêmes schémas.
 * Lève une erreur, sans rien garder, si la base renommée diffère du modèle.
 */
export async function renameEngine(client, reference) {
  const schemas = await schemasToRename(client);
  if (!schemas.length) return { renamed: false, schemas };
  const report = { renamed: true, schemas, tables: 0, others: 0, bodies: 0, catalogRows: 0 };
  const [{ search_path: before }] = (await client.query('SHOW search_path')).rows;
  await client.query('BEGIN');
  try {
    await client.query("SET LOCAL lock_timeout = '10s'");
    // Un corps traduit n'est pas relu à la création : ses voisins peuvent ne pas être encore réécrits.
    await client.query('SET LOCAL check_function_bodies = off');
    // Chemin vide : les signatures et les textes sortent avec leur schéma, sans ambiguïté entre deux moteurs.
    await client.query("SET LOCAL search_path = ''");
    for (const schema of schemas) {
      const count = await renameObjects(client, schema);
      report.tables += count.tables;
      report.others += count.others;
    }
    // Le texte des fonctions : traduit ; celles du moteur du site et de 2IAM prennent le texte du modèle, le reste garde ses formules réglées.
    for (const [key, object] of await structure(client)) {
      if (object.kind !== 'fonction') continue;
      const engine = /^(?:M_|2M_)/.test(object.name) && reference.get(key)?.text;
      const text = engine || translate(object.text);
      if (text === object.text) continue;
      await client.query(text);
      report.bodies += 1;
    }
    for (const schema of schemas) {
      for (const table of CATALOGS) report.catalogRows += await translateCatalog(client, schema, table);
      await client.query(`UPDATE ${q(schema)}."M_store" SET value = $2 WHERE key = $1`, [CLE_VERSION, JSON.stringify(versionInstallation())]);
    }
    // Un moteur de Financement d'une autre version, que son serveur refuserait de servir, est remis à niveau dans la même transaction.
    report.financing = [];
    for (const schema of schemas) report.financing.push(...await remettreFinancementANiveau(client, schema));
    report.droppedLeftovers = await dropLeftoverFunctions(client, schemas);
    Object.assign(report, await compare(client, reference, schemas));
    await client.query("SELECT set_config('search_path', $1, false)", [before]);
    await client.query('COMMIT');
    return report;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

/**
 * Compare la structure d'une base à celle d'une base modèle, sur les schémas que `keep` retient. `engines` : schémas qui portent un
 * moteur du site. Seules les fonctions compilées depuis une formule réglée peuvent différer : elles sont dites, pas refusées.
 */
export async function structureGaps(client, reference, engines, keep = () => true) {
  const treatments = new Set();
  for (const schema of engines) {
    const { rows } = await client.query(`SELECT nom AS name FROM ${q(schema)}."M_treatments" WHERE cardinality(formules) > 0`);
    for (const { name } of rows) treatments.add(`fonction ${schema}.${name}`);
  }
  const current = await structure(client);
  const gaps = [];
  const customFormulas = [];
  const leftovers = [];
  for (const [key, object] of reference) {
    if (!keep(object.schema)) continue;
    const found = current.get(key);
    if (found?.text === object.text) continue;
    if (found && treatments.has(key.slice(0, key.indexOf('(')))) customFormulas.push(key);
    else gaps.push(`${found ? 'différent' : 'absent'} : ${key}`);
  }
  for (const [key, object] of current) {
    if (!keep(object.schema) || reference.has(key)) continue;
    if (LEFTOVERS.has(key)) leftovers.push(key);
    else gaps.push(`en trop : ${key}`);
  }
  return { gaps, customFormulas, leftovers };
}

async function compare(client, reference, schemas) {
  const { gaps, customFormulas, leftovers } = await structureGaps(client, reference, schemas);
  if (gaps.length) throw new Error(`Renommage annulé, la base n'a pas été modifiée. ${gaps.length} écart(s) avec une base neuve : ${gaps.slice(0, 12).join(' ; ')}`);
  return { customFormulas, leftovers };
}
