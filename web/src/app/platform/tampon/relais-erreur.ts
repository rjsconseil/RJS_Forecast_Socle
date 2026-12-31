// Traduction normalisée de la Classe 4f (DiagnosticErreur) au sein de la Zone Tampon — Tome 10 §18.2.
// Isole la Présentation pure des codes machine (`STALE_VERSION`, `OVERRUN_AUTHORIZATION_REQUIRED`, `VALIDATION`…),
// des identifiants de requête (`requestId`) et des structures HTTP brutes, et classe chaque erreur dans l'une des
// 11 familles normées du protocole CHUB.
import { ApiError, toApiError } from '../../core/api-error';
import type { DiagnosticErreur } from './contrats-flux';

/** Les 11 familles d'erreurs normatives de la Zone Tampon (Tome 10 §18.2). */
export type FamilleErreurChub =
  | 'validation'
  | 'authentification'
  | 'introuvable'
  | 'concurrence'
  | 'doublon'
  | 'periode_figee'
  | 'champ_fige'
  | 'autorisation_metier'
  | 'cloture_bloquee'
  | 'indisponibilite'
  | 'interne';

export type ActionErreurChub = 'corriger' | 'reconnecter' | 'recharger' | 'reessayer' | 'autoriser' | 'aucune';

export interface ErreurTraduite {
  readonly diagnostic: DiagnosticErreur;
  readonly messageUtilisateur: string;
  readonly erreursChamps: Readonly<Record<string, string>>;
  readonly conflitVersion: boolean;
  readonly depassementARequerir: boolean;
  readonly famille: FamilleErreurChub;
  readonly conserverBrouillon: boolean;
  readonly actionSuggeree: ActionErreurChub;
}

function classerFamilleErreur(code: string, statutHttp: number | null): {
  famille: FamilleErreurChub;
  conserverBrouillon: boolean;
  actionSuggeree: ActionErreurChub;
} {
  if (code === 'VALIDATION' || code === 'PAYLOAD_TOO_LARGE' || code === 'UNSUPPORTED_MEDIA_TYPE') {
    return { famille: 'validation', conserverBrouillon: true, actionSuggeree: 'corriger' };
  }
  if (code === 'AUTH_REQUIRED' || code === 'AUTH_INVALID' || code === 'CONTEXT_REQUIRED' || statutHttp === 401) {
    return { famille: 'authentification', conserverBrouillon: true, actionSuggeree: 'reconnecter' };
  }
  // Connecté, mais sans ce droit : se reconnecter n'y changerait rien.
  if (code === 'FORBIDDEN' || (statutHttp === 403 && code.startsWith('HTTP_'))) {
    return { famille: 'autorisation_metier', conserverBrouillon: true, actionSuggeree: 'aucune' };
  }
  if (code === 'NOT_FOUND' || code === 'INCOMPATIBLE_REFERENCE' || statutHttp === 404) {
    return { famille: 'introuvable', conserverBrouillon: false, actionSuggeree: 'recharger' };
  }
  if (code === 'STALE_VERSION' || code === 'CLOSING_PREVIEW_STALE' || code === 'CONFLICT' || code === 'PERSISTENCE_CONFLICT') {
    return { famille: 'concurrence', conserverBrouillon: true, actionSuggeree: 'recharger' };
  }
  if (code === 'IDEMPOTENCY_CONFLICT' || code === 'ALREADY_SETTLED' || code === 'UNIQUENESS_VIOLATION') {
    return { famille: 'doublon', conserverBrouillon: false, actionSuggeree: 'recharger' };
  }
  if (code === 'PERIOD_CLOSED' || code === 'CYCLE_IN_CLOSING' || code === 'CYCLE_AWAITING_CLOSURE' || code === 'CYCLE_LOCKED') {
    return { famille: 'periode_figee', conserverBrouillon: true, actionSuggeree: 'aucune' };
  }
  if (code === 'FROZEN_FIELD') {
    return { famille: 'champ_fige', conserverBrouillon: true, actionSuggeree: 'aucune' };
  }
  if (code === 'OVERRUN_AUTHORIZATION_REQUIRED' || code === 'FUTURE_REALIZATION' || code === 'FORBIDDEN_BY_RULE') {
    return {
      famille: 'autorisation_metier',
      conserverBrouillon: true,
      actionSuggeree: code === 'OVERRUN_AUTHORIZATION_REQUIRED' ? 'autoriser' : 'corriger',
    };
  }
  if (code === 'CLOSING_INCOMPLETE' || code === 'CLOSING_INCOHERENT') {
    return { famille: 'cloture_bloquee', conserverBrouillon: true, actionSuggeree: 'corriger' };
  }
  if (
    code === 'NETWORK'
    || code === 'PERSISTENCE_UNAVAILABLE'
    || code === 'TOO_MANY_STREAMS'
    || code === 'HTTP_502'
    || code === 'HTTP_503'
    || code === 'HTTP_504'
    || statutHttp === 0
    || statutHttp === 502
    || statutHttp === 503
    || statutHttp === 504
  ) {
    return { famille: 'indisponibilite', conserverBrouillon: true, actionSuggeree: 'reessayer' };
  }
  return { famille: 'interne', conserverBrouillon: true, actionSuggeree: 'reessayer' };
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
  const classification = classerFamilleErreur(diagnostic.code, diagnostic.statutHttp ?? null);

  return {
    diagnostic,
    messageUtilisateur: diagnostic.message,
    erreursChamps: Object.freeze(erreursChamps),
    conflitVersion: classification.famille === 'concurrence',
    depassementARequerir: diagnostic.code === 'OVERRUN_AUTHORIZATION_REQUIRED',
    ...classification,
  };
}
