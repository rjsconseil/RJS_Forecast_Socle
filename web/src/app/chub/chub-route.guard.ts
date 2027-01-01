import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlMatchResult, UrlSegment } from '@angular/router';
import { ChubInterfaceService, Jambe2InterfaceService, PORTE_JAMBE_1, PORTE_JAMBE_2 } from '../core/chub-interface';
import { estDeLaJambe2 } from '../platform/applications';

/**
 * Matcher Angular des portes d'entrée neutres CHUB : capture `/forecast` ainsi que tout sous-chemin
 * sémantique `/forecast/**` (ex. `/forecast/bilans`, `/forecast/projets/:id`), et de même `/forecast-jambe-2`.
 */
export function forecastMatcher(segments: UrlSegment[]): UrlMatchResult | null {
  if (![PORTE_JAMBE_1, PORTE_JAMBE_2].includes(segments[0]?.path)) return null;
  return { consumed: segments };
}

/**
 * Garde d'interface CHUB : lorsque `chub.verrouillerInterfacesInactives` est activé en administration,
 * tout accès direct à une interface autre que l'interface active est redirigé vers `/forecast`.
 * Une application de la Jambe 2 suit le verrou et l'interface active de la Jambe 2, et revient à `/forecast-jambe-2`.
 */
export function chubInterfaceGuard(interfaceCode: string): CanActivateFn {
  return () => {
    const jambe2 = estDeLaJambe2(interfaceCode);
    const chub = inject(jambe2 ? Jambe2InterfaceService : ChubInterfaceService);
    const router = inject(Router);
    const verdict = () => {
      if (!chub.verrouillerInterfacesInactives()) return true;
      const active = chub.interfaceCode();
      if (!active || active === interfaceCode) return true;
      return router.createUrlTree([`/${jambe2 ? PORTE_JAMBE_2 : PORTE_JAMBE_1}`]);
    };
    // Le réglage de la Jambe 1 arrive avec le démarrage du site ; celui de la Jambe 2 se lit à sa première application.
    return jambe2 && !chub.loaded() ? chub.load().then(verdict) : verdict();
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
