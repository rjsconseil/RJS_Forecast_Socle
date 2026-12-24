import type { FamilleRubrique } from '../famille-types';

/** L'argent du cycle : ce qui est prévu, ce qui est réglé, et le point à une date. */
export const RUBRIQUE_ARGENT: FamilleRubrique = {
  cle: 'argent', numero: 2, label: 'libelle.famille.rubrique.argent', role: 'libelle.famille.rubrique.argent.role', partie: 'budget', teinte: 'astra-budget',
  pages: [
    { slug: 'budget', icone: 'budget', label: 'libelle.commun.budget', aide: 'libelle.famille.page.budget.aide', ecran: () => import('../pages/famille-budget.page').then((m) => m.FamilleBudgetPage) },
    { slug: 'plafonds', icone: 'plafonds', label: 'libelle.mpv.quotidien.voir-plafonds', aide: 'libelle.famille.page.plafonds.aide', ecran: () => import('../pages/famille-plafonds.page').then((m) => m.FamillePlafondsPage) },
    { slug: 'mouvements', icone: 'mouvements', label: 'libelle.quotidien.apercu.mouvements', aide: 'libelle.famille.page.mouvements.aide', ecran: () => import('../pages/famille-mouvements.page').then((m) => m.FamilleMouvementsPage) },
    { slug: 'recapitulatif', icone: 'recapitulatif', label: 'libelle.famille.page.recapitulatif', aide: 'libelle.famille.page.recapitulatif.aide', ecran: () => import('../pages/famille-recapitulatif.page').then((m) => m.FamilleRecapitulatifPage) },
  ],
};
