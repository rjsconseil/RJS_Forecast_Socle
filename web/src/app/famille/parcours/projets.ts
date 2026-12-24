import type { FamilleRubrique } from '../famille-types';

/** Les projets du foyer : leur argent, leurs votes et leur programme. */
export const RUBRIQUE_PROJETS: FamilleRubrique = {
  cle: 'projets', numero: 3, label: 'libelle.site.projects-board.projets', role: 'libelle.famille.rubrique.projets.role', partie: 'projets', teinte: 'astra-projets',
  pages: [
    { slug: 'projets', icone: 'projets', label: 'libelle.site.projects-board.projets', aide: 'libelle.famille.page.projets.aide', ecran: () => import('../pages/famille-projets.page').then((m) => m.FamilleProjetsPage) },
    { slug: 'taches', icone: 'taches', label: 'libelle.famille.page.taches', aide: 'libelle.famille.page.taches.aide', ecran: () => import('../pages/famille-taches.page').then((m) => m.FamilleTachesPage) },
    { slug: 'votes', icone: 'votes', label: 'libelle.famille.page.votes', aide: 'libelle.famille.page.votes.aide', ecran: () => import('../pages/famille-votes.page').then((m) => m.FamilleVotesPage) },
  ],
  fiches: [
    { slug: 'projets/:id', icone: 'projets', parent: 'projets', label: 'libelle.commun.projet', aide: 'libelle.famille.page.projet.aide', ecran: () => import('../pages/famille-projet.page').then((m) => m.FamilleProjetPage) },
  ],
};
