import type { MpvEtape } from '../mpv-types';

/**
 * Étape 1 : préparer le cycle (le budget qui revient à chaque cycle, les plafonds des postes).
 * Fichier du lot B. Pour remplacer un écran partagé par sa copie : ajouter `ecran: () => import('../pages/preparer/…')`
 * en gardant `source`.
 */
export const ETAPE_PREPARER: MpvEtape = {
  cle: 'preparer',
  numero: 1,
  label: 'libelle.mpv.preparer',
  role: 'libelle.mpv.preparer.role',
  teinte: 'budget',
  icone: 'budget',
  pages: [
    { slug: 'budget', label: 'libelle.bpm.closing-boxes.budget-recurrent', aide: 'libelle.mpv.preparer.budget.aide', source: 'projet-de-vie/budget-type',
      ecran: () => import('../pages/preparer/mpv-budget.page').then(m => m.MpvBudgetPage) },
    { slug: 'plafonds', label: 'libelle.bpm.caps.plafonds', aide: 'libelle.mpv.preparer.plafonds.aide', source: 'plafonds',
      ecran: () => import('../pages/preparer/mpv-plafonds.page').then(m => m.MpvPlafondsPage) },
  ],
  ecrans: [
    { slug: 'plafonds/postes', parent: 'plafonds', label: 'libelle.site.budget-test.postes', aide: 'libelle.mpv.preparer.postes.aide', source: 'app/reglages/postes',
      ecran: () => import('../pages/preparer/mpv-postes.page').then(m => m.MpvPostesPage) },
  ],
  fiches: [
    { slug: 'plafonds/:poste', parent: 'plafonds', label: 'libelle.mpv.preparer.detail-du-poste', aide: 'libelle.mpv.preparer.detail-du-poste.aide', source: 'argent/postes/:poste',
      ecran: () => import('../pages/preparer/mpv-poste.page').then(m => m.MpvPostePage) },
  ],
};
