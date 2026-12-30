// MOTEUR 2IAM (2M4) — Compilateur DAG SQL (`2M_EXT_{0-9}_*`, loi stricte j < k) & Prises d'admission étage 0.
//
// Une prise d'admission (`2M_EXT_0_*`) est une vue aux colonnes typées fixes :
//   - sans branche hôte et sans alimentation native (`feeds`), elle se replie proprement sur un jeu vide typé (`WHERE false`) ;
//   - avec une alimentation native (`feeds`), elle lit la table `2M_*` interne (ou s'y ajoute en `UNION ALL` si `always: true`) ;
//   - avec une ou plusieurs branches hôtes (`{ bus, from, select }`), elle aligne et convertit chaque colonne sans jamais
//     altérer la qualification de schéma des tables externes de l'hôte.
//
// Les étages 1 à 6 sont strictement réservés aux pistons natifs du moteur ; les étages 7 à 9 sont ouverts aux modules `2M_<TRIG>_*`
// et aux projets hôtes via `2M_EXT_sql`. Tout étage `k` ne peut lire QUE des étages `j < k` existants (cycles et sauts refusés).
import { _2m_stageOf, _2m_stageViolations } from '../shared/2m_grammar.mjs';
import { _2m_expandCodesSql } from '../shared/2m_states.mjs';
import { _2m_pgIdent, _2m_quote } from './2m_names.mjs';

const _2M_ANY_STAGE_REF = /(?<![\w$])2M_EXT_\d_[A-Za-z0-9_]*/g;
const _2M_PISTON_HEADER = /^\s*CREATE\s+(?:OR\s+REPLACE\s+)?(?:MATERIALIZED\s+VIEW|VIEW|FUNCTION|PROCEDURE)\s+"(2M_EXT_\d_[a-z][a-z0-9_]*)"/i;
const _2M_ALL_CREATES = /\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:UNIQUE\s+)?(?:TABLE|(?:MATERIALIZED\s+)?VIEW|FUNCTION|PROCEDURE|TRIGGER|INDEX|SEQUENCE|TYPE)\s+(?:IF\s+NOT\s+EXISTS\s+)?"?([A-Za-z0-9_]+)"?/gi;
const _2M_FORBIDDEN_DDL = /\b(?:DROP|ALTER|TRUNCATE)\s+(?:TABLE|(?:MATERIALIZED\s+)?VIEW|FUNCTION|PROCEDURE|TRIGGER|INDEX|SEQUENCE|TYPE|SCHEMA)\b/i;

/** Retire commentaires SQL (`--` et `/* ... *\/`) pour l'analyse lexicale du DAG. */
export function _2m_stripSqlComments(sql) {
  return String(sql)
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, '');
}

/** Retire commentaires ET chaînes littérales SQL `'...'` afin qu'une constante texte ne déclenche aucun faux positif DAG. */
function _2m_stripSqlLiterals(sqlClean) {
  return String(sqlClean).replace(/'(?:''|[^'])*'/g, "''");
}

/**
 * Extrait le corps d'un piston (après le premier `AS` / signature de création) afin qu'une auto-référence
 * dans le corps (`SELECT * FROM "2M_EXT_7_x"` dans `2M_EXT_7_x`) soit détectée comme cycle `j = k`.
 */
function _2m_bodyOfPiston(sqlClean, name) {
  const header = _2M_PISTON_HEADER.exec(sqlClean);
  if (!header) return sqlClean;
  const rest = sqlClean.slice(header.index + header[0].length);
  const asIdx = rest.search(/\bAS\b/i);
  return asIdx >= 0 ? rest.slice(asIdx + 2) : rest.replace(`"${name}"`, '');
}

/**
 * Contrôle lexicalement la loi DAG stricte `j < k` et l'existence de chaque étage amont référencé.
 * @param {string} name Nom du piston ou de la prise d'étage 0 (`2M_EXT_<k>_<nom>`).
 * @param {string} sql Corps SQL (ou définition complète d'un piston) à analyser.
 * @param {Set<string>} known Ensemble des prises/pistons déjà connus dans le DAG.
 */
export function _2m_checkStage(name, sql, known) {
  const stage = _2m_stageOf(name);
  if (stage === null) throw new Error(`Piston SQL invalide « ${name} » : étage 0..9 attendu.`);
  const clean = _2m_stripSqlComments(sql);
  const rawBody = stage === 0 ? clean : _2m_bodyOfPiston(clean, name);
  const body = _2m_stripSqlLiterals(rawBody);
  const refs = [...new Set(body.match(_2M_ANY_STAGE_REF) ?? [])];

  // Auto-référence explicite dans le corps (cycle direct j = k).
  if (refs.includes(name)) {
    throw new Error(`${name} (étage ${stage}) ne peut pas se lire lui-même — cycle direct interdit (j < k).`);
  }

  // Référence vers le même étage ou un étage supérieur (j >= k).
  const [wrong] = _2m_stageViolations(name, refs);
  if (wrong) {
    throw new Error(`${name} (étage ${stage}) ne peut pas lire ${wrong} (étage ${_2m_stageOf(wrong)}) — loi DAG stricte j < k.`);
  }

  // Référence vers un étage inexistant ou mal formé.
  for (const ref of refs) {
    if (_2m_stageOf(ref) === null) {
      throw new Error(`${name} référence un nom d’étage mal formé « ${ref} ».`);
    }
    if (!known.has(ref)) {
      throw new Error(`${name} lit « ${ref} », qui n’existe pas dans le DAG.`);
    }
  }
}

