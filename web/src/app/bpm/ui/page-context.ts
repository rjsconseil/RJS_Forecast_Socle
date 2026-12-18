export { BpmPageContext, BpmRefresh, bpmLoader, type Loader } from '../../platform/page-context';

/** Clé de commande rejouable : générée une fois par brouillon (ce n'est pas un ID métier). */
export function newRequestKey(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

/** Clé de période voisine (AAAA-MM). */
export { shiftPeriod } from '../../shared/page-banner.component';
