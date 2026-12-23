import type { FamilleRubrique } from '../famille-types';

/** L'épargne : fermer un cycle, relire les bilans, faire grandir le patrimoine et tenir ses objectifs. */
export const RUBRIQUE_EPARGNE: FamilleRubrique = {
  cle: 'epargne', numero: 4, label: 'libelle.famille.rubrique.epargne', role: 'libelle.famille.rubrique.epargne.role', teinte: 'astra-patrimoine',
  pages: [
    { slug: 'patrimoine', label: 'libelle.bpm.posting-impact.axe-patrimoine', aide: 'libelle.famille.page.patrimoine.aide', ecran: () => import('../pages/famille-patrimoine.page').then((m) => m.FamillePatrimoinePage) },
    { slug: 'objectifs', label: 'libelle.famille.page.objectifs', aide: 'libelle.famille.page.objectifs.aide', ecran: () => import('../pages/famille-objectifs.page').then((m) => m.FamilleObjectifsPage) },
    { slug: 'cloture', label: 'libelle.famille.page.cloture', aide: 'libelle.famille.page.cloture.aide', ecran: () => import('../pages/famille-cloture.page').then((m) => m.FamilleCloturePage) },
    { slug: 'bilans', label: 'libelle.famille.page.bilans', aide: 'libelle.famille.page.bilans.aide', ecran: () => import('../pages/famille-bilans.page').then((m) => m.FamilleBilansPage) },
  ],
};
