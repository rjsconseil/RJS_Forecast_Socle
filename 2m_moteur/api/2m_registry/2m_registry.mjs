// MOTEUR 2IAM (2M1) — Registre runtime (Partie I · Général) : vocabulaire, messages, erreurs et validations neutres.
import { _2m_isCalendarDate } from '../../shared/2m_fields.mjs';
import { _2m_isValidSqlIdent } from '../../shared/2m_grammar.mjs';
import { _2M_EngineError } from './2m_errors.mjs';

const _2M_IDENTIFIER_MAX = 120;
const _2m_isAbsent = (value) => value === undefined || value === null || value === '';

function _2m_createChecks(fail) {
  function text(field, value, { required = false, max = 20000 } = {}) {
    if (value === undefined || value === null) return required ? fail('VALIDATION', 'field.required', { field }) : '';
    if (typeof value !== 'string') fail('VALIDATION', 'field.text', { field });
    const kept = required ? value.trim() : value;
    if (required && kept === '') fail('VALIDATION', 'field.empty', { field });
    if (kept.length > max) fail('VALIDATION', 'field.length', { field }, { max });
    return kept;
  }

  return Object.freeze({
    text,
    requiredId: (field, value) => text(field, value, { required: true, max: _2M_IDENTIFIER_MAX }),
    optionalId: (field, value) => (_2m_isAbsent(value) ? null : text(field, value, { required: true, max: _2M_IDENTIFIER_MAX })),
    nonEmptyText: (field, value) => text(field, value, { required: true }),
    integer(field, value, { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER } = {}) {
      const num = Number(value);
      if (!Number.isSafeInteger(num) || num < min || num > max) {
        fail('VALIDATION', 'field.integer', { field, min, max });
      }
      return num;
    },
    revision(value) {
      if (!Number.isSafeInteger(value) || value < 1) fail('VALIDATION', 'field.revision', { field: 'expectedRevision' });
      return value;
    },
    date(field, value, { required = true } = {}) {
      if (_2m_isAbsent(value)) return required ? fail('VALIDATION', 'field.required', { field }) : null;
      if (!_2m_isCalendarDate(value)) fail('VALIDATION', 'field.date', { field, value });
      return value;
    },
    boolean(field, value) {
      if (typeof value !== 'boolean') fail('VALIDATION', 'field.boolean', { field });
      return value;
    },
    yesNo(field, value, { fallback = false, message = 'field.yesNo' } = {}) {
      if (value === undefined || value === null) return fallback;
      if (typeof value !== 'boolean') fail('VALIDATION', message, { field });
      return value;
    },
    choice(field, value, allowed, fallback) {
      if (value === undefined || value === null) {
        return fallback === undefined ? fail('VALIDATION', 'field.required', { field, allowed }) : fallback;
      }
      if (!allowed.includes(value)) fail('VALIDATION', 'field.choice', { field, value, allowed });
      return value;
    },
    sqlIdent(field, value) {
      if (!_2m_isValidSqlIdent(value)) fail('VALIDATION', 'field.ident', { field, value });
      return String(value);
    },
  });
}

export function _2m_mount(_parts, { assembly, clock }) {
  const { vocabulary, messages, plugs, locale } = assembly;
  const errorOf = plugs['2M_EXT_T_error'] ?? ((code, message, details) => new _2M_EngineError(code, message, details));
  const refusal = (code, messageKey, details = {}, values = {}) => errorOf(
    code,
    messages.format(messageKey, { ...details, ...values }),
    details,
  );
  const fail = (...args) => {
    throw refusal(...args);
  };
  return {
    locale,
    vocabulary,
    codeOf: vocabulary.codeOf,
    codesByKey: vocabulary.codesByKey,
    codesIn: vocabulary.codesIn,
    text: messages.format,
    hasMessage: messages.has,
    errorOf,
    refusal,
    fail,
    checks: _2m_createChecks(fail),
    clock,
  };
}
