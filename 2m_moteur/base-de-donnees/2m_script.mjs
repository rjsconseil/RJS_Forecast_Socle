// MOTEUR 2IAM (2M_) — Script d'installation SQL généré depuis un assemblage (Partie I · Général).
// Parité complète F1–F5 / M1–M5 : tables déclaratives (`kinds` + `intake`), catalogues (états, transitions, réglages,
// formules), filtres SQL par groupes, prises étage 0, pistons DAG (vues + fonctions compilées @formula), lectures
// nommées 2-RTT et capteurs automatiques `2M_PROC_surveiller_tables`.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { _2m_initialValue } from '../shared/2m_fields.mjs';
import { _2M_ENGINE_VERSION } from '../shared/2m_manifest.mjs';
import { _2m_localized } from '../shared/2m_messages.mjs';
import { _2m_expandCodesSql, _2m_sqlText } from '../shared/2m_states.mjs';
import {
  _2m_busesSql,
  _2m_checkStage,
  _2m_stripSqlComments,
  _2m_validatePistonDefinition,
} from './2m_extensions_sql.mjs';
import { _2m_isCompiledPiston, _2m_parsePiston } from './2m_macros.mjs';
import { _2M_DEFAULT_SCHEMA, _2m_createNames, _2m_quote } from './2m_names.mjs';
import { _2m_tablesOf, _2m_tablesSql } from './2m_schema.mjs';

const _2m_readSql = (name) => readFileSync(new URL(`./${name}.sql`, import.meta.url), 'utf8');

const _2M_REGISTER_SQL = `CREATE TABLE IF NOT EXISTS "2M_objets" (
  kind text NOT NULL,
  name text NOT NULL,
  signature text NOT NULL,
  keeps_data boolean NOT NULL,
  PRIMARY KEY (kind, signature)
);`;

/**
 * Supprime les objets inscrits dans `"2M_objets"`, sans CASCADE : toute dépendance externe non déclarée est refusée par PG.
 * Les vues et vues matérialisées sont ordonnées topologiquement via `pg_depend` (dépendantes d'abord) afin de supporter
 * n'importe quelle imbrication `VIEW ↔ MATERIALIZED VIEW` sans recourir à CASCADE.
 */
export function _2m_dropSql({ data = false } = {}) {
  return `DO $drop$
DECLARE
  v_statements constant text[] :=
    ARRAY(SELECT 'DROP TRIGGER IF EXISTS ' || o.signature FROM "2M_objets" o WHERE o.kind = 'trigger')
    || ARRAY(
      WITH RECURSIVE
      v_objs AS (
        SELECT o.kind, o.signature, to_regclass(o.signature) AS oid
        FROM "2M_objets" o
        WHERE o.kind IN ('view', 'materialized view')
          AND to_regclass(o.signature) IS NOT NULL
      ),
      v_edges AS (
        SELECT DISTINCT child.oid AS child_oid, parent.oid AS parent_oid
        FROM v_objs child
        JOIN pg_rewrite r ON r.ev_class = child.oid
        JOIN pg_depend d ON d.classid = 'pg_rewrite'::regclass AND d.objid = r.oid
        JOIN v_objs parent ON d.refclassid = 'pg_class'::regclass AND d.refobjid = parent.oid
        WHERE child.oid <> parent.oid
      ),
      v_depth(oid, depth) AS (
        SELECT o.oid, 0 FROM v_objs o WHERE NOT EXISTS (SELECT 1 FROM v_edges e WHERE e.child_oid = o.oid)
        UNION ALL
        SELECT e.child_oid, v_depth.depth + 1
        FROM v_edges e
        JOIN v_depth ON v_depth.oid = e.parent_oid
        WHERE v_depth.depth < 32
      ),
      v_ranked AS (
        SELECT o.kind, o.signature, coalesce(max(d.depth), 0) AS depth
        FROM v_objs o
        LEFT JOIN v_depth d ON d.oid = o.oid
        GROUP BY o.kind, o.signature
      )
      SELECT format('DROP %s IF EXISTS %s', upper(r.kind), r.signature)
      FROM v_ranked r
      ORDER BY r.depth DESC, r.signature
    )
    || ARRAY(
      SELECT format('DROP %s IF EXISTS %s', k.word, string_agg(o.signature, ', '))
      FROM (VALUES (2, 'ROUTINE', ARRAY['function', 'procedure']), (3, 'TABLE', ARRAY['table'])) AS k(rank, word, kinds)
      JOIN "2M_objets" o ON o.kind = ANY (k.kinds)${data ? '' : ' AND NOT o.keeps_data'}
      GROUP BY k.rank, k.word
      ORDER BY k.rank
    );
  v_statement text;
BEGIN
  DELETE FROM "2M_objets" o WHERE NOT o.keeps_data;
  FOREACH v_statement IN ARRAY v_statements LOOP EXECUTE v_statement; END LOOP;
END $drop$;`;
}

