// MOTEUR DE FINANCEMENT — Manifeste : la liste des organes, et leur assemblage en un seul catalogue.
//
// La liste évolue avec le moteur. Un organe de plus = sa fiche dans `f_organs/`, son dossier dans `f_moteur/api/` s'il porte du
// code, ses pistons SQL, et UNE ligne ici. Rien d'autre ne nomme les organes.
import { F_EXTENSION_BUS, F_LETTERS, f_isExtensionName, f_letterOf, f_stageOf } from './f_grammar.mjs';
import { f_inputsOf, f_parseFormula } from './f_formulas.mjs';
import { f_formulaToSql } from './f_formulas_sql.mjs';
import { f_parseField, f_parseFields } from './f_fields.mjs';
import { F_REGISTRY } from './f_organs/f_registry.mjs';
import { F_STORAGE } from './f_organs/f_storage.mjs';
import { F_OBJECTS } from './f_organs/f_objects.mjs';
import { F_CALCULATIONS } from './f_organs/f_calculations.mjs';
import { F_SERVICES } from './f_organs/f_services.mjs';
import { F_TIME } from './f_organs/f_time.mjs';
import { F_ENVELOPES } from './f_organs/f_envelopes.mjs';
import { F_ALLOCATION } from './f_organs/f_allocation.mjs';
import { F_DECISIONS } from './f_organs/f_decisions.mjs';
import { F_LIFECYCLE } from './f_organs/f_lifecycle.mjs';

/** Version du moteur : le premier nombre change quand une interface change. */
export const F_ENGINE_VERSION = '1.0.0';

/** Les deux parties du moteur. La partie générale ne connaît jamais l'autre. */
export const F_PARTS = Object.freeze({
  general: Object.freeze({ label: { en: 'General financing engine', fr: 'Moteur de Financement général' }, purpose: { en: 'All the base functions, without the envelopes.', fr: 'Toutes les fonctions de base, sans les enveloppes.' } }),
  forecast: Object.freeze({ label: { en: 'Forecast-oriented financing engine', fr: 'Moteur de Financement orienté Forecast' }, purpose: { en: 'The envelopes and everything that lives around them.', fr: 'Les enveloppes et tout ce qui vit autour d’elles.' } }),
});

/** Les organes, dans l'ordre de montage : un organe ne s'appuie que sur ceux qui le précèdent. */
export const F_ENGINE_ORGANS = Object.freeze([
  F_REGISTRY, F_STORAGE, F_OBJECTS, F_CALCULATIONS, F_SERVICES,
  F_TIME, F_ENVELOPES, F_ALLOCATION, F_DECISIONS, F_LIFECYCLE,
]);

export const F_GENERAL_ORGANS = Object.freeze(F_ENGINE_ORGANS.filter((organ) => organ.part === 'general'));
export const F_FORECAST_ORGANS = Object.freeze(F_ENGINE_ORGANS.filter((organ) => organ.part === 'forecast'));

/** Rubriques d'une fiche d'organe réunies dans le catalogue ; un même nom ne peut venir que d'un seul organe. */
const F_SECTIONS = ['sockets', 'kinds', 'lists', 'filters', 'settings', 'formulas', 'buses', 'feeds', 'readings', 'guards', 'hooks', 'levers', 'messages'];

/** Rubriques de pistons à lettre, et la famille que leur nom doit porter. */
const F_LETTER_SECTIONS = { sockets: 'CT', guards: 'G', hooks: 'H', levers: 'L' };

/** Rubriques écrites en raccourci dans les fiches. */
const F_SHORTHANDS = { sockets: (mode) => ({ mode }), filters: ([list, group]) => ({ list, group }) };

/** Pistons d'un organe : des noms (leur fichier est dans `base-de-donnees/pistons/`), ou des noms suivis de leur SQL. */
const f_pistonsOf = ({ pistons = [] }) => (Array.isArray(pistons) ? pistons.map((name) => ({ name, sql: null })) : Object.entries(pistons).map(([name, sql]) => ({ name, sql })));

