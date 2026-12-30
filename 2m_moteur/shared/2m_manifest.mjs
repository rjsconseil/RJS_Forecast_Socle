// MOTEUR 2IAM (2M_) — Manifeste des deux parties étanches et des dix organes ordonnés (2M1 → 2M10).
// Parité complète avec M1–M5 / F1–F5 : kinds, lists, filters, settings, formulas, buses, feeds, readings, guards, hooks, levers.
import { _2m_parseField, _2m_parseFields } from './2m_fields.mjs';
import { _2m_inputsOf, _2m_parseFormula } from './2m_formulas.mjs';
import { _2m_formulaToSql } from './2m_formulas_sql.mjs';
import { _2M_EXTENSION_BUS, _2M_LETTERS, _2m_isExtensionName, _2m_letterOf, _2m_stageOf } from './2m_grammar.mjs';
import { _2M_REGISTRY } from './2m_organs/2m_registry.mjs';
import { _2M_STORAGE } from './2m_organs/2m_storage.mjs';
import { _2M_OBJECTS } from './2m_organs/2m_objects.mjs';
import { _2M_CALCULATIONS } from './2m_organs/2m_calculations.mjs';
import { _2M_SERVICES } from './2m_organs/2m_services.mjs';
import { _2M_MAPPING } from './2m_organs/2m_mapping.mjs';
import { _2M_RECONCILIATION } from './2m_organs/2m_reconciliation.mjs';
import { _2M_CARTOGRAPHIE } from './2m_organs/2m_cartographie.mjs';
import { _2M_PROTOCOLE } from './2m_organs/2m_protocole.mjs';
import { _2M_COHERENCE } from './2m_organs/2m_coherence.mjs';

export const _2M_ENGINE_VERSION = '2.0.0';

export const _2M_PARTS = Object.freeze({
  general: Object.freeze({
    label: { en: 'General engine (M1–M5 / F1–F5 parity)', fr: 'Moteur Général (parité 100 % M1–M5 / F1–F5)' },
    purpose: {
      en: 'Agnostic core: registry, PostgreSQL storage, declarative schema & intake, native object host, 2-RTT readings, formulas, sensors and services.',
      fr: 'Socle agnostique complet : registre, stockage PG 17, schéma déclaratif & intake, hôte objets natif, lectures 2-RTT, formules, capteurs et services.',
    },
  }),
  protocole2iam: Object.freeze({
    label: { en: '2IAM protocol-oriented part (minimal)', fr: 'Partie Orientée 2IAM (cadre minimal de normes & réconciliation)' },
    purpose: {
      en: 'Mapping and working tables plus strictly external reconciliation plugs between host code and 2M_* tables.',
      fr: 'Tables de mapping/travail et uniquement les processus extérieurs de réconciliation entre code hôte et tables 2M_*.',
    },
  }),
});

export const _2M_ENGINE_ORGANS = Object.freeze([
  _2M_REGISTRY, _2M_STORAGE, _2M_OBJECTS, _2M_CALCULATIONS, _2M_SERVICES,
  _2M_MAPPING, _2M_RECONCILIATION, _2M_CARTOGRAPHIE, _2M_PROTOCOLE, _2M_COHERENCE,
]);

export const _2M_GENERAL_ORGANS = Object.freeze(_2M_ENGINE_ORGANS.filter((o) => o.part === 'general'));
export const _2M_PROTOCOLE_ORGANS = Object.freeze(_2M_ENGINE_ORGANS.filter((o) => o.part === 'protocole2iam'));

const _2M_SECTIONS = [
  'sockets', 'kinds', 'lists', 'filters', 'settings', 'formulas', 'buses', 'feeds',
  'readings', 'guards', 'hooks', 'levers', 'projections', 'reconcilers', 'emitters', 'messages',
];

const _2M_LETTER_SECTIONS = Object.freeze({
  sockets: 'CTPRE',
  guards: 'G',
  hooks: 'H',
  levers: 'L',
  projections: 'P',
  reconcilers: 'R',
  emitters: 'E',
});

const _2M_SHORTHANDS = Object.freeze({
  sockets: (mode) => (typeof mode === 'string' ? { mode } : mode),
  filters: (spec) => (Array.isArray(spec) ? { list: spec[0], group: spec[1] } : spec),
});

const _2m_pistonsOf = ({ pistons = [] }) => (Array.isArray(pistons)
  ? pistons.map((name) => ({ name, sql: null }))
  : Object.entries(pistons).map(([name, sql]) => ({ name, sql })));

const _2m_organError = (organ, message) => new Error(`Organe ${organ?.code ?? '?'} (${organ?.id ?? '?'}) : ${message}`);

