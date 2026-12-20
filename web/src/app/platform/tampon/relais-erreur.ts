// Traduction normalisée de la Classe 4f (DiagnosticErreur) au sein de la Zone Tampon :
// isole la Présentation pure des codes machine (`STALE_VERSION`, `OVERRUN_AUTHORIZATION_REQUIRED`, `VALIDATION`…),
// des identifiants de requête (`requestId`) et des structures HTTP brutes.
import { ApiError, toApiError } from '../../core/api.service';
import type { DiagnosticErreur } from './contrats-flux';

export interface ErreurTraduite {
  readonly diagnostic: DiagnosticErreur;
  readonly messageUtilisateur: string;
  readonly erreursChamps: Readonly<Record<string, string>>;
  readonly conflitVersion: boolean;
  readonly depassementARequerir: boolean;
}

/** Traduit n'importe quelle erreur réseau/API en Classe 4f (`DiagnosticErreur`) + projection neutre pour la vue. */
export function traduireErreurTampon(erreur: unknown): ErreurTraduite {
  const apiErr: ApiError = erreur instanceof ApiError ? erreur : toApiError(erreur);
  const body = apiErr.body;
  const details =
    body?.details && typeof body.details === 'object' && !Array.isArray(body.details)
      ? (body.details as Record<string, unknown>)
      : null;
  const champ = typeof details?.['field'] === 'string' ? details['field'] : null;
  const requestId = typeof details?.['requestId'] === 'string' ? details['requestId'] : null;

  const diagnostic: DiagnosticErreur = {
    code: body?.code || 'UNKNOWN',
    message: body?.message || apiErr.message || 'Une erreur est survenue.',
    champ,
    statutHttp: apiErr.status || null,
    details,
    requestId,
  };

  const erreursChamps: Record<string, string> = {};
  if (champ && diagnostic.message) erreursChamps[champ] = diagnostic.message;

  return {
    diagnostic,
    messageUtilisateur: diagnostic.message,
    erreursChamps: Object.freeze(erreursChamps),
    conflitVersion: diagnostic.code === 'STALE_VERSION' || diagnostic.code === 'CONFLICT',
    depassementARequerir: diagnostic.code === 'OVERRUN_AUTHORIZATION_REQUIRED',
  };
}
