import type { MpvEtape } from '../mpv-types';

/**
 * Étape 1 : préparer le cycle (le budget qui revient à chaque cycle).
 */
export const ETAPE_PREPARER: MpvEtape = {
  cle: 'preparer',
  numero: 1,
  label: 'libelle.mpv.preparer',
  role: 'libelle.mpv.preparer.role',
  teinte: 'budget',
  icone: 'budget',
  pages: [
    { slug: 'budget', label: 'libelle.cycles.synthese.budget-recurrent', aide: 'libelle.mpv.preparer.budget.aide', source: 'projet-de-vie/budget-type',
      ecran: () => import('../pages/preparer/mpv-budget.page').then(m => m.MpvBudgetPage) },
  ],
};