function _2m_rowsSql(names, table, columns, rows) {
  if (!rows.length) return '';
  const list = columns.map(([col]) => _2m_quote(col)).join(', ');
  const types = columns.map(([col, type]) => `${_2m_quote(col)} ${type}`).join(', ');
  return `INSERT INTO ${names.of(table)} (${list})\nSELECT ${list} FROM jsonb_to_recordset(${_2m_sqlText(JSON.stringify(rows))}::jsonb) AS x(${types});`;
}

function _2m_catalogSql(names, { catalog, vocabulary, locale }, mounted) {
  const settingsRows = Object.entries(catalog.settings ?? {}).map(([key, setting]) => ({
    key,
    type: setting.field?.list ? `list:${setting.field.list}` : (setting.field?.type ?? setting.type ?? 'text'),
    default_value: setting.field ? _2m_initialValue(setting.field, vocabulary) : (setting.defaultValue ?? null),
    label: _2m_localized(setting.label, locale),
    purpose: _2m_localized(setting.purpose, locale),
  }));
  const formulasRows = Object.entries(catalog.formulas ?? {}).map(([key, formula]) => ({
    key,
    expression: formula.expression,
    sql: formula.sql,
    inputs: formula.inputs,
    decimals: formula.decimals,
    unit: formula.unit,
    label: _2m_localized(formula.label, locale),
    purpose: _2m_localized(formula.purpose, locale),
  }));
  return [
    _2m_rowsSql(names, '2M_etats', [
      ['list', 'text'], ['key', 'text'], ['code', 'text'], ['label', 'text'],
      ['groups', 'text[]'], ['position', 'integer'], ['initial', 'boolean'], ['terminal', 'boolean'],
    ], vocabulary.stateRows()),
    _2m_rowsSql(names, '2M_transitions', [
      ['list', 'text'], ['from_code', 'text'], ['to_code', 'text'],
    ], vocabulary.transitionRows()),
    ...(mounted('calculations') ? [
      _2m_rowsSql(names, '2M_reglages', [
        ['key', 'text'], ['type', 'text'], ['default_value', 'jsonb'], ['label', 'text'], ['purpose', 'text'],
      ], settingsRows),
      _2m_rowsSql(names, '2M_formules', [
        ['key', 'text'], ['expression', 'text'], ['sql', 'text'], ['inputs', 'text[]'],
        ['decimals', 'integer'], ['unit', 'text'], ['label', 'text'], ['purpose', 'text'],
      ], formulasRows),
    ] : []),
  ].filter(Boolean).join('\n\n');
}

/** Génère les fonctions SQL IMMUTABLE par groupe d'états (`2M_FUNC_*`). */
function _2m_filtersSql({ catalog, vocabulary }) {
  return Object.entries(catalog.filters ?? {}).map(([name, { list, group }]) => {
    const codes = vocabulary.codesIn(list, group);
    if (!codes.length) throw new Error(`Filtre ${name} : aucune valeur de « ${list} » dans le groupe « ${group} ».`);
    return `CREATE FUNCTION ${_2m_quote(name)}(p_code text) RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT coalesce(p_code IN (${codes.map(_2m_sqlText).join(', ')}), false) $$;`;
  }).join('\n');
}

