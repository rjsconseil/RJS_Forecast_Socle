import type { MpvEtape } from '../mpv-types';

/**
 * Étape 3 : mener mes projets (créer et financer les projets de la vie, suivre leurs tâches et leurs règlements).
 * Fichier du lot D. Pour remplacer un écran partagé par sa copie : ajouter `ecran: () => import('../pages/projets/…')`
 * en gardant `source`.
 */
export const ETAPE_PROJETS: MpvEtape = {
  cle: 'projets',
  numero: 3,
  label: 'libelle.mpv.projets',
  role: 'libelle.mpv.projets.role',
  teinte: 'projets',
  icone: 'projets',
  pages: [
    { slug: 'projets', label: 'libelle.mpv.projets.projets', aide: 'libelle.mpv.projets.projets.aide', source: 'projet-de-vie/projets' },
    { slug: 'taches', label: 'libelle.mpv.projets.taches', aide: 'libelle.mpv.projets.taches.aide', source: 'app/taches' },
    {
      slug: 'reglements', label: 'libelle.mpv.projets.reglements', aide: 'libelle.mpv.projets.reglements.aide', source: 'projet-de-vie/projets-finances',
      ecran: () => import('../pages/projets/mpv-reglements.page').then(m => m.MpvReglementsPage),
    },
  ],
  ecrans: [
    { slug: 'projets/:id/budget', parent: 'projets', label: 'libelle.mpv.projets.budget-du-projet', aide: 'libelle.mpv.projets.budget-du-projet.aide', source: 'app/gestion-projet/:id/budget' },
    { slug: 'projets/:id/taches', parent: 'projets', label: 'libelle.mpv.projets.taches-du-projet', aide: 'libelle.mpv.projets.taches-du-projet.aide', source: 'app/gestion-projet/:id/taches' },
  ],
  fiches: [
    { slug: 'projets/:id', parent: 'projets', label: 'libelle.mpv.projets.fiche-du-projet', aide: 'libelle.mpv.projets.fiche-du-projet.aide', source: 'app/gestion-projet/:id' },
  ],
};
