import type { MpvEtape } from '../mpv-types';

/**
 * Étape 4 : clôturer le cycle (valider le cycle, verser son résultat au patrimoine, relire les bilans).
 * Fichier du lot E. Pour remplacer un écran partagé par sa copie : ajouter `ecran: () => import('../pages/cloturer/…')`
 * en gardant `source`.
 */
export const ETAPE_CLOTURER: MpvEtape = {
  cle: 'cloturer',
  numero: 4,
  label: 'libelle.mpv.cloturer',
  role: 'libelle.mpv.cloturer.role',
  teinte: 'cycles',
  icone: 'cycle',
  pages: [
    { slug: 'cloture', label: 'libelle.mpv.cloturer.cloture', aide: 'libelle.mpv.cloturer.cloture.aide', source: 'projet-de-vie/cloture' },
    { slug: 'bilans', label: 'libelle.mpv.cloturer.bilans', aide: 'libelle.mpv.cloturer.bilans.aide', source: 'projet-de-vie/bilans' },
  ],
  ecrans: [
    { slug: 'cloture/reglages', parent: 'cloture', label: 'libelle.mpv.cloturer.reglages-du-cycle', aide: 'libelle.mpv.cloturer.reglages-du-cycle.aide', source: 'app/reglages/cycle' },
  ],
};
