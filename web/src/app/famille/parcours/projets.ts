import type { FamilleRubrique } from '../famille-types';

/** Les projets du foyer : leur argent, leurs votes et leur programme. */
export const RUBRIQUE_PROJETS: FamilleRubrique = {
  cle: 'projets', numero: 3, label: 'libelle.site.projects-board.projets', role: 'libelle.famille.rubrique.projets.role', teinte: 'astra-projets',
  pages: [
    { slug: 'projets', label: 'libelle.site.projects-board.projets', aide: 'libelle.famille.page.projets.aide', ecran: () => import('../pages/famille-projets.page').then((m) => m.FamilleProjetsPage) },
  ],
  fiches: [
    { slug: 'projets/:id', parent: 'projets', label: 'libelle.commun.projet', aide: 'libelle.famille.page.projet.aide', ecran: () => import('../pages/famille-projet.page').then((m) => m.FamilleProjetPage) },
  ],
};
