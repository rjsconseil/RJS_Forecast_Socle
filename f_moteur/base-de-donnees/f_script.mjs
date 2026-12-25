// MOTEUR DE FINANCEMENT — Script d'installation : tout ce que le moteur pose dans une base, tiré de son assemblage.
//
// Le script est une suite d'étapes ; l'installateur les exécute dans une seule transaction. Rejoué, il refait les tables calculées, les
// vues et les fonctions, et garde les tables de données. Sa signature entre dans la version : le serveur, qui part du même assemblage,
// sait ainsi si la base correspond à son code.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { F_ENGINE_VERSION } from '../shared/f_manifest.mjs';
import { f_initialValue } from '../shared/f_fields.mjs';
import { f_localized } from '../shared/f_messages.mjs';
import { f_expandCodesSql, f_sqlText } from '../shared/f_states.mjs';
import { f_busesSql, f_checkStage } from './f_extensions_sql.mjs';
import { f_parsePiston } from './f_macros.mjs';
import { F_DEFAULT_SCHEMA, f_createNames, f_quote } from './f_names.mjs';
import { f_tablesOf, f_tablesSql } from './f_schema.mjs';

const f_read = (path) => readFileSync(new URL(`./${path}.sql`, import.meta.url), 'utf8');

/** Registre de ce que l'installation a créé : une réinstallation ou un retrait ne touche à rien d'autre. */
const F_REGISTER_SQL = `CREATE TABLE IF NOT EXISTS "F_objects" (
  kind text NOT NULL,
  name text NOT NULL,
  signature text NOT NULL,
  keeps_data boolean NOT NULL,
  PRIMARY KEY (kind, signature)
);`;

/**
 * Enlève ce que l'installation a créé, `data` : ses données aussi. Chaque sorte part en une instruction, sans CASCADE : si un objet de
 * l'hôte s'appuie sur le moteur, PostgreSQL refuse et le nomme.
 */
export function f_dropSql({ data = false } = {}) {
  return `DO $drop$
DECLARE
  -- La liste est lue en entier d'abord : le registre part peut-être avec le reste.
  v_statements constant text[] := ARRAY(SELECT 'DROP TRIGGER IF EXISTS ' || o.signature FROM "F_objects" o WHERE o.kind = 'trigger')
    || ARRAY(SELECT format('DROP %s IF EXISTS %s', k.word, string_agg(o.signature, ', '))
             FROM (VALUES (1, 'VIEW', ARRAY['view']), (2, 'ROUTINE', ARRAY['function', 'procedure']), (3, 'TABLE', ARRAY['table'])) AS k(rank, word, kinds)
             JOIN "F_objects" o ON o.kind = ANY (k.kinds)${data ? '' : ' AND NOT o.keeps_data'}
             GROUP BY k.rank, k.word
             ORDER BY k.rank);
  v_statement text;
BEGIN
  DELETE FROM "F_objects" o WHERE NOT o.keeps_data;
  FOREACH v_statement IN ARRAY v_statements LOOP EXECUTE v_statement; END LOOP;
END $drop$;`;
}

/** Lignes d'un catalogue. Le nom de la table est complété ; les valeurs, elles, ne sont jamais retouchées. */
function f_rowsSql(names, table, columns, rows) {
  if (!rows.length) return '';
  const list = columns.map(([name]) => f_quote(name)).join(', ');
  return `INSERT INTO ${names.of(table)} (${list})\nSELECT ${list} FROM jsonb_to_recordset(${f_sqlText(JSON.stringify(rows))}::jsonb) AS x(${columns.map(([name, type]) => `${f_quote(name)} ${type}`).join(', ')});`;
}