/** Valide et compile une branche hôte `{ bus, from, select }` vers les colonnes typées de la prise. */
function _2m_branchSql({ bus, from, select }, columns) {
  if (String(from).includes(';')) throw new Error(`${bus} : point-virgule interdit dans la clause « from ».`);
  const validCols = new Set(columns.map(([col]) => col));
  const unknown = Object.keys(select).filter((col) => !validCols.has(col));
  if (unknown.length) throw new Error(`${bus} : colonnes inconnues « ${unknown.join(', ')} ».`);

  const missing = columns
    .filter(([col, , fallback]) => select[col] === undefined && fallback === undefined)
    .map(([col]) => col);
  if (missing.length) throw new Error(`${bus} : colonnes obligatoires manquantes « ${missing.join(', ')} ».`);

  const projection = columns.map(([col, type, fallback]) => {
    const expr = select[col] ?? fallback;
    if (String(expr).includes(';')) throw new Error(`${bus} : point-virgule interdit dans l’expression de « ${col} ».`);
    return `(${expr})::${type} AS ${_2m_pgIdent(col)}`;
  }).join(', ');

  return `SELECT ${projection}\nFROM ${from}`;
}

/** Corps SQL d'une prise d'admission d'étage 0 (branches hôtes, alimentation native / intake ou repli vide typé). */
function _2m_busBody(name, { columns, intake }, feed, branches) {
  const own = feed?.sql ?? (intake ? `SELECT ${columns.map(([col]) => _2m_pgIdent(col)).join(', ')} FROM ${_2m_quote(intake.table)}` : null);
  const plugged = branches.map((branch) => _2m_branchSql(branch, columns));
  const parts = own && (feed?.always || !plugged.length) ? [own, ...plugged] : plugged;
  if (parts.length) return parts.join('\nUNION ALL\n');
  const emptyCols = columns.map(([col, type]) => `NULL::${type} AS ${_2m_pgIdent(col)}`).join(', ');
  return `SELECT ${emptyCols} WHERE false`;
}

/**
 * Compile toutes les vues d'admission d'étage 0 (`"2M_EXT_0_*"`).
 * @param {{ catalog: any, vocabulary?: any, branches: readonly any[] }} assembly
 */
export function _2m_busesSql({ catalog, vocabulary = null, branches }) {
  const busNames = Object.keys(catalog.buses ?? {});
  if (!busNames.length) return '';
  const known = new Set(busNames);

  return busNames.map((name) => {
    const bus = catalog.buses[name];
    const feed = catalog.feeds?.[name] ?? null;
    const busBranches = branches.filter((b) => b.bus === name);
    const body = _2m_busBody(name, bus, feed, busBranches);
    const expanded = vocabulary ? _2m_expandCodesSql(body, vocabulary) : body;
    _2m_checkStage(name, expanded, known);
    return `CREATE VIEW ${_2m_quote(name)} AS\n${expanded};`;
  }).join('\n\n');
}

/**
 * Valide qu'un piston SQL ne crée que l'objet exactement déclaré (aucun objet clandestin, aucun DROP/ALTER/TRUNCATE)
 * et respecte strictement la frontière étages natifs (1..6) vs étages hôtes/modules (7..9).
 */
export function _2m_validatePistonDefinition({ name, stage, provider }, sqlClean) {
  if (provider && (stage < 7 || stage > 9)) {
    throw new Error(`${provider} · ${name} : un piston hôte est strictement limité aux étages 7 à 9 (étages 1..6 protégés).`);
  }
  if (!provider && (stage < 1 || stage > 6)) {
    throw new Error(`${name} : un piston natif est limité aux étages 1 à 6.`);
  }
  const header = _2M_PISTON_HEADER.exec(sqlClean);
  if (!header) {
    throw new Error(`${name} : le SQL doit débuter par CREATE [OR REPLACE] VIEW | MATERIALIZED VIEW | FUNCTION | PROCEDURE "${name}".`);
  }
  if (header[1] !== name) {
    throw new Error(`${name} : le SQL crée « ${header[1]} » au lieu de « ${name} ».`);
  }
  if (_2M_FORBIDDEN_DDL.test(sqlClean)) {
    throw new Error(`${name} : instruction destructive (DROP/ALTER/TRUNCATE) interdite dans un piston SQL.`);
  }
  const created = [...sqlClean.matchAll(_2M_ALL_CREATES)].map((m) => m[1]);
  const clandestine = created.filter((obj) => obj !== name);
  if (clandestine.length) {
    throw new Error(`${name} : création d’objet SQL non déclaré interdite (« ${clandestine.join(', ')} »).`);
  }
}

/**
 * Compile tous les pistons SQL ordonnés (étages natifs 1..6 puis hôtes/modules 7..9) dans leur ordre topologique.
 * @param {{ catalog: any }} assembly
 * @param {{ readNativeSql?: (name: string) => string }} [options]
 */
export function _2m_pistonsSql({ catalog }, { readNativeSql = null } = {}) {
  const pistons = catalog.pistons ?? [];
  if (!pistons.length) return '';
  const known = new Set(Object.keys(catalog.buses ?? {}));
  const compiled = [];

  for (const piston of pistons) {
    const rawSql = piston.sql ?? (readNativeSql ? readNativeSql(piston.name) : null);
    if (typeof rawSql !== 'string' || !rawSql.trim()) {
      throw new Error(`${piston.name} : source SQL introuvable.`);
    }
    const clean = _2m_stripSqlComments(rawSql);
    _2m_validatePistonDefinition(piston, clean);
    _2m_checkStage(piston.name, rawSql, known);
    known.add(piston.name);
    compiled.push(rawSql.trim().endsWith(';') ? rawSql.trim() : `${rawSql.trim()};`);
  }

  return compiled.join('\n\n');
}