/**
 * Compile tous les pistons DAG (étages 1..9) :
 * - un piston fonctionnel `RETURNS TABLE ... AS $$ ... $$;` est confié à `2M_PROC_declarer_traitement` (support `@formula` + recompilation auto) ;
 * - un piston `VIEW` / `MATERIALIZED VIEW` / autre routine est exécuté directement après validation stricte DAG `j < k`.
 */
function _2m_compileAllPistons(names, { catalog, vocabulary }, mounted) {
  const pistons = catalog.pistons ?? [];
  if (!pistons.length) return { source: '', sql: '' };
  const known = new Set(Object.keys(catalog.buses ?? {}));
  const rawParts = [];
  const execParts = [];

  for (const piston of pistons) {
    const raw = piston.sql ?? _2m_readSql(`pistons/${piston.name}`);
    const expanded = _2m_expandCodesSql(raw, vocabulary);
    const clean = _2m_stripSqlComments(expanded);
    _2m_validatePistonDefinition(piston, clean);
    _2m_checkStage(piston.name, expanded, known);
    known.add(piston.name);

    const trimmed = expanded.trim().endsWith(';') ? expanded.trim() : `${expanded.trim()};`;
    rawParts.push(trimmed);
    if (mounted('calculations') && _2m_isCompiledPiston(trimmed)) {
      const parsed = _2m_parsePiston(trimmed, catalog.formulas ?? {});
      if (parsed.name !== piston.name) throw new Error(`${piston.name} : le fichier crée « ${parsed.name} ».`);
      const complete = (parts) => Object.fromEntries(Object.entries(parts).map(([k, expr]) => [k, names.sql(expr)]));
      const calls = parsed.calls.map((c) => ({ ...c, inputs: complete(c.inputs), condition: c.condition && names.sql(c.condition) }));
      execParts.push(`CALL ${names.of('2M_PROC_declarer_traitement')}(${[piston.name, parsed.args, parsed.returns, names.sql(parsed.template), JSON.stringify(calls)].map(_2m_sqlText).join(', ')});`);
    } else {
      execParts.push(names.sql(trimmed));
    }
  }
  return { source: rawParts.join('\n\n'), sql: execParts.join('\n') };
}

const _2m_readingsSql = (names, readings) => Object.entries(readings ?? {})
  .sort(([, a], [, b]) => (a.position ?? 0) - (b.position ?? 0))
  .map(([name, { piston, position = 0 }]) => `CALL ${names.of('2M_PROC_declarer_lecture')}(${_2m_sqlText(name)}, ${_2m_sqlText(piston)}, ${position});`)
  .join('\n');

const _2M_CREATED = /CREATE (?:OR REPLACE )?(TABLE|(?:MATERIALIZED )?VIEW|FUNCTION|PROCEDURE|TRIGGER)( IF NOT EXISTS)? "(2M_\w+)"/gi;
const _2M_SENSORS = [
  '2M_TRIG_recompiler',
  '2M_TRIG_versions_insert',
  '2M_TRIG_versions_update',
  '2M_TRIG_versions_delete',
  '2M_TRIG_versions_truncate',
];