function _2m_checkOrgan(organ, known) {
  if (!/^2M\d+$/.test(organ.code ?? '') || !/^[a-z][A-Za-z0-9]*$/.test(organ.id ?? '')) {
    throw _2m_organError(organ, 'code (2M1, 2M2…) et identifiant attendus.');
  }
  if (!Object.hasOwn(_2M_PARTS, organ.part)) throw _2m_organError(organ, `partie inconnue « ${organ.part} ».`);
  if (known.has(organ.id) || [...known.values()].some((o) => o.code === organ.code)) {
    throw _2m_organError(organ, 'déjà monté.');
  }
  for (const id of organ.requires ?? []) {
    const needed = known.get(id);
    if (!needed) throw _2m_organError(organ, `s’appuie sur « ${id} », qui n’est pas monté avant lui.`);
    if (organ.part === 'general' && needed.part !== 'general') {
      throw _2m_organError(organ, `la Partie Générale ne peut pas s’appuyer sur ${needed.code} (${needed.part}).`);
    }
  }
  for (const name of [...Object.keys(organ.buses ?? {}), ..._2m_pistonsOf(organ).map((p) => p.name)]) {
    if (!_2m_isExtensionName(name) || _2m_letterOf(name)) {
      throw _2m_organError(organ, `nom de piston SQL incorrect « ${name} ».`);
    }
  }
  for (const [name, bus] of Object.entries(organ.buses ?? {})) {
    if (_2m_stageOf(name) !== 0) throw _2m_organError(organ, `« ${name} » : une prise d’admission est obligatoirement à l’étage 0.`);
    if (!Array.isArray(bus?.columns) || bus.columns.length === 0) {
      throw _2m_organError(organ, `« ${name} » : la prise d’admission doit déclarer ses colonnes typées.`);
    }
  }
  for (const { name } of _2m_pistonsOf(organ)) {
    const stage = _2m_stageOf(name);
    if (stage === null || stage < 1 || stage > 6) {
      throw _2m_organError(organ, `« ${name} » : un piston SQL natif d’organe se place aux étages 1 à 6.`);
    }
  }
  for (const name of Object.keys(organ.feeds ?? {})) {
    if (_2m_stageOf(name) !== 0) throw _2m_organError(organ, `« ${name} » : une alimentation native (feeds) vise obligatoirement une prise d’étage 0.`);
  }
  for (const [section, allowedLetters] of Object.entries(_2M_LETTER_SECTIONS)) {
    for (const name of Object.keys(organ[section] ?? {})) {
      const letter = _2m_letterOf(name);
      const fits = letter
        ? allowedLetters.includes(letter)
        : section === 'sockets' && _2M_EXTENSION_BUS.test(name);
      if (!fits) throw _2m_organError(organ, `« ${name} » n’a pas sa place dans « ${section} ».`);
    }
  }
}

function _2m_compileFormula(key, formula) {
  const tree = _2m_parseFormula(formula.expression);
  const inputs = Object.keys(formula.example?.given ?? {});
  const unknown = [..._2m_inputsOf(tree)].filter((name) => !inputs.includes(name));
  if (unknown.length) throw new Error(`Formule ${key} : entrée sans exemple « ${unknown.join(', ')} ».`);
  return Object.freeze({ decimals: 0, unit: null, ...formula, tree, inputs, sql: _2m_formulaToSql(tree) });
}

const _2m_withInitialState = (kind, lists) => (field) => {
  const list = field.list && field.initial === null ? lists[field.list] : null;
  if (!list?.transitions || list.kind !== kind || list.field !== field.name) return field;
  return Object.freeze({ ...field, initial: Object.keys(list.values).find((k) => list.values[k].initial) ?? null });
};

function _2m_compileKind(name, kind, lists, added = {}) {
  const details = Object.fromEntries(Object.entries(kind.details ?? {}).map(([field, detail]) => {
    if (detail.shape === 'map') return [field, Object.freeze({ ...detail, valueField: _2m_parseField(detail.value, detail.type) })];
    const fields = _2m_parseFields({ ...detail.fields, ...added.details?.[field] });
    return [field, Object.freeze({ ...detail, fields, fieldsByName: new Map(fields.map((f) => [f.name, f])) })];
  }));
  for (const field of Object.keys(added.details ?? {})) {
    if (!details[field]) throw new Error(`2M_EXT_C_schema : détail inconnu « ${name}.${field} ».`);
  }
  const fields = Object.freeze(_2m_parseFields({ ...kind.fields, ...added.fields }).map(_2m_withInitialState(name, lists)));
  return Object.freeze({
    ...kind,
    name,
    fields,
    details: Object.freeze(details),
    fieldsByName: new Map(fields.map((f) => [f.name, f])),
    references: Object.freeze(fields.filter((f) => f.ref)),
    indexes: kind.indexes ?? [],
    uniques: kind.uniques ?? [],
  });
}

