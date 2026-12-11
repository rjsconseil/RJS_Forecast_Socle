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
    { slug: 'budget', label: 'libelle.mpv.preparer.budget', aide: 'libelle.mpv.preparer.budget.aide', source: 'projet-de-vie/budget-type' },
    { slug: 'plafonds', label: 'libelle.mpv.preparer.plafonds', aide: 'libelle.mpv.preparer.plafonds.aide', source: 'plafonds' },
  ],
  ecrans: [
    { slug: 'plafonds/postes', parent: 'plafonds', label: 'libelle.mpv.preparer.postes', aide: 'libelle.mpv.preparer.postes.aide', source: 'app/reglages/postes' },
  ],
  fiches: [
    { slug: 'plafonds/:poste', parent: 'plafonds', label: 'libelle.mpv.preparer.detail-du-poste', aide: 'libelle.mpv.preparer.detail-du-poste.aide', source: 'argent/postes/:poste' },
  ],
};
