import type { MpvEtape } from '../mpv-types';

/**
 * Étape 5 : faire grandir mon patrimoine (le patrimoine à date, le point d'arrivée visé, les objectifs datés).
 */
export const ETAPE_PATRIMOINE: MpvEtape = {
  cle: 'patrimoine',
  numero: 5,
  label: 'libelle.mpv.patrimoine',
  role: 'libelle.mpv.patrimoine.role',
  teinte: 'patrimoine',
  icone: 'patrimoine',
  pages: [
    {
      slug: 'patrimoine', label: 'libelle.commun.patrimoine', aide: 'libelle.patrimoine.situation.ce-que-vos-cycles-ont-construit-constate', source: 'projet-de-vie/patrimoine',
      ecran: () => import('../pages/patrimoine/mpv-patrimoine.page').then(m => m.MpvPatrimoinePage),
    },
    {
      slug: 'objectif', label: 'libelle.patrimoine.projection.objectif-et-projection', aide: 'libelle.mpv.patrimoine.objectif.aide', source: 'vision/projection',
      ecran: () => import('../pages/patrimoine/mpv-objectif.page').then(m => m.MpvObjectifPage),
      donnees: { projectionBasis: 'savings-goal' },
    },
  ],
  fiches: [
    {
      slug: 'objectif/echeances', parent: 'objectif', label: 'libelle.patrimoine.objectifs.objectifs-dates', aide: 'libelle.mpv.patrimoine.objectifs-dates.aide', source: 'vision',
      ecran: () => import('../pages/patrimoine/mpv-objectifs-dates.page').then(m => m.MpvObjectifsDatesPage),
      donnees: { projectionBasis: 'savings-goal' },
    },
  ],
};
