// MOTEUR DE FINANCEMENT — Langage des champs (piston F_EXT_C_schema) : une seule écriture par champ, d'où viennent la colonne
// PostgreSQL, ses garanties et le contrôle de saisie.
//
//   'text' | 'boolean' | 'date' | 'timestamptz' | 'integer' | 'bigint' | 'numeric'
//   'bigint>=0' | 'integer>0'       borne basse
//   'list:source' | 'ref:envelope'  code d'une liste du moteur, identifiant d'un objet du moteur
//   suffixe '!'                     obligatoire
//   suffixe '=valeur'               valeur par défaut (pour une liste : sa clé)
import { f_expandCodes } from './f_states.mjs';

const F_FIELD = /^(?:(text|boolean|date|timestamptz|integer|bigint|numeric)|list:(\w+)|ref:(\w+))(?:(>=|>)(-?\d+))?(!)?(?:=(.*))?$/;

const F_EXPECTED = Object.freeze({
  text: { en: 'text', fr: 'texte' },
  boolean: { en: 'yes or no', fr: 'oui ou non' },
  date: { en: 'date YYYY-MM-DD', fr: 'date AAAA-MM-JJ' },
  timestamptz: { en: 'date and time', fr: 'date et heure' },
  integer: { en: 'whole number', fr: 'nombre entier' },
  bigint: { en: 'whole number', fr: 'nombre entier' },
  numeric: { en: 'number', fr: 'nombre' },
  list: { en: 'a value of the list', fr: 'une valeur de la liste' },
  object: { en: 'a group of fields', fr: 'un groupe de champs' },
  required: { en: 'a value', fr: 'une valeur' },
});

/** Champ décrit en une chaîne → { name, type, list, ref, min, exclusive, required, initial }. */
export function f_parseField(name, spec) {
  const m = F_FIELD.exec(String(spec));
  if (!m) throw new Error(`Champ « ${name} » : écriture inconnue « ${spec} ».`);
  return Object.freeze({
    name, type: m[1] ?? 'text', list: m[2] ?? null, ref: m[3] ?? null,
    min: m[5] === undefined ? null : Number(m[5]), exclusive: m[4] === '>', required: Boolean(m[6]), initial: m[7] ?? null,
  });
}

/** Champs d'un objet ou d'un détail, analysés une fois. */
export const f_parseFields = (fields) => Object.freeze(Object.entries(fields).map(([name, spec]) => f_parseField(name, spec)));

/** Valeur par défaut d'un champ dans les codes de l'hôte ; `null` quand il n'en a pas. */
export function f_initialValue(field, vocabulary) {
  if (field.initial === null) return null;
  if (field.list) return vocabulary.codeOf[field.list][field.initial];
  if (field.type === 'boolean') return field.initial === 'true';
  if (field.type === 'text') return f_expandCodes(field.initial, vocabulary);
  return Number(field.initial);
}

/** Date civile réelle : le jour doit exister dans le mois (31 février refusé). */
export function f_isCalendarDate(value) {
  const m = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!m) return false;
  const [y, month, day] = m.slice(1).map(Number);
  if (y < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  return day <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}

const F_IS = {
  text: (v) => typeof v === 'string',
  boolean: (v) => typeof v === 'boolean',
  date: f_isCalendarDate,
  timestamptz: (v) => typeof v === 'string' && Number.isFinite(Date.parse(v)),
  integer: Number.isInteger,
  bigint: Number.isInteger,
  numeric: (v) => typeof v === 'number' && Number.isFinite(v),
};

/** Ce qui était attendu quand la valeur ne convient pas (texte par langue), ou `null` quand elle convient. */
export function f_fieldProblem(field, value, vocabulary) {
  if (value === null || value === undefined) return field.required ? F_EXPECTED.required : null;
  if (!F_IS[field.type](value)) return F_EXPECTED[field.type];
  if (field.list && !vocabulary.has(field.list, value)) return F_EXPECTED.list;
  if (field.min !== null && (field.exclusive ? value <= field.min : value < field.min)) {
    const bound = `${field.exclusive ? '>' : '≥'} ${field.min}`;
    return { en: `number ${bound}`, fr: `nombre ${bound}` };
  }
  return null;
}

/** Problème d'un détail (`rules`, `sources`…), avec le nom complet du champ fautif : `{ field, expected }`, ou `null`. */
export function f_detailProblem(name, detail, value, vocabulary) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object' || Array.isArray(value)) return { field: name, expected: F_EXPECTED.object };
  for (const [key, inside] of Object.entries(value)) {
    const field = detail.shape === 'map' ? detail.valueField : detail.fieldsByName.get(key);
    if (!field) return { field: `${name}.${key}`, unknown: true };
    const expected = f_fieldProblem(field, inside, vocabulary) ?? (detail.shape === 'map' && (inside === null || inside === undefined) ? F_EXPECTED.required : null);
    if (expected) return { field: `${name}.${key}`, expected };
  }
  return null;
}

/** Quelques champs d'une ligne, dans l'ordre demandé. @returns {Record<string, any>} */
export const f_pick = (row, names) => Object.fromEntries(names.map((name) => [name, row[name]]));

/** Effort périodique d'étalement d'un montant en centimes sur `periods` périodes (arrondi au centime supérieur). */
export const f_spreadPerPeriod = (amountCents, periods) => Math.ceil(amountCents / periods);
