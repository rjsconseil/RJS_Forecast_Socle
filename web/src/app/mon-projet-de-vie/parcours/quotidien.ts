import type { MpvEtape } from '../mpv-types';

/**
 * Page principale : Mon quotidien. Tout le parcours en part et y revient.
 */
export const ETAPE_QUOTIDIEN: MpvEtape = {
  cle: 'quotidien',
  numero: 0,
  label: 'libelle.mpv.quotidien',
  role: 'libelle.mpv.quotidien.role',
  teinte: 'quotidien',
  icone: 'quotidien',
  pages: [
    { slug: '', label: 'libelle.mpv.quotidien.accueil', aide: 'libelle.mpv.quotidien.accueil.aide', ecran: () => import('../pages/quotidien/mpv-quotidien.page').then(m => m.MpvQuotidienPage) },
  ],
  fiches: [
    {
      slug: 'previsions', parent: '', label: 'libelle.mpv.previsions', aide: 'libelle.mpv.previsions.aide', source: 'meteo/previsions',
      ecran: () => import('../pages/quotidien/mpv-previsions.page').then(m => m.MpvPrevisionsPage),
    },
  ],
};
