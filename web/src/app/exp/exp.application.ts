import type { ApplicationDeclaration } from '../platform/application';
import { defineSuiteApplication, suiteDeclaration } from '../suite-cadre/contrat/suite-application';

export const EP_EXP_ID = 'exploitation';

/**
 * La fiche de la Suite Exploitation : ses trois familles officielles (Maintenance, MCO, Supervision) et leurs outils. Le
 * menu, les onglets, les titres, les adresses et la recherche en sont tirés (docs/socle/POUPEES-RUSSES.md) ; ajouter un
 * écran, c'est ajouter un outil ici. Deux outils officiels vivent ailleurs et se montrent ici sous leur famille (`linked`).
 */
export const EP_EXP_SUITE = defineSuiteApplication({
  id: EP_EXP_ID,
  module: 'exp',
  basePath: '/exploitation',
  source: 'suite-exploitation',
  tone: 'nav-teal',
  icon: 'reglages',
  texts: {
    title: 'libelle.exp.titre',
    shortTitle: 'libelle.exp.titre-court',
    acronym: 'libelle.exp.sigle',
    eyebrow: 'libelle.exp.surtitre',
    mission: 'libelle.exp.intro',
  },
  frame: () => import('./cadre/exp-cadre.page').then((m) => m.ExpCadrePage),
  families: [
    {
      id: 'exp-famille-maintenance',
      label: 'libelle.exp.famille.maintenance',
      help: 'libelle.exp.famille.maintenance-aide',
      ops: 'maintenance',
      tools: [
        {
          id: 'exp-inventaire',
          path: '',
          label: 'libelle.exp.nav.inventaire',
          help: 'libelle.exp.aide.inventaire',
          icon: 'quotidien',
          load: () => import('./vues/exp-inventaire.page').then((m) => m.ExpInventairePage),
        },
        {
          id: 'exp-installation',
          path: 'installation',
          code: 'OUT-MNT-01',
          label: 'libelle.exp.nav.installation',
          help: 'libelle.exp.aide.installation',
          icon: 'projets',
          load: () => import('./vues/exp-installation.page').then((m) => m.ExpInstallationPage),
        },
        {
          id: 'exp-catalogue-n3',
          path: 'catalogue-n3',
          code: 'OUT-MNT-02',
          label: 'libelle.exp.nav.catalogue-n3',
          help: 'libelle.exp.aide.catalogue-n3',
          icon: 'listes',
          load: () => import('./vues/exp-catalogue-n3.page').then((m) => m.ExpCatalogueN3Page),
        },
      ],
      linked: [
        { id: 'admin', code: 'OUT-MNT-03', label: 'libelle.exp.nav.admin', help: 'libelle.exp.aide.admin' },
      ],
    },
    {
      id: 'exp-famille-mco',
      label: 'libelle.exp.famille.mco',
      help: 'libelle.exp.famille.mco-aide',
      ops: 'mco',
      tools: [
        {
          id: 'exp-mco',
          path: 'mco',
          code: 'OUT-MCO-01',
          label: 'libelle.exp.nav.mco',
          help: 'libelle.exp.aide.mco',
          icon: 'cycle',
          load: () => import('./vues/exp-mco.page').then((m) => m.ExpMcoPage),
        },
        {
          id: 'exp-incidents',
          path: 'incidents',
          code: 'OUT-MCO-02',
          label: 'libelle.exp.nav.incidents',
          help: 'libelle.exp.aide.incidents',
          icon: 'meteo',
          load: () => import('./vues/exp-incidents.page').then((m) => m.ExpIncidentsPage),
        },
      ],
      linked: [
        { id: 'programme-exploitation', code: 'OUT-MCO-03', label: 'libelle.exp.nav.ordonnanceur', help: 'libelle.exp.aide.ordonnanceur' },
      ],
    },
    {
      id: 'exp-famille-supervision',
      label: 'libelle.exp.famille.supervision',
      help: 'libelle.exp.famille.supervision-aide',
      ops: 'supervision',
      tools: [
        {
          id: 'exp-supervision',
          path: 'supervision',
          code: 'OUT-SUP-01',
          label: 'libelle.exp.nav.supervision',
          help: 'libelle.exp.aide.supervision',
          icon: 'patrimoine',
          load: () => import('./vues/exp-supervision.page').then((m) => m.ExpSupervisionPage),
        },
        {
          id: 'exp-disponibilite',
          path: 'disponibilite',
          code: 'OUT-SUP-02',
          label: 'libelle.exp.nav.disponibilite',
          help: 'libelle.exp.aide.disponibilite',
          icon: 'historique',
          load: () => import('./vues/exp-disponibilite.page').then((m) => m.ExpDisponibilitePage),
        },
        {
          id: 'exp-performances',
          path: 'performances',
          code: 'OUT-SUP-03',
          label: 'libelle.exp.nav.performances',
          help: 'libelle.exp.aide.performances',
          icon: 'echeance',
          load: () => import('./vues/exp-performances.page').then((m) => m.ExpPerformancesPage),
        },
      ],
    },
  ],
});

/** Suite Exploitation Forecast : application de niveau 3 sur le Moteur #2 (schéma « Operations »). */
export const EP_EXP_APPLICATION: ApplicationDeclaration = {
  id: EP_EXP_ID,
  categorie: 'exploitation',
  moteur: 'exploitation',
  role: 'specifique',
  ...suiteDeclaration(EP_EXP_SUITE),
};
