/** Point d’entrée des écrans autonomes. Les fonctionnalités passent uniquement par grand-noyau. */
import type { SectionKey } from './sections';
export { BpmPageContext, BpmRefresh, bpmLoader } from './page-context';
export type { InscriptionApplication, PageInscrite, ActionInscrite, EspaceInscrit } from './inscription';

/** Liens vers les sections de l'interface standard (Mon projet de vie) sans charger son catalogue d'écrans. */
export const applicationUrl = (slug: string): string => slug ? '/mon-projet-de-vie/' + slug : '/mon-projet-de-vie';
const accueils: Record<SectionKey, string> = {
  quotidien: '', projets: 'projets', budget: 'budget', patrimoine: 'patrimoine', cycles: 'cloture',
};
export const sectionHome = (key: SectionKey): string => applicationUrl(accueils[key]);
