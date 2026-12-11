import type { MpvEtape } from '../mpv-types';

/**
 * Étape 2 : vivre le cycle (ce qui entre, ce qui sort, les dates à venir).
 * Fichier du lot C. Pour remplacer un écran partagé par sa copie : ajouter `ecran: () => import('../pages/vivre/…')`
 * en gardant `source` et `donnees`.
 */
export const ETAPE_VIVRE: MpvEtape = {
  cle: 'vivre',
  numero: 2,
  label: 'libelle.mpv.vivre',
  role: 'libelle.mpv.vivre.role',
  teinte: 'quotidien',
  icone: 'quotidien',
  pages: [
    // Le registre montre aussi les règlements des projets de la vie : le quotidien porte leur argent.
    { slug: 'mouvements', label: 'libelle.astra.astra-overview.mouvements', aide: 'libelle.mpv.vivre.mouvements.aide', source: 'tableau-de-bord/entrees', donnees: { registerScope: 'life-with-projects' },
      ecran: () => import('../pages/vivre/mpv-mouvements.page').then(m => m.MpvMouvementsPage) },
    { slug: 'calendrier', label: 'libelle.mpv.vivre.calendrier', aide: 'libelle.mpv.vivre.calendrier.aide', source: 'calendrier-budget', donnees: { compactCalendar: true },
      ecran: () => import('../pages/vivre/mpv-calendrier.page').then(m => m.MpvCalendrierPage) },
  ],
};