function _2m_registerSql(names, steps, { catalog }) {
  const created = steps.flatMap(({ source }) => [...(source ?? '').matchAll(_2M_CREATED)].map(([, , kept, name]) => ({ name, kept: Boolean(kept) })));
  const generated = [
    ...(catalog.pistons ?? []).map((p) => p.name),
    ...Object.keys(catalog.readings ?? {}).flatMap((reading) => [`2M_PROC_${reading}`, `2M_res_${reading}`]),
    ..._2M_SENSORS,
  ];
  const allNames = [...new Set([...created.map((o) => o.name), ...generated])];
  const keptNames = [...new Set(created.filter((o) => o.kept).map((o) => o.name))];
  const arrayLit = (arr) => (arr.length ? `ARRAY[${arr.map(_2m_sqlText).join(', ')}]` : 'ARRAY[]::text[]');
  return names.sql(`INSERT INTO "2M_objets" (kind, name, signature, keeps_data)
SELECT p.kind, p.name, p.signature, p.name = ANY (${arrayLit(keptNames)})
FROM "2M_FUNC_objets_presents"() p
WHERE p.in_own_schema AND p.name = ANY (${arrayLit(allNames)})
ON CONFLICT (kind, signature) DO UPDATE SET keeps_data = EXCLUDED.keeps_data;
DO $check$
DECLARE
  v_found text := (SELECT string_agg(i.problem || ' ' || i.signature, ', ') FROM "2M_VIEW_integrite" i WHERE i.scope = 'schema');
BEGIN
  IF v_found IS NOT NULL THEN
    RAISE EXCEPTION 'Intégrité du schéma % violée (objets 2M_ manquants ou intrus) : %', @schema, v_found;
  END IF;
END $check$;`);
}

/**
 * Génère le script complet d'installation du Moteur 2IAM pour un assemblage et un schéma donnés.
 * @param {{ assembly: any, schema?: string, sensors?: boolean }} options
 * @returns {{ schema: string, version: string, steps: { name: string, sql: string }[] }}
 */
export function _2m_createScript({ assembly, schema = _2M_DEFAULT_SCHEMA, sensors = true }) {
  const { catalog, vocabulary, branches } = assembly;
  if (!sensors && branches.length && !branches.some((b) => b.bus === '2M_EXT_0_versions')) {
    throw new Error('Sans capteurs automatiques du moteur, l’hôte doit brancher ses compteurs de versions sur 2M_EXT_0_versions.');
  }
  const names = _2m_createNames(schema);
  const mounted = (id) => catalog.organs.some((organ) => organ.id === id);
  const own = (name, source) => ({ name, source, sql: names.sql(source) });
  const scriptsOf = (when) => catalog.organs
    .filter((organ) => organ.scripts?.[when])
    .map((organ) => own(`${organ.code} ${organ.scripts[when]}`, _2m_expandCodesSql(_2m_readSql(organ.scripts[when]), vocabulary)));

  const compiledPistons = _2m_compileAllPistons(names, assembly, mounted);

  const steps = [
    { name: 'schema', sql: `CREATE SCHEMA IF NOT EXISTS ${_2m_quote(schema)};` },
    own('registre', _2M_REGISTER_SQL),
    { name: 'version-precedente', sql: names.sql(_2m_dropSql()) },
    ...scriptsOf('tables'),
    own('tables-declaratives', _2m_tablesSql(_2m_tablesOf(assembly))),
    { name: 'catalogues', sql: _2m_catalogSql(names, assembly, mounted) },
    own('prises', _2m_busesSql(assembly)),
    ...scriptsOf('functions'),
    own('filtres', _2m_filtersSql(assembly)),
    ...(compiledPistons.sql ? [{ name: 'pistons', source: compiledPistons.source, sql: compiledPistons.sql }] : []),
    ...(mounted('calculations') ? [
      { name: 'lectures', sql: _2m_readingsSql(names, catalog.readings) },
      own('capteurs', `CALL "2M_PROC_surveiller_tables"(${Boolean(sensors)});`),
    ] : []),
  ].filter((step) => step.sql.trim());

  steps.push({ name: 'inscription', sql: _2m_registerSql(names, steps, assembly) });

  const signature = createHash('sha256')
    .update(JSON.stringify(steps.map((step) => step.sql)))
    .digest('hex')
    .slice(0, 12);
  const version = `${_2M_ENGINE_VERSION}+${signature}`;

  return Object.freeze({
    schema,
    version,
    steps: Object.freeze(steps.map((step) => Object.freeze({ name: step.name, sql: step.sql.replaceAll('@version', version) }))),
  });
}
