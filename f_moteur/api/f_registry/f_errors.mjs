// MOTEUR DE FINANCEMENT F1 — Refus : un code stable pour les programmes, une phrase pour les personnes, et de quoi l'expliquer.

/** Les codes du moteur, et le statut HTTP qui leur convient. */
export const F_ERROR_STATUS = Object.freeze({
  VALIDATION: 400,
  FORMULA_INVALID: 400,
  CONTEXT_REQUIRED: 401,
  NOT_FOUND: 404,
  STALE_VERSION: 409,
  UNIQUENESS_VIOLATION: 409,
  IDEMPOTENCY_CONFLICT: 409,
  STORAGE_CONFLICT: 409,
  FORBIDDEN: 403,
  FORBIDDEN_BY_RULE: 422,
  REFERENCE_NOT_FOUND: 422,
  READING_MISSING: 500,
  STORAGE_UNAVAILABLE: 503,
  STORAGE_NOT_READY: 503,
});

export class F_EngineError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'F_EngineError';
    this.code = code;
    this.status = F_ERROR_STATUS[code] ?? 500;
    this.details = details;
  }

  toJSON() {
    return { code: this.code, message: this.message, details: this.details };
  }
}
