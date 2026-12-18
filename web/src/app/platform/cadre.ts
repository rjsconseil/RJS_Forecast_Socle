/** Point d’entrée des écrans autonomes. Les fonctionnalités passent uniquement par grand-noyau. */
import type { SectionKey } from './sections';
export { BpmPageContext, BpmRefresh, bpmLoader } from './page-context';
export type { InscriptionApplication, PageInscrite, ActionInscrite, EspaceInscrit } from './inscription';

/** Conserve les liens publiés de l’hôte historique sans charger son catalogue d’écrans. */
export const applicationUrl = (slug: string): string => slug ? '/bpm-astra/' + slug : '/bpm-astra';
const accueils: Record<SectionKey, string> = {
  quotidien: '', projets: 'projets', budget: 'budget', patrimoine: 'patrimoine', cycles: 'cloture',
};
export const sectionHome = (key: SectionKey): string => applicationUrl(accueils[key]);
