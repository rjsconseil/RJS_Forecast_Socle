// MOTEUR DE FINANCEMENT F4 — Pistons SQL : les prises de l'étage 0, où l'hôte branche ses tables, puis les étages 1 à 9.
//
// Une prise (F_EXT_0_*) est une vue aux colonnes fixes. L'hôte y branche des lignes de ses propres tables :
//   { bus: 'F_EXT_0_movements', from: '"payments" p WHERE p.kind = 1', select: { user_id: 'p.owner', id: 'p.id', … } }
// Le moteur range les colonnes, les convertit et complète celles qui sont facultatives. Sans branche, la prise lit ce que le moteur
// tient lui-même : sa boîte d'entrée (`intake`), ou la rubrique `feeds` d'un organe. Le moteur démarre donc toujours, même sans hôte.
//
// Un piston d'étage k ne lit que des étages plus bas : l'installation refuse le reste.
import { f_stageOf, f_stageViolations } from '../shared/f_grammar.mjs';
import { f_expandCodesSql } from '../shared/f_states.mjs';
import { f_quote } from './f_names.mjs';

const F_ANY_STAGE = /\bF_EXT_\d_\w+/g;

const f_withoutComments = (sql) => sql.replace(/--[^\n]*/g, '');

/** Refuse qu'un piston lise son propre étage ou un étage plus haut, ou un piston inconnu. */
export function f_checkStage(name, sql, known) {
  const read = (f_withoutComments(sql).match(F_ANY_STAGE) ?? []).filter((other) => other !== name);
  const [wrong] = f_stageViolations(name, read);
  if (wrong) throw new Error(`${name} (étage ${f_stageOf(name)}) ne peut pas lire ${wrong} (étage ${f_stageOf(wrong)}).`);
  const [unknown] = read.filter((other) => !known.has(other));
  if (unknown) throw new Error(`${name} lit ${unknown}, qui n’existe pas.`);
}

/** Une branche de l'hôte, colonnes rangées et converties. */
function f_branchSql({ bus, from, select }, columns) {
  const names = new Set(columns.map(([name]) => name));
  const unknown = Object.keys(select).filter((name) => !names.has(name));
  if (unknown.length) throw new Error(`${bus} : colonnes inconnues « ${unknown.join(', ')} ».`);
  const missing = columns.filter(([name, , initial]) => select[name] === undefined && initial === undefined).map(([name]) => name);
  if (missing.length) throw new Error(`${bus} : colonnes attendues « ${missing.join(', ')} ».`);
  return `SELECT ${columns.map(([name, type, initial]) => `(${select[name] ?? initial})::${type} AS ${f_quote(name)}`).join(', ')}\nFROM ${from}`;
}

/** Ce que lit une prise de l'étage 0 : les branches de l'hôte, sinon ce que tient le moteur ; les deux pour une rubrique `always`. */
function f_busBody(bus, { columns, intake }, feed, branches) {
  const own = feed?.sql ?? (intake ? `SELECT ${columns.map(([name]) => f_quote(name)).join(', ')} FROM ${f_quote(intake.table)}` : null);
  const plugged = branches.map((branch) => f_branchSql(branch, columns));
  const parts = own && (feed?.always || !plugged.length) ? [own, ...plugged] : plugged;
  return parts.length ? parts.join('\nUNION ALL\n') : `SELECT ${columns.map(([name, type]) => `NULL::${type} AS ${f_quote(name)}`).join(', ')} WHERE false`;
}

/** Les vues de l'étage 0. */
export function f_busesSql({ catalog, vocabulary, branches }) {
  const known = new Set(Object.keys(catalog.buses));
  return Object.entries(catalog.buses).map(([name, bus]) => {
    const body = f_busBody(name, bus, catalog.feeds[name], branches.filter((branch) => branch.bus === name));
    f_checkStage(name, body, known);
    return `CREATE VIEW ${f_quote(name)} AS\n${f_expandCodesSql(body, vocabulary)};`;
  }).join('\n\n');
}
