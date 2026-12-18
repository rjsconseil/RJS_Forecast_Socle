/** Connexion commune des interfaces actives. Aucun écran ni catalogue de navigation. */
export { BpmPageContext, BpmRefresh, bpmLoader, type Loader } from '../page-context';
export { BpmDrafts, type DraftHandle } from './drafts';
export { bpmQueryState } from './query-state';
export * from './api.service';
export * from './bilans.models';
export * from './caps.models';
export * from './closing.models';
export * from './flow.models';
export * from './life.models';
export * from './meteo.models';
export * from './models';
export * from './projects.models';

/** Clé de commande rejouable : générée une fois par brouillon (ce n'est pas un ID métier). */
export function newRequestKey(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}