function f_catalogSql(names, { catalog, vocabulary, locale }, mounted) {
  const described = ({ label, purpose }) => ({ label: f_localized(label, locale), purpose: f_localized(purpose, locale) });
  const settings = Object.entries(catalog.settings).map(([key, setting]) => ({ key, type: setting.field.list ? `list:${setting.field.list}` : setting.field.type, default_value: f_initialValue(setting.field, vocabulary), ...described(setting) }));
  const formulas = Object.entries(catalog.formulas).map(([key, formula]) => ({ key, expression: formula.expression, sql: formula.sql, inputs: formula.inputs, decimals: formula.decimals, unit: formula.unit, ...described(formula) }));
  return [
    f_rowsSql(names, 'F_states', [['list', 'text'], ['key', 'text'], ['code', 'text'], ['label', 'text'], ['groups', 'text[]'], ['position', 'integer'], ['initial', 'boolean'], ['terminal', 'boolean']], vocabulary.stateRows()),
    f_rowsSql(names, 'F_transitions', [['list', 'text'], ['from_code', 'text'], ['to_code', 'text']], vocabulary.transitionRows()),
    ...(mounted('calculations') ? [
      f_rowsSql(names, 'F_settings', [['key', 'text'], ['type', 'text'], ['default_value', 'jsonb'], ['label', 'text'], ['purpose', 'text']], settings),
      f_rowsSql(names, 'F_formulas', [['key', 'text'], ['expression', 'text'], ['sql', 'text'], ['inputs', 'text[]'], ['decimals', 'integer'], ['unit', 'text'], ['label', 'text'], ['purpose', 'text']], formulas),
    ] : []),
  ].filter(Boolean).join('\n\n');
}

/** Un filtre par groupe d'états : vrai quand le code en fait partie, faux pour un code absent. */
const f_filtersSql = ({ catalog, vocabulary }) => Object.entries(catalog.filters).map(([name, { list, group }]) => {
  const codes = vocabulary.codesIn(list, group);
  if (!codes.length) throw new Error(`Filtre ${name} : aucune valeur de « ${list} » dans le groupe « ${group} ».`);
  return `CREATE FUNCTION ${f_quote(name)}(p_code text) RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(p_code IN (${codes.map(f_sqlText).join(', ')}), false) $$;`;
}).join('\n');

/** Les pistons, étage par étage : chacun est relu, contrôlé, puis confié à la base qui y écrit les formules en vigueur. */
function f_pistonsSql(names, { catalog, vocabulary }) {
  const known = new Set([...Object.keys(catalog.buses), ...catalog.pistons.map((p) => p.name)]);
  return catalog.pistons.map(({ name, sql }) => {
    const text = f_expandCodesSql(sql ?? f_read(`pistons/${name}`), vocabulary);
    f_checkStage(name, text, known);
    const piston = f_parsePiston(text, catalog.formulas);
    if (piston.name !== name) throw new Error(`${name} : le fichier crée « ${piston.name} ».`);
    const complete = (parts) => Object.fromEntries(Object.entries(parts).map(([key, expression]) => [key, names.sql(expression)]));
    const calls = piston.calls.map((call) => ({ ...call, inputs: complete(call.inputs), ...(call.condition ? { condition: names.sql(call.condition) } : {}) }));
    return `CALL ${names.of('F_PROC_declare_treatment')}(${[name, piston.args, piston.returns, names.sql(piston.template), JSON.stringify(calls)].map(f_sqlText).join(', ')});`;
  }).join('\n');
}

const f_readingsSql = (names, readings) => Object.entries(readings).sort(([, a], [, b]) => a.position - b.position)
  .map(([name, { piston, position }]) => `CALL ${names.of('F_PROC_declare_reading')}(${f_sqlText(name)}, ${f_sqlText(piston)}, ${position});`).join('\n');

const F_CREATED = /CREATE (?:OR REPLACE )?(TABLE|VIEW|FUNCTION|PROCEDURE)( IF NOT EXISTS)? "(F_\w+)"/g;
const F_SENSORS = ['F_TRIG_recompile', 'F_TRIG_versions_insert', 'F_TRIG_versions_update', 'F_TRIG_versions_delete', 'F_TRIG_versions_truncate'];

