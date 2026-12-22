import { HttpErrorResponse } from '@angular/common/http';
import type { ApiErrorBody } from './models';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiErrorBody,
  ) {
    super(body.message);
  }
  get isConflict() {
    return this.body.code === 'STALE_VERSION';
  }
  get isNetwork() {
    return this.status === 0 || this.status === 502 || this.status === 503 || this.status === 504;
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof HttpErrorResponse) {
    const body = err.error?.error as ApiErrorBody | undefined;
    if (body?.code) return new ApiError(err.status, body);
    return new ApiError(err.status, {
      code: err.status === 0 ? 'NETWORK' : 'HTTP_' + err.status,
      action: null,
      message: err.status === 0 ? "L'API locale ne répond pas. Vérifier qu'elle est lancée." : `Erreur HTTP ${err.status}.`,
    });
  }
  return new ApiError(0, { code: 'UNKNOWN', action: null, message: String(err) });
}

/** Clé de demande stable, à conserver pour toute nouvelle tentative de la même création. */
export const newRequestKey = (prefix = 'web') => `${prefix}-${crypto.randomUUID()}`;
