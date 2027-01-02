import type { ApplicationDeclaration } from '../platform/application';
import { defineSuiteApplication, suiteDeclaration } from '../suite-cadre/contrat/suite-application';

/**
 * La fiche de MCO, deuxième union de Programme (docs/socle/GENEALOGIE.md) : elle garde le site en état de marche. Ses enfants sont
 * ses outils ; l'adresse de chacun est son prénom dans l'arbre. Ordonnanceur vit chez son père, Programme, et se montre ici.
 */
export const MCO_SUITE = defineSuiteApplication({
  id: 'mco',
  module: 'exp',
  basePath: '/mco',
  source: 'suite-mco',
  tone: 'nav-teal',
  icon: 'cycle',
  texts: {
    title: 'libelle.exp.union.mco-titre',
    shortTitle: 'libelle.exp.famille.mco',
    acronym: 'libelle.exp.famille.mco',
    eyebrow: 'libelle.exp.union.surtitre',
    mission: 'libelle.exp.famille.mco-aide',
  },
  frame: () => import('./cadre/mco-cadre.page').then((m) => m.McoCadrePage),
  families: [
    {
      id: 'exp-famille-mco',
      label: 'libelle.exp.famille.mco',
      help: 'libelle.exp.famille.mco-aide',
      ops: 'mco',
      tools: [
        {
          id: 'mco-accueil',
          path: '',
          label: 'libelle.exp.nav.mco-accueil',
          help: 'libelle.exp.aide.mco-accueil',
          icon: 'quotidien',
          load: () => import('./vues/mco-accueil.page').then((m) => m.McoAccueilPage),
        },
        {
          id: 'exp-mco',
          path: 'sauvegarde',
          code: 'OUT-MCO-01',
          label: 'libelle.astra.etat-du-site.sauvegarde',
          help: 'libelle.exp.aide.mco',
          icon: 'cycle',
          aliases: ['/exploitation/mco'],
          load: () => import('./vues/exp-mco.page').then((m) => m.ExpMcoPage),
        },
        {
          id: 'exp-incidents',
          path: 'incidents',
          code: 'OUT-MCO-02',
          label: 'libelle.exp.nav.incidents',
          help: 'libelle.exp.aide.incidents',
          icon: 'meteo',
          aliases: ['/exploitation/incidents'],
          load: () => import('./vues/exp-incidents.page').then((m) => m.ExpIncidentsPage),
        },
      ],
      linked: [
        { id: 'programme-exploitation', code: 'OUT-MCO-03', label: 'libelle.exp.nav.ordonnanceur', help: 'libelle.exp.aide.ordonnanceur' },
      ],
    },
  ],
});

/** MCO Forecast : niveau 3, sur le Moteur #2 (schéma « Operations »). */
export const MCO_APPLICATION: ApplicationDeclaration = {
  id: 'mco',
  categorie: 'exploitation',
  moteur: 'exploitation',
  role: 'specifique',
  ...suiteDeclaration(MCO_SUITE),
};