/** Inscrit au registre ce que le script vient de créer, et refuse tout autre objet « F_… » dans le schéma du moteur. */
function f_registerSql(names, steps, { catalog }) {
  const created = steps.flatMap(({ source }) => [...(source ?? '').matchAll(F_CREATED)].map(([, , kept, name]) => ({ name, kept: Boolean(kept) })));
  const generated = [...catalog.pistons.map((p) => p.name), ...Object.keys(catalog.readings).flatMap((reading) => [`F_PROC_${reading}`, `F_res_${reading}`]), ...F_SENSORS];
  const list = (all) => `ARRAY[${[...new Set(all)].map(f_sqlText).join(', ')}]`;
  return names.sql(`INSERT INTO "F_objects" (kind, name, signature, keeps_data)
SELECT p.kind, p.name, p.signature, p.name = ANY (${list(created.filter((o) => o.kept).map((o) => o.name))})
FROM "F_FUNC_present_objects"() p
WHERE p.name = ANY (${list([...created.map((o) => o.name), ...generated])})
ON CONFLICT (kind, signature) DO UPDATE SET keeps_data = EXCLUDED.keeps_data;
DO $check$
DECLARE
  v_found text := (SELECT string_agg(i.problem || ' ' || i.signature, ', ') FROM "F_VIEW_integrity" i WHERE i.signature LIKE '%' || quote_ident(@schema) || '.%');
BEGIN
  IF v_found IS NOT NULL THEN RAISE EXCEPTION 'Le schéma % porte des objets « F_ » qui ne viennent pas du moteur, ou il lui en manque : %', @schema, v_found; END IF;
END $check$;`);
}

/**
 * Le script d'un moteur assemblé.
 * @param {{ assembly: ReturnType<import('../shared/f_assembly.mjs').f_assemble>, schema?: string, sensors?: boolean }} options
 *   `sensors` : le moteur pose ses compteurs sur les tables de l'hôte qu'il lit. Faux, l'hôte branche les siens sur F_EXT_0_versions
 *   et appelle F_PROC_compile_treatments quand une formule change.
 * @returns {{ schema: string, version: string, steps: { name: string, sql: string }[] }}
 */
export function f_createScript({ assembly, schema = F_DEFAULT_SCHEMA, sensors = true }) {
  const { catalog, vocabulary, branches } = assembly;
  if (!sensors && branches.length && !branches.some((b) => b.bus === 'F_EXT_0_versions')) {
    throw new Error('Sans capteurs du moteur, l’hôte doit brancher ses compteurs de versions sur F_EXT_0_versions.');
  }
  const names = f_createNames(schema);
  const mounted = (id) => catalog.organs.some((organ) => organ.id === id);
  // `source` : le texte où se lisent les noms de ce que l'étape crée.
  const own = (name, source) => ({ name, source, sql: names.sql(source) });
  const scripts = (when) => catalog.organs.filter((organ) => organ.scripts?.[when]).map((organ) => own(`${organ.code} ${organ.scripts[when]}`, f_expandCodesSql(f_read(organ.scripts[when]), vocabulary)));
  const steps = [
    { name: 'schéma', sql: `CREATE SCHEMA IF NOT EXISTS ${f_quote(schema)};` },
    own('registre', F_REGISTER_SQL),
    { name: 'version précédente', sql: names.sql(f_dropSql()) },
    ...scripts('tables'),
    own('tables', f_tablesSql(f_tablesOf(assembly))),
    { name: 'catalogues', sql: f_catalogSql(names, assembly, mounted) },
    own('prises', f_busesSql(assembly)),
    ...scripts('functions'),
    own('filtres', f_filtersSql(assembly)),
    ...(mounted('calculations') ? [
      { name: 'pistons', sql: f_pistonsSql(names, assembly) },
      { name: 'lectures', sql: f_readingsSql(names, catalog.readings) },
      own('capteurs', `CALL "F_PROC_watch_tables"(${sensors});`),
    ] : []),
  ].filter((step) => step.sql.trim());
  steps.push({ name: 'inscription', sql: f_registerSql(names, steps, assembly) });
  const signature = createHash('sha256').update(JSON.stringify(steps.map((step) => step.sql))).digest('hex').slice(0, 12);
  const version = `${F_ENGINE_VERSION}+${signature}`;
  return { schema, version, steps: steps.map((step) => ({ name: step.name, sql: step.sql.replaceAll('@version', version) })) };
}
