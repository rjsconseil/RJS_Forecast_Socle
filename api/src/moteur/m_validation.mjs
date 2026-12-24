// Validations d'entrée et analyse de formules partagées par le moteur et les modules. Aucune règle métier.
import { fail } from './m_erreurs.mjs';
import {
  FORMULA_FUNCTIONS,
  FormulaSyntaxError,
  evaluate,
  parseFormula as parseSharedFormula,
  referencesOf,
  substitute,
} from '../../../shared/moteur/m_formules.mjs';

export { FORMULA_FUNCTIONS, evaluate, referencesOf, substitute };

/** Analyse une formule avec traduction des erreurs de syntaxe en `DomainError('FORMULA_INVALID')`. */
export function parseFormula(src) {
  try {
    return parseSharedFormula(src);
  } catch (err) {
    if (err instanceof FormulaSyntaxError) fail('FORMULA_INVALID', err.message);
    throw err;
  }
}

export function text(field, value, { required = false, max = 20000 } = {}) {
  if (value === undefined || value === null) {
    if (required) fail('VALIDATION', `Le champ ${field} est obligatoire.`, { field });
    return '';
  }
  if (typeof value !== 'string') fail('VALIDATION', `Le champ ${field} doit être un texte.`, { field });
  const v = required ? value.trim() : value;
  if (required && v === '') fail('VALIDATION', `Le champ ${field} ne peut pas être vide.`, { field });
  if (v.length > max) fail('VALIDATION', `Le champ ${field} dépasse ${max} caractères.`, { field });
  return v;
}

export function date(field, value, { required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) fail('VALIDATION', `Le champ ${field} est obligatoire.`, { field });
    return null;
  }
  if (!isCalendarDate(value)) fail('VALIDATION', `Le champ ${field} doit être une date civile valide AAAA-MM-JJ.`, { field, value });
  return value;
}

/**
 * Date civile réelle : le format ISO ne suffit pas, le jour doit exister dans le mois
 * (31 février refusé, 29 février seulement les années bissextiles). Aucune normalisation.
 */
export function isCalendarDate(value) {
  const m = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1 || mo < 1 || mo > 12 || d < 1) return false;
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
  return d <= days;
}

export function dateOrder(start, due, startField, dueField) {
  if (start && due && due < start) fail('VALIDATION', `${dueField} ne peut pas être antérieure à ${startField}.`, { field: dueField });
}

export function hours(field, value, { nullable }) {
  if (value === undefined || value === null || value === '') {
    if (nullable) return null;
    fail('VALIDATION', `Le champ ${field} est obligatoire.`, { field });
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100000) {
    fail('VALIDATION', `Le champ ${field} doit être un nombre d'heures fini et non négatif.`, { field });
  }
  return Math.round(value * 100) / 100;
}

/**
 * Montant en euros (entrée) → centimes entiers (stockage). `null` reste inconnu, jamais 0.
 * `signed` autorise un montant négatif (ex. stock d'ouverture débiteur).
 */
export function money(field, value, { nullable = false, signed = false, positive = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (nullable) return null;
    fail('VALIDATION', `Le champ ${field} est obligatoire.`, { field });
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1e12) {
    fail('VALIDATION', `Le champ ${field} doit être un montant en euros.`, { field });
  }
  if (!signed && value < 0) fail('VALIDATION', `Le champ ${field} ne peut pas être négatif.`, { field });
  if (positive && value <= 0) fail('VALIDATION', `Le champ ${field} doit être strictement positif.`, { field });
  const cents = Math.round(value * 100);
  if (Math.abs(cents - value * 100) > 1e-6) fail('VALIDATION', `Le champ ${field} accepte au plus deux décimales.`, { field });
  return cents;
}

/**
 * @param {string} field
 * @param {unknown} value
 * @param {{min?:number, max?:number, nullable?:boolean}} [options]
 */
export function integer(field, value, { min, max, nullable = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (nullable) return null;
    fail('VALIDATION', `Le champ ${field} est obligatoire.`, { field });
  }
  if (!Number.isInteger(value) || (min !== undefined && value < min) || (max !== undefined && value > max)) {
    fail('VALIDATION', `Le champ ${field} doit être un entier${min !== undefined ? ` entre ${min} et ${max}` : ''}.`, { field });
  }
  return value;
}

