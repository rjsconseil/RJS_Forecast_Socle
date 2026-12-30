// MOTEUR 2IAM (2M3) — Langage déclaratif des champs (piston 2M_EXT_C_schema) : une seule écriture par champ,
// d'où dérivent la colonne PostgreSQL, ses contraintes CHECK et la validation runtime.
//
//   'text' | 'boolean' | 'date' | 'timestamptz' | 'integer' | 'bigint' | 'numeric' | 'jsonb' | 'text[]'
//   'bigint>=0' | 'integer>0'       borne basse
//   'list:statut' | 'ref:objet'     code d'une liste du moteur, identifiant d'un objet du moteur
//   suffixe '!'                     obligatoire
//   suffixe '=valeur'               valeur par défaut (pour une liste : sa clé)
import { _2m_expandCodes } from './2m_states.mjs';

const _2M_FIELD = /^(?:(text\[\]|text|boolean|date|timestamptz|integer|bigint|numeric|jsonb)|list:(\w+)|ref:(\w+))(?:(>=|>)(-?\d+))?(!)?(?:=(.*))?$/;

const _2M_EXPECTED = Object.freeze({
  text: { en: 'text', fr: 'texte' },
  'text[]': { en: 'list of texts', fr: 'liste de textes' },
  boolean: { en: 'yes or no', fr: 'oui ou non' },
  date: { en: 'date YYYY-MM-DD', fr: 'date AAAA-MM-JJ' },
  timestamptz: { en: 'date and time', fr: 'date et heure' },
  integer: { en: 'whole number', fr: 'nombre entier' },
  bigint: { en: 'whole number', fr: 'nombre entier' },
  numeric: { en: 'number', fr: 'nombre' },
  jsonb: { en: 'JSON value', fr: 'valeur JSON' },
  list: { en: 'a value of the list', fr: 'une valeur de la liste' },
  object: { en: 'a group of fields', fr: 'un groupe de champs' },
  required: { en: 'a value', fr: 'une valeur' },
});

/** Analyse une spécification de champ en descripteur figé. */
export function _2m_parseField(name, spec) {
  const m = _2M_FIELD.exec(String(spec));
  if (!m) throw new Error(`Champ « ${name} » : écriture inconnue « ${spec} ».`);
  return Object.freeze({
    name,
    type: m[1] ?? 'text',
    list: m[2] ?? null,
    ref: m[3] ?? null,
    min: m[5] === undefined ? null : Number(m[5]),
    exclusive: m[4] === '>',
    required: Boolean(m[6]),
    initial: m[7] ?? null,
  });
}

/** Analyse un dictionnaire de champs d'un objet ou détail. */
export const _2m_parseFields = (fields) => Object.freeze(Object.entries(fields ?? {}).map(([name, spec]) => _2m_parseField(name, spec)));

/** Valeur par défaut d'un champ dans les codes en vigueur ; `null` s'il n'en a pas. */
export function _2m_initialValue(field, vocabulary) {
  if (field.initial === null) return null;
  if (field.list) return vocabulary.codesByKey[field.list][field.initial];
  if (field.type === 'boolean') return field.initial === 'true';
  if (field.type === 'text') return _2m_expandCodes(field.initial, vocabulary);
  if (field.type === 'jsonb') return JSON.parse(field.initial);
  if (field.type === 'text[]') return JSON.parse(field.initial);
  return Number(field.initial);
}

/** Date civile réelle (ex. 2026-02-31 refusé). */
export function _2m_isCalendarDate(value) {
  const m = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!m) return false;
  const [y, month, day] = m.slice(1).map(Number);
  if (y < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

const _2M_IS = Object.freeze({
  text: (v) => typeof v === 'string',
  'text[]': (v) => Array.isArray(v) && v.every((x) => typeof x === 'string'),
  boolean: (v) => typeof v === 'boolean',
  date: _2m_isCalendarDate,
  timestamptz: (v) => typeof v === 'string' && Number.isFinite(Date.parse(v)),
  integer: Number.isInteger,
  bigint: Number.isInteger,
  numeric: (v) => typeof v === 'number' && Number.isFinite(v),
  jsonb: (v) => v !== undefined,
});

/** Retourne ce qui était attendu si la valeur est invalide, ou `null` si elle est conforme. */
export function _2m_fieldProblem(field, value, vocabulary) {
  if (value === null || value === undefined) return field.required ? _2M_EXPECTED.required : null;
  if (!_2M_IS[field.type](value)) return _2M_EXPECTED[field.type];
  if (field.list && !vocabulary.has(field.list, value)) return _2M_EXPECTED.list;
  if (field.min !== null && (field.exclusive ? value <= field.min : value < field.min)) {
    const bound = `${field.exclusive ? '>' : '≥'} ${field.min}`;
    return { en: `number ${bound}`, fr: `nombre ${bound}` };
  }
  return null;
}

/** Valide un détail d'objet (`shape: 'one' | 'map'`). */
export function _2m_detailProblem(name, detail, value, vocabulary) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object' || Array.isArray(value)) return { field: name, expected: _2M_EXPECTED.object };
  for (const [key, inside] of Object.entries(value)) {
    const field = detail.shape === 'map' ? detail.valueField : detail.fieldsByName.get(key);
    if (!field) return { field: `${name}.${key}`, unknown: true };
    const expected = _2m_fieldProblem(field, inside, vocabulary)
      ?? (detail.shape === 'map' && (inside === null || inside === undefined) ? _2M_EXPECTED.required : null);
    if (expected) return { field: `${name}.${key}`, expected };
  }
  return null;
}

export const _2m_pick = (row, names) => Object.fromEntries(names.map((name) => [name, row[name]]));