function _2m_compileSetting(key, setting) {
  if (setting.value !== undefined) {
    return Object.freeze({ ...setting, field: _2m_parseField(key, setting.value) });
  }
  const spec = setting.defaultValue !== undefined && setting.defaultValue !== null
    ? `${setting.type ?? 'text'}=${setting.defaultValue}`
    : (setting.type ?? 'text');
  return Object.freeze({ ...setting, field: _2m_parseField(key, spec) });
}

/**
 * Réunit les fiches des organes en un catalogue figé et vérifié.
 * @param {readonly any[]} organs
 * @param {{ schema?: Record<string, any> }} [options]
 */
export function _2m_assembleCatalog(organs = _2M_ENGINE_ORGANS, { schema = {} } = {}) {
  const known = new Map();
  const catalog = Object.fromEntries(_2M_SECTIONS.map((s) => [s, {}]));
  const pistons = [];

  for (const organ of organs) {
    _2m_checkOrgan(organ, known);
    known.set(organ.id, organ);
    for (const section of _2M_SECTIONS) {
      for (const [name, entry] of Object.entries(organ[section] ?? {})) {
        if (Object.hasOwn(catalog[section], name)) {
          throw _2m_organError(organ, `« ${name} » est déjà déclaré par ${catalog[section][name].organ}.`);
        }
        const normalized = _2M_SHORTHANDS[section] ? _2M_SHORTHANDS[section](entry) : entry;
        catalog[section][name] = { ...normalized, organ: organ.code };
      }
    }
    for (const p of _2m_pistonsOf(organ)) {
      pistons.push(Object.freeze({ ...p, stage: _2m_stageOf(p.name), organ: organ.code }));
    }
  }

  for (const organ of organs) {
    const missing = (organ.together ?? []).filter((id) => !known.has(id));
    if (missing.length) throw _2m_organError(organ, `se monte avec « ${missing.join(', ')} ».`);
  }
  for (const feedName of Object.keys(catalog.feeds)) {
    if (!Object.hasOwn(catalog.buses, feedName)) {
      throw new Error(`Alimentation native « ${feedName} » : aucune prise d’étage 0 correspondante n’est déclarée.`);
    }
  }
  for (const name of Object.keys(schema)) {
    if (!catalog.kinds[name]) throw new Error(`2M_EXT_C_schema : genre inconnu « ${name} ».`);
  }
  for (const [name, kind] of Object.entries(catalog.kinds)) {
    catalog.kinds[name] = _2m_compileKind(name, kind, catalog.lists, schema[name]);
  }
  for (const [key, setting] of Object.entries(catalog.settings)) {
    catalog.settings[key] = _2m_compileSetting(key, setting);
  }
  for (const [key, formula] of Object.entries(catalog.formulas)) {
    catalog.formulas[key] = _2m_compileFormula(key, formula);
  }
  const before = (organ, other) => organs.findIndex((o) => o.code === other) <= organs.findIndex((o) => o.code === organ);
  for (const kind of Object.values(catalog.kinds)) {
    for (const field of [...kind.fields, ...Object.values(kind.details).flatMap((d) => d.fields ?? [])]) {
      const target = field.ref ? catalog.kinds[field.ref] : field.list ? catalog.lists[field.list] : null;
      if ((field.ref || field.list) && (!target || !before(kind.organ, target.organ))) {
        throw new Error(`Genre ${kind.name} : « ${field.name} » cite « ${field.ref ?? field.list} », inconnu de l’organe ${kind.organ}.`);
      }
    }
  }
  for (const [name, filter] of Object.entries(catalog.filters)) {
    if (!catalog.lists[filter.list]) throw new Error(`Filtre ${name} : liste inconnue (${filter.list}).`);
    if (!/^2M_FUNC_[a-z][a-z0-9_]*$/.test(name)) {
      throw new Error(`Filtre ${name} : doit respecter la taxonomie SQL 2M_FUNC_<nom>.`);
    }
  }
  for (const reading of Object.values(catalog.readings)) {
    if (!pistons.some((p) => p.name === reading.piston)) throw new Error(`Lecture sans piston : ${reading.piston}.`);
  }

  pistons.sort((a, b) => a.stage - b.stage || (a.name < b.name ? -1 : 1));
  return Object.freeze({
    organs: Object.freeze([...known.values()]),
    letters: _2M_LETTERS,
    ...Object.fromEntries(_2M_SECTIONS.map((s) => [s, Object.freeze(catalog[s])])),
    pistons: Object.freeze(pistons),
  });
}
