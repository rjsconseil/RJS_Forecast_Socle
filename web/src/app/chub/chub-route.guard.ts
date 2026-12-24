import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlMatchResult, UrlSegment } from '@angular/router';
import { ChubInterfaceService } from '../core/chub-interface';

/**
 * Matcher Angular de la porte d'entrée neutre CHUB : capture `/forecast` ainsi que tout sous-chemin
 * sémantique `/forecast/**` (ex. `/forecast/bilans`, `/forecast/projets/:id`).
 */
export function forecastMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (!segments.length || segments[0].path !== 'forecast') return null;
  return { consumed: segments };
}

/**
 * Garde d'interface CHUB : lorsque `chub.verrouillerInterfacesInactives` est activé en administration,
 * tout accès direct à une interface autre que l'interface active est redirigé vers `/forecast`.
 */
export function chubInterfaceGuard(interfaceCode: string): CanActivateFn {
  return () => {
    const chub = inject(ChubInterfaceService);
    if (!chub.verrouillerInterfacesInactives()) return true;
    const active = chub.interfaceCode();
    if (!active || active === interfaceCode) return true;
    return inject(Router).createUrlTree(['/forecast']);
  };
}

/**
 * Garde des vues de test middleware (N2) : lorsque `chub.exposerVuesMiddleware` est désactivé en administration,
 * les routes `/socle/budget`, `/socle/patrimoine`, `/socle/cycle` sont débranchées et redirigent vers `/forecast`.
 */
export const chubMiddlewareGuard: CanActivateFn = () => {
  const chub = inject(ChubInterfaceService);
  if (chub.exposerVuesMiddleware()) return true;
  return inject(Router).createUrlTree(['/forecast']);
};

/** Garde des applications autonomes : fermées en administration (`applications.activerEspacesAutonomes`), leurs adresses mènent à l'accueil. */
export const espacesAutonomesGuard: CanActivateFn = () => inject(ChubInterfaceService).exposerEspacesAutonomes() || inject(Router).createUrlTree(['/modules']);
