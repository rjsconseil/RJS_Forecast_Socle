import type { MpvEtape } from '../mpv-types';

/**
 * Étape 3 : mener mes projets (créer et financer les projets de la vie, suivre leurs tâches et leurs règlements).
 * Fichier du lot D. Pour remplacer un écran partagé par sa copie : ajouter `ecran: () => import('../pages/projets/…')`
 * en gardant `source`.
 */
/** La fiche du projet : un seul écran pour ses trois vues (aperçu, budget, tâches), comme dans BPM. */
const fiche = () => import('../pages/projets/mpv-projet.page').then(m => m.MpvProjetPage);

export const ETAPE_PROJETS: MpvEtape = {
  cle: 'projets',
  numero: 3,
  label: 'libelle.mpv.projets',
  role: 'libelle.mpv.projets.role',
  teinte: 'projets',
  icone: 'projets',
  pages: [
    {
      slug: 'projets', label: 'libelle.bpm.life-management.projets-de-la-vie', aide: 'libelle.mpv.projets.projets.aide', source: 'projet-de-vie/projets',
      ecran: () => import('../pages/projets/mpv-projets.page').then(m => m.MpvProjetsPage),
    },
    {
      slug: 'taches', label: 'libelle.site.tasks-board.taches', aide: 'libelle.mpv.projets.taches.aide', source: 'app/taches',
      ecran: () => import('../pages/projets/mpv-taches.page').then(m => m.MpvTachesPage),
    },
    {
      slug: 'reglements', label: 'libelle.astra.astra-reglements.titre', aide: 'libelle.mpv.projets.reglements.aide', source: 'projet-de-vie/projets-finances',
      ecran: () => import('../pages/projets/mpv-reglements.page').then(m => m.MpvReglementsPage),
    },
  ],
  ecrans: [
    { slug: 'projets/:id/budget', parent: 'projets', label: 'libelle.bpm.bpm.screens.budget-du-projet', aide: 'libelle.mpv.projets.budget-du-projet.aide', source: 'app/gestion-projet/:id/budget', ecran: fiche },
    { slug: 'projets/:id/taches', parent: 'projets', label: 'libelle.bpm.project.taches-du-projet', aide: 'libelle.mpv.projets.taches-du-projet.aide', source: 'app/gestion-projet/:id/taches', ecran: fiche },
  ],
  fiches: [
    { slug: 'projets/:id', parent: 'projets', label: 'libelle.bpm.bpm.screens.fiche-du-projet', aide: 'libelle.mpv.projets.fiche-du-projet.aide', source: 'app/gestion-projet/:id', ecran: fiche },
  ],
};
