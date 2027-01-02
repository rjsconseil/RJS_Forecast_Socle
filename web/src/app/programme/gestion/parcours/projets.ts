import type { MpvEtape } from '../mpv-types';

/**
 * Étape 3 : mener mes projets (créer et financer les projets de la vie, suivre leurs tâches et leurs règlements).
 */
/** La fiche du projet : un seul écran pour ses trois vues (aperçu, budget, tâches), comme dans BPM. */
const fiche = () => import('../pages/projets/mpv-projet.page').then(m => m.MpvProjetPage);

export const ETAPE_PROJETS: MpvEtape = {
  cle: 'projets',
  numero: 3,
  label: 'libelle.navigation.ecrans.projets-finances',
  role: 'libelle.mpv.projets.role',
  teinte: 'projets',
  icone: 'projets',
  pages: [
    {
      slug: 'projets', label: 'libelle.quotidien.gestion.projets-de-la-vie', aide: 'libelle.mpv.projets.projets.aide', source: 'projet-de-vie/projets',
      ecran: () => import('../pages/projets/mpv-projets.page').then(m => m.MpvProjetsPage),
    },
  ],
  ecrans: [
    { slug: 'projets/:id/budget', parent: 'projets', label: 'libelle.navigation.ecrans.budget-du-projet', aide: 'libelle.mpv.projets.budget-du-projet.aide', source: 'app/gestion-projet/:id/budget', ecran: fiche },
    { slug: 'projets/:id/taches', parent: 'projets', label: 'libelle.projets.fiche.taches-du-projet', aide: 'libelle.mpv.projets.taches-du-projet.aide', source: 'app/gestion-projet/:id/taches', ecran: fiche },
  ],
  fiches: [
    {
      slug: 'reglements', parent: 'projets', label: 'libelle.projets.reglements.titre', aide: 'libelle.mpv.projets.reglements.aide', source: 'projet-de-vie/projets-finances',
      ecran: () => import('../pages/projets/mpv-reglements.page').then(m => m.MpvReglementsPage),
    },
    { slug: 'projets/:id', parent: 'projets', label: 'libelle.navigation.ecrans.fiche-du-projet', aide: 'libelle.mpv.projets.fiche-du-projet.aide', source: 'app/gestion-projet/:id', ecran: fiche },
  ],
};