const f_organError = (organ, message) => new Error(`Organe ${organ.code ?? '?'} (${organ.id ?? '?'}) : ${message}`);

function f_checkOrgan(organ, known) {
  if (!/^F\d+$/.test(organ.code ?? '') || !/^[a-z][A-Za-z0-9]*$/.test(organ.id ?? '')) throw f_organError(organ, 'code (F1, F2…) et identifiant attendus.');
  if (!Object.hasOwn(F_PARTS, organ.part)) throw f_organError(organ, `partie inconnue « ${organ.part} ».`);
  if (known.has(organ.id) || [...known.values()].some((o) => o.code === organ.code)) throw f_organError(organ, 'déjà monté.');
  for (const id of organ.requires ?? []) {
    const needed = known.get(id);
    if (!needed) throw f_organError(organ, `s’appuie sur « ${id} », qui n’est pas monté avant lui.`);
    if (organ.part === 'general' && needed.part !== 'general') throw f_organError(organ, `la partie générale ne peut pas s’appuyer sur ${needed.code}.`);
  }
  for (const name of [...Object.keys(organ.buses ?? {}), ...f_pistonsOf(organ).map((p) => p.name)]) {
    if (!f_isExtensionName(name) || f_letterOf(name)) throw f_organError(organ, `nom de piston incorrect « ${name} ».`);
  }
  for (const name of Object.keys(organ.buses ?? {})) if (f_stageOf(name) !== 0) throw f_organError(organ, `« ${name} » : une prise d’admission est à l’étage 0.`);
  for (const [section, letters] of Object.entries(F_LETTER_SECTIONS)) {
    for (const name of Object.keys(organ[section] ?? {})) {
      const letter = f_letterOf(name);
      const fits = letter ? letters.includes(letter) : section === 'sockets' && F_EXTENSION_BUS.test(name);
      if (!fits) throw f_organError(organ, `« ${name} » n’a pas sa place dans « ${section} ».`);
    }
  }
}

/** Formule prête à servir : son arbre, sa traduction SQL, les valeurs qu'elle peut citer. Sans `decimals`, le résultat est entier. */
function f_compileFormula(key, formula) {
  const tree = f_parseFormula(formula.expression);
  const inputs = Object.keys(formula.example.given);
  const unknown = [...f_inputsOf(tree)].filter((name) => !inputs.includes(name));
  if (unknown.length) throw new Error(`Formule ${key} : valeur sans exemple « ${unknown.join(', ')} ».`);
  return Object.freeze({ decimals: 0, unit: null, ...formula, tree, inputs, sql: f_formulaToSql(tree) });
}

/** Un champ qui porte l'état d'un objet commence, sauf indication contraire, au premier état de départ de sa liste. */
const f_withInitialState = (kind, lists) => (field) => {
  const list = field.list && field.initial === null ? lists[field.list] : null;
  if (!list?.transitions || list.kind !== kind || list.field !== field.name) return field;
  return Object.freeze({ ...field, initial: Object.keys(list.values).find((key) => list.values[key].initial) ?? null });
};

/**
 * Genre d'objet prêt à servir : champs et détails analysés une fois, colonnes ajoutées par l'hôte comprises (F_EXT_C_schema).
 * @param {string} name
 * @param {any} kind
 * @param {Record<string, any>} lists
 * @param {{ fields?: Record<string, string>, details?: Record<string, Record<string, string>> }} [added]
 */
function f_compileKind(name, kind, lists, added = {}) {
  const details = Object.fromEntries(Object.entries(kind.details ?? {}).map(([field, detail]) => {
    if (detail.shape === 'map') return [field, Object.freeze({ ...detail, valueField: f_parseField(detail.value, detail.type) })];
    const fields = f_parseFields({ ...detail.fields, ...added.details?.[field] });
    return [field, Object.freeze({ ...detail, fields, fieldsByName: new Map(fields.map((f) => [f.name, f])) })];
  }));
  for (const field of Object.keys(added.details ?? {})) if (!details[field]) throw new Error(`F_EXT_C_schema : détail inconnu « ${name}.${field} ».`);
  const fields = Object.freeze(f_parseFields({ ...kind.fields, ...added.fields }).map(f_withInitialState(name, lists)));
  return Object.freeze({
    ...kind, name, fields, details: Object.freeze(details), fieldsByName: new Map(fields.map((f) => [f.name, f])),
    references: Object.freeze(fields.filter((f) => f.ref)), indexes: kind.indexes ?? [], uniques: kind.uniques ?? [],
  });
}

