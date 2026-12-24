import type { FamilleRubrique } from '../famille-types';

/** Le foyer : où on en est, qui en fait partie, comment il se règle. */
export const RUBRIQUE_FOYER: FamilleRubrique = {
  cle: 'foyer', numero: 1, label: 'libelle.famille.rubrique.foyer', role: 'libelle.famille.rubrique.foyer.role', partie: 'quotidien', teinte: 'astra-quotidien',
  pages: [
    { slug: '', icone: 'maison', label: 'libelle.famille.page.accueil', aide: 'libelle.famille.page.accueil.aide', ecran: () => import('../pages/famille-cockpit.page').then((m) => m.FamilleCockpitPage) },
    { slug: 'membres', icone: 'membres', label: 'libelle.famille.page.membres', aide: 'libelle.famille.page.membres.aide', ecran: () => import('../pages/famille-membres.page').then((m) => m.FamilleMembresPage) },
    { slug: 'calendrier', icone: 'calendrier', label: 'libelle.famille.page.calendrier', aide: 'libelle.famille.page.calendrier.aide', ecran: () => import('../pages/famille-calendrier.page').then((m) => m.FamilleCalendrierPage) },
    { slug: 'conseil', icone: 'famille', label: 'libelle.famille.page.conseil', aide: 'libelle.famille.page.conseil.aide', ecran: () => import('../pages/famille-conseil.page').then((m) => m.FamilleConseilPage) },
    { slug: 'reglages', icone: 'reglages', label: 'libelle.famille.page.reglages', aide: 'libelle.famille.page.reglages.aide', ecran: () => import('../pages/famille-reglages.page').then((m) => m.FamilleReglagesPage) },
  ],
};
