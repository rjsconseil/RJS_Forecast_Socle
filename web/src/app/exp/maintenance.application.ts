import type { ApplicationDeclaration } from '../platform/application';
import { defineSuiteApplication, suiteDeclaration } from '../suite-cadre/contrat/suite-application';

/**
 * La fiche de Maintenance, première union de Programme (docs/socle/GENEALOGIE.md) : elle installe, distribue et administre. Ses
 * enfants sont ses outils ; l'adresse de chacun est son prénom dans l'arbre. Administration vit dans le site et se montre ici.
 */
export const MAINTENANCE_SUITE = defineSuiteApplication({
  id: 'maintenance',
  module: 'exp',
  basePath: '/maintenance',
  source: 'suite-maintenance',
  tone: 'nav-teal',
  icon: 'reglages',
  texts: {
    title: 'libelle.exp.union.maintenance-titre',
    shortTitle: 'libelle.exp.famille.maintenance',
    acronym: 'libelle.exp.union.maintenance-sigle',
    eyebrow: 'libelle.exp.union.surtitre',
    mission: 'libelle.exp.famille.maintenance-aide',
  },
  frame: () => import('./cadre/maintenance-cadre.page').then((m) => m.MaintenanceCadrePage),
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
          aliases: ['/exploitation'],
          load: () => import('./vues/exp-inventaire.page').then((m) => m.ExpInventairePage),
        },
        {
          id: 'exp-installation',
          path: 'installation',
          code: 'OUT-MNT-01',
          label: 'libelle.exp.nav.installation',
          help: 'libelle.exp.aide.installation',
          icon: 'projets',
          aliases: ['/exploitation/installation'],
          load: () => import('./vues/exp-installation.page').then((m) => m.ExpInstallationPage),
        },
        {
          id: 'exp-catalogue-n3',
          path: 'catalogue',
          code: 'OUT-MNT-02',
          label: 'libelle.exp.nav.catalogue-n3',
          help: 'libelle.exp.aide.catalogue-n3',
          icon: 'listes',
          aliases: ['/exploitation/catalogue-n3'],
          load: () => import('./vues/exp-catalogue-n3.page').then((m) => m.ExpCatalogueN3Page),
        },
      ],
      linked: [
        { id: 'admin', code: 'OUT-MNT-03', label: 'libelle.commun.administration', help: 'libelle.exp.aide.admin' },
      ],
    },
  ],
});

/** Maintenance Forecast : niveau 3, sur le Moteur #2 (schéma « Operations »). */
export const MAINTENANCE_APPLICATION: ApplicationDeclaration = {
  id: 'maintenance',
  categorie: 'exploitation',
  moteur: 'exploitation',
  role: 'specifique',
  ...suiteDeclaration(MAINTENANCE_SUITE),
};
