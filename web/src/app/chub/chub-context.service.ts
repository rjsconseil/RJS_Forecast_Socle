import { Injectable, computed, signal } from '@angular/core';

/** Identifiant canonique du CHUB principal (comportement historique sans préfixe). */
export const PRINCIPAL_CHUB_ID = 'principal';
/** Cookie non-HttpOnly reflétant le CHUB actif pour le navigateur. */
export const CHUB_UI_COOKIE = 'rjs_chub_ui';
/** En-tête HTTP de réponse indiquant le CHUB qui a servi la requête. */
export const CHUB_RESPONSE_HEADER = 'x-rjs-chub';
/** Motif canonique d'un identifiant de CHUB (lettre minuscule suivie de 1 à 23 caractères alphanumériques/underscore). */
export const CHUB_ID_PATTERN = /^[a-z][a-z0-9_]{1,23}$/;

/** Vérifie qu'une valeur respecte strictement le motif d'un identifiant de CHUB. */
export function isValidChubId(value: unknown): value is string {
  return typeof value === 'string' && CHUB_ID_PATTERN.test(value);
}

/**
 * Lit l'identifiant du CHUB actif depuis `document.cookie` (ou une chaîne de cookies fournie),
 * validé par `CHUB_ID_PATTERN` avec repli sûr sur `'principal'`.
 */
export function readChubCookie(cookieString?: string): string {
  const raw = cookieString !== undefined
    ? cookieString
    : (typeof document !== 'undefined' ? document.cookie : '');
  if (!raw) return PRINCIPAL_CHUB_ID;
  for (const part of raw.split(';')) {
    const cut = part.indexOf('=');
    if (cut <= 0) continue;
    const name = part.slice(0, cut).trim();
    if (name !== CHUB_UI_COOKIE) continue;
    const rawValue = part.slice(cut + 1).trim();
    let decoded = rawValue;
    try {
      decoded = decodeURIComponent(rawValue);
    } catch {
      return PRINCIPAL_CHUB_ID;
    }
    return isValidChubId(decoded) ? decoded : PRINCIPAL_CHUB_ID;
  }
  return PRINCIPAL_CHUB_ID;
}

/**
 * Contexte CHUB actif dans le navigateur.
 * Initialisé depuis le cookie non-HttpOnly `rjs_chub_ui`, puis synchronisé avec l'en-tête
 * de réponse `x-rjs-chub` des transports CHUB afin de cloisonner les stockages navigateur
 * métier/utilisateur sans casser la rétro-compatibilité du CHUB `'principal'`.
 */
@Injectable({ providedIn: 'root' })
export class ChubContextService {
  private readonly currentChubId = signal<string>(readChubCookie());

  /** Identifiant du CHUB actif dans le navigateur (`'principal'` par défaut). */
  readonly chubId = this.currentChubId.asReadonly();

  /** Vrai lorsque le navigateur opère sur le CHUB principal. */
  readonly isPrincipal = computed(() => this.currentChubId() === PRINCIPAL_CHUB_ID);

  /** Met à jour le CHUB actif si `id` est valide ; ignore toute valeur absente ou invalide. */
  setChubId(id: string | null | undefined): void {
    if (!isValidChubId(id)) return;
    if (this.currentChubId() !== id) {
      this.currentChubId.set(id);
    }
  }

  /**
   * Retourne la clé de stockage cloisonnée pour le CHUB actif :
   * `baseKey` inchangé sur `'principal'`, sinon `chub:<id>:<baseKey>`.
   */
  storageKey(baseKey: string): string {
    const id = this.currentChubId();
    return id === PRINCIPAL_CHUB_ID ? baseKey : `chub:${id}:${baseKey}`;
  }
}