/** Pourcentage saisi (virgule acceptée), borné ; null permis si `nullable`. */
export function percent(
  field,
  value,
  { min = -100, max = 100, nullable = false } = {},
) {
  if (value === null || value === undefined || value === '') {
    if (nullable) return null;
    fail('VALIDATION', `Le champ ${field} est obligatoire.`, { field });
  }
  const n = typeof value === 'string' ? Number(value.replace(',', '.')) : value;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max)
    fail(
      'VALIDATION',
      `Le champ ${field} doit être un pourcentage entre ${min} et ${max}.`,
      { field },
    );
  return n;
}

export function oneOf(field, value, allowed, fallback) {
  if (value === undefined || value === null) {
    if (fallback === undefined) fail('VALIDATION', `Le champ ${field} est obligatoire.`, { field, allowed });
    return fallback;
  }
  if (!allowed.includes(value)) fail('VALIDATION', `Valeur invalide pour ${field}.`, { field, allowed });
  return value;
}

/** Nombre lu dans un paramètre d'adresse (texte) : sa valeur, NaN s'il n'en est pas un, `fallback` s'il est absent. */
export const nombreDAdresse = (value, fallback) => (value === null || value === undefined || value === '' ? fallback : Number(value));

/** Entier lu dans une adresse, ramené entre `min` et `max` ; `defaut` s'il est absent ou nul. */
export const entierBorne = (value, defaut, min, max) => Math.min(Math.max(Number(value) || defaut, min), max);

/** Nombre lu dans une adresse, arrondi puis ramené entre `min` et `max` ; `defaut` s'il est absent ou n'est pas un nombre. */
export function entierBorneArrondi(value, defaut, min, max) {
  const n = nombreDAdresse(value, NaN);
  return Number.isFinite(n) ? Math.min(Math.max(Math.round(n), min), max) : defaut;
}

/** Entier lu dans une adresse : `defaut` s'il est absent, erreur de saisie (`message`) s'il n'est pas un entier entre `min` et `max`. */
export function entierDAdresse(field, value, { defaut, min, max, message }) {
  const n = nombreDAdresse(value, defaut);
  if (!Number.isInteger(n) || n < min || n > max) fail('VALIDATION', message, { field });
  return n;
}

/** Montant saisi en texte (« 12,50 », « 1 200.5 ») : converti en nombre ; toute autre valeur est rendue telle quelle. */
export const nombreSaisi = (value) => (typeof value === 'string' && value.trim() !== '' ? Number(value.replace(',', '.').replace(/\s/g, '')) : value);

/** Valeur numérique ou null (absente, NaN, infinie). */
export const nombreOuNull = (x) => (x === undefined || x === null || !Number.isFinite(x) ? null : x);

/** Valeur d'une ligne de calcul : un booléen compte 1 ou 0, sinon nombre ou null. */
export const nombreDeLigne = (x) => (typeof x === 'boolean' ? (x ? 1 : 0) : nombreOuNull(x));

/** Saisie oui / non : un booléen, ou la valeur par défaut quand rien n'est donné. */
/** Entier strictement positif (valeur facultative d'un paramètre interne) : vrai seulement pour un tel nombre. */
export const entierPositif = (value) => Number.isInteger(value) && value > 0;

export function booleen(field, value, { fallback = false, message = 'Choisissez oui ou non.' } = {}) {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'boolean') fail('VALIDATION', message, { field });
  return value;
}

export function expectedRevisionOf(input) {
  const r = input?.expectedRevision;
  if (!Number.isInteger(r) || r < 1) fail('VALIDATION', 'La version attendue (expectedRevision) est requise.', { field: 'expectedRevision' });
  return r;
}

export function pick(obj, keys) {
  return Object.fromEntries(keys.filter((k) => obj && k in obj).map((k) => [k, obj[k]]));
}

/** Une ligne rendue à qui n'a pas le droit de tout lire : les champs `lisibles` gardent leur valeur, tous les autres sont rendus vides. */
export const masquer = (ligne, lisibles) => ligne && Object.fromEntries(Object.entries(ligne).map(([champ, valeur]) => [champ, lisibles.includes(champ) ? valeur : null]));
