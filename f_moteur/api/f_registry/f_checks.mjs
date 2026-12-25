// MOTEUR DE FINANCEMENT F1 — Contrôles de saisie : chacun rend la valeur prête à ranger, ou refuse en nommant le champ.
import { f_isCalendarDate } from '../../shared/f_fields.mjs';

const F_IDENTIFIER_MAX = 120;
const F_AMOUNT_MAX = 1e12;

const f_isAbsent = (value) => value === undefined || value === null || value === '';

/** @param {(code: string, message: string, details?: object, values?: object) => never} fail */
export function f_createChecks(fail) {
  const refuse = (message, field, more = {}) => fail('VALIDATION', message, { field, ...more });

  function text(field, value, { required = false, max = 20000 } = {}) {
    if (value === undefined || value === null) return required ? refuse('field.required', field) : '';
    if (typeof value !== 'string') refuse('field.text', field);
    const kept = required ? value.trim() : value;
    if (required && kept === '') refuse('field.empty', field);
    if (kept.length > max) fail('VALIDATION', 'field.length', { field }, { max });
    return kept;
  }

  return {
    text,
    requiredId: (field, value) => text(field, value, { required: true, max: F_IDENTIFIER_MAX }),
    optionalId: (field, value) => (f_isAbsent(value) ? null : text(field, value, { required: true, max: F_IDENTIFIER_MAX })),

    date(field, value, { required = false } = {}) {
      if (f_isAbsent(value)) return required ? refuse('field.required', field) : null;
      if (!f_isCalendarDate(value)) refuse('field.date', field, { value });
      return value;
    },

    /** Montant saisi dans l'unité monétaire → centimes entiers. Une valeur absente reste inconnue, jamais zéro. */
    money(field, value, { nullable = false, positive = false } = {}) {
      if (f_isAbsent(value)) return nullable ? null : refuse('field.required', field);
      if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > F_AMOUNT_MAX) refuse('field.money', field);
      if (value < 0) refuse('field.negative', field);
      if (positive && value === 0) refuse('field.positive', field);
      const cents = Math.round(value * 100);
      if (Math.abs(cents - value * 100) > 1e-6) refuse('field.decimals', field);
      return cents;
    },

    /** Une valeur parmi `allowed` ; sans `fallback`, elle est obligatoire. */
    choice(field, value, allowed, fallback) {
      if (value === undefined || value === null) return fallback === undefined ? refuse('field.required', field, { allowed }) : fallback;
      if (!allowed.includes(value)) refuse('field.choice', field, { allowed });
      return value;
    },

    yesNo(field, value, { fallback = false, message = 'field.yesNo' } = {}) {
      if (value === undefined || value === null) return fallback;
      if (typeof value !== 'boolean') refuse(message, field);
      return value;
    },

    integer(field, value, { min = 1, max = 600 } = {}) {
      if (!Number.isInteger(value) || value < min || value > max) fail('VALIDATION', 'field.integer', { field, min, max });
      return value;
    },

    revision(value) {
      if (!Number.isInteger(value) || value < 1) refuse('field.revision', 'expectedRevision');
      return value;
    },
  };
}