/**
 * Réunit les fiches des organes en un catalogue vérifié : chaque entrée garde le code de son organe (`organ`).
 * @param {readonly any[]} organs
 * @param {{ schema?: Record<string, { fields?: Record<string, string>, details?: Record<string, Record<string, string>> }> }} [options]
 * @returns {any}
 */
export function f_assembleCatalog(organs = F_ENGINE_ORGANS, { schema = {} } = {}) {
  const known = new Map();
  const catalog = Object.fromEntries(F_SECTIONS.map((section) => [section, {}]));
  const pistons = [];
  for (const organ of organs) {
    f_checkOrgan(organ, known);
    known.set(organ.id, organ);
    for (const section of F_SECTIONS) {
      for (const [name, entry] of Object.entries(organ[section] ?? {})) {
        if (Object.hasOwn(catalog[section], name)) throw f_organError(organ, `« ${name} » est déjà déclaré par ${catalog[section][name].organ}.`);
        catalog[section][name] = { ...(F_SHORTHANDS[section]?.(entry) ?? entry), organ: organ.code };
      }
    }
    for (const piston of f_pistonsOf(organ)) pistons.push({ ...piston, stage: f_stageOf(piston.name), organ: organ.code });
  }
  for (const organ of organs) {
    const missing = (organ.together ?? []).filter((id) => !known.has(id));
    if (missing.length) throw f_organError(organ, `se monte avec « ${missing.join(', ')} ».`);
  }
  for (const name of Object.keys(schema)) if (!catalog.kinds[name]) throw new Error(`F_EXT_C_schema : genre inconnu « ${name} ».`);
  for (const [name, kind] of Object.entries(catalog.kinds)) catalog.kinds[name] = f_compileKind(name, kind, catalog.lists, schema[name]);
  for (const [key, setting] of Object.entries(catalog.settings)) catalog.settings[key] = Object.freeze({ ...setting, field: f_parseField(key, setting.value) });
  for (const [key, formula] of Object.entries(catalog.formulas)) catalog.formulas[key] = f_compileFormula(key, formula);
  // Un champ ne cite que des listes et des genres de son organe, ou d'un organe monté avant lui.
  const before = (organ, other) => organs.findIndex((o) => o.code === other) <= organs.findIndex((o) => o.code === organ);
  for (const kind of Object.values(catalog.kinds)) {
    for (const field of [...kind.fields, ...Object.values(kind.details).flatMap((d) => d.fields ?? [])]) {
      const target = field.ref ? catalog.kinds[field.ref] : field.list ? catalog.lists[field.list] : null;
      if ((field.ref || field.list) && (!target || !before(kind.organ, target.organ))) {
        throw new Error(`Genre ${kind.name} : « ${field.name} » cite « ${field.ref ?? field.list} », inconnu de l’organe ${kind.organ}.`);
      }
    }
  }
  for (const [name, filter] of Object.entries(catalog.filters)) if (!catalog.lists[filter.list]) throw new Error(`Filtre ${name} : liste inconnue (${filter.list}).`);
  for (const reading of Object.values(catalog.readings)) if (!pistons.some((p) => p.name === reading.piston)) throw new Error(`Lecture sans piston : ${reading.piston}.`);
  return Object.freeze({
    organs: Object.freeze([...known.values()]),
    letters: F_LETTERS,
    ...Object.fromEntries(F_SECTIONS.map((section) => [section, Object.freeze(catalog[section])])),
    pistons: Object.freeze(pistons.sort((a, b) => a.stage - b.stage || (a.name < b.name ? -1 : 1))),
  });
}
