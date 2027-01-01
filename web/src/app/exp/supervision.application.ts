import type { ApplicationDeclaration } from '../platform/application';
import { defineSuiteApplication, suiteDeclaration } from '../suite-cadre/contrat/suite-application';

/**
 * La fiche de Supervision, troisième union de Programme (docs/socle/GENEALOGIE.md) : elle regarde le site vivre et prévient. Ses
 * enfants sont ses outils ; l'adresse de chacun est son prénom dans l'arbre.
 */
export const SUPERVISION_SUITE = defineSuiteApplication({
  id: 'supervision',
  module: 'exp',
  basePath: '/supervision',
  source: 'suite-supervision',
  tone: 'nav-teal',
  icon: 'patrimoine',
  texts: {
    title: 'libelle.exp.union.supervision-titre',
    shortTitle: 'libelle.exp.famille.supervision',
    acronym: 'libelle.exp.union.supervision-sigle',
    eyebrow: 'libelle.exp.union.surtitre',
    mission: 'libelle.exp.famille.supervision-aide',
  },
  frame: () => import('./cadre/supervision-cadre.page').then((m) => m.SupervisionCadrePage),
  families: [
    {
      id: 'exp-famille-supervision',
      label: 'libelle.exp.famille.supervision',
      help: 'libelle.exp.famille.supervision-aide',
      ops: 'supervision',
      tools: [
        {
          id: 'supervision-accueil',
          path: '',
          label: 'libelle.exp.nav.supervision-accueil',
          help: 'libelle.exp.aide.supervision-accueil',
          icon: 'quotidien',
          load: () => import('./vues/supervision-accueil.page').then((m) => m.SupervisionAccueilPage),
        },
        {
          id: 'exp-supervision',
          path: 'alertes',
          code: 'OUT-SUP-01',
          label: 'libelle.exp.nav.supervision',
          help: 'libelle.exp.aide.supervision',
          icon: 'patrimoine',
          aliases: ['/exploitation/supervision'],
          load: () => import('./vues/exp-supervision.page').then((m) => m.ExpSupervisionPage),
        },
        {
          id: 'exp-disponibilite',
          path: 'disponibilite',
          code: 'OUT-SUP-02',
          label: 'libelle.exp.nav.disponibilite',
          help: 'libelle.exp.aide.disponibilite',
          icon: 'historique',
          aliases: ['/exploitation/disponibilite'],
          load: () => import('./vues/exp-disponibilite.page').then((m) => m.ExpDisponibilitePage),
        },
        {
          id: 'exp-performances',
          path: 'performances',
          code: 'OUT-SUP-03',
          label: 'libelle.exp.nav.performances',
          help: 'libelle.exp.aide.performances',
          icon: 'echeance',
          aliases: ['/exploitation/performances'],
          load: () => import('./vues/exp-performances.page').then((m) => m.ExpPerformancesPage),
        },
      ],
    },
  ],
});

/** Supervision Forecast : niveau 3, sur le Moteur #2 (schéma « Operations »). */
export const SUPERVISION_APPLICATION: ApplicationDeclaration = {
  id: 'supervision',
  categorie: 'exploitation',
  moteur: 'exploitation',
  role: 'specifique',
  ...suiteDeclaration(SUPERVISION_SUITE),
};
