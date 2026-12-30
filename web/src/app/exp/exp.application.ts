import type { Route } from '@angular/router';
import { texteDuSite, textesALaLecture } from '../core/textes';
import type { PlanSection } from '../plan/site-plan';
import type { ApplicationDeclaration } from '../platform/application';

export const EP_EXP_ID = 'exploitation';
const ACCUEIL = '/exploitation';
const t = texteDuSite;

const sections = textesALaLecture([{
  id: 'exp-suite',
  acronym: '1',
  label: 'libelle.exp.section',
  intention: 'libelle.exp.intro',
  description: 'libelle.exp.intro',
  tone: 'nav-teal',
  space: 'bpm-parcours',
  home: 'direct',
  pages: [
    {
      id: 'exp-inventaire',
      label: 'libelle.exp.nav.inventaire',
      link: ACCUEIL,
      symbol: '◫',
      tone: 'nav-teal',
      description: 'libelle.exp.intro',
      result: 'libelle.exp.titre',
      exact: true,
    },
    {
      id: 'exp-installation',
      label: 'libelle.exp.nav.installation',
      link: `${ACCUEIL}/installation`,
      symbol: '⚙',
      tone: 'nav-teal',
      description: 'libelle.exp.inst.editeur-titre',
      result: 'libelle.exp.nav.installation',
      exact: true,
    },
    {
      id: 'exp-mco',
      label: 'libelle.exp.nav.mco',
      link: `${ACCUEIL}/mco`,
      symbol: '↻',
      tone: 'nav-teal',
      description: 'libelle.exp.mco.nuits-titre',
      result: 'libelle.exp.nav.mco',
      exact: true,
    },
    {
      id: 'exp-incidents',
      label: 'libelle.exp.nav.incidents',
      link: `${ACCUEIL}/incidents`,
      symbol: '⚑',
      tone: 'nav-teal',
      description: 'libelle.exp.inc.runbooks-titre',
      result: 'libelle.exp.nav.incidents',
      exact: true,
    },
    {
      id: 'exp-supervision',
      label: 'libelle.exp.nav.supervision',
      link: `${ACCUEIL}/supervision`,
      symbol: '◉',
      tone: 'nav-teal',
      description: 'libelle.exp.sup.titre',
      result: 'libelle.exp.nav.supervision',
      exact: true,
    },
    {
      id: 'exp-disponibilite',
      label: 'libelle.exp.nav.disponibilite',
      link: `${ACCUEIL}/disponibilite`,
      symbol: '◎',
      tone: 'nav-teal',
      description: 'libelle.exp.dispo.titre',
      result: 'libelle.exp.nav.disponibilite',
      exact: true,
    },
    {
      id: 'exp-performances',
      label: 'libelle.exp.nav.performances',
      link: `${ACCUEIL}/performances`,
      symbol: '⚡',
      tone: 'nav-teal',
      description: 'libelle.exp.perf.titre',
      result: 'libelle.exp.nav.performances',
      exact: true,
    },
    {
      id: 'exp-catalogue-n3',
      label: 'libelle.exp.nav.catalogue-n3',
      link: `${ACCUEIL}/catalogue-n3`,
      symbol: '▤',
      tone: 'nav-teal',
      description: 'libelle.exp.dist.intro',
      result: 'libelle.exp.nav.catalogue-n3',
      exact: true,
    },
  ],
}] satisfies PlanSection[]);

const routes: Route[] = [{
  path: ACCUEIL.slice(1),
  title: t('libelle.exp.titre'),
  loadComponent: () => import('./cadre/exp-cadre.page').then((m) => m.ExpCadrePage),
  children: [
    {
      path: '',
      pathMatch: 'full',
      title: t('libelle.exp.nav.inventaire'),
      loadComponent: () => import('./vues/exp-inventaire.page').then((m) => m.ExpInventairePage),
    },
    {
      path: 'installation',
      title: t('libelle.exp.nav.installation'),
      loadComponent: () => import('./vues/exp-installation.page').then((m) => m.ExpInstallationPage),
    },
    {
      path: 'mco',
      title: t('libelle.exp.nav.mco'),
      loadComponent: () => import('./vues/exp-mco.page').then((m) => m.ExpMcoPage),
    },
    {
      path: 'incidents',
      title: t('libelle.exp.nav.incidents'),
      loadComponent: () => import('./vues/exp-incidents.page').then((m) => m.ExpIncidentsPage),
    },
    {
      path: 'supervision',
      title: t('libelle.exp.nav.supervision'),
      loadComponent: () => import('./vues/exp-supervision.page').then((m) => m.ExpSupervisionPage),
    },
    {
      path: 'disponibilite',
      title: t('libelle.exp.nav.disponibilite'),
      loadComponent: () => import('./vues/exp-disponibilite.page').then((m) => m.ExpDisponibilitePage),
    },
    {
      path: 'performances',
      title: t('libelle.exp.nav.performances'),
      loadComponent: () => import('./vues/exp-performances.page').then((m) => m.ExpPerformancesPage),
    },
    {
      path: 'catalogue-n3',
      title: t('libelle.exp.nav.catalogue-n3'),
      loadComponent: () => import('./vues/exp-catalogue-n3.page').then((m) => m.ExpCatalogueN3Page),
    },
  ],
}];

/** Suite Exploitation : application N3 autonome sur le Moteur #2 (schéma "Operations", route /exploitation). */
export const EP_EXP_APPLICATION: ApplicationDeclaration = {
  id: EP_EXP_ID,
  categorie: 'exploitation',
  moteur: 'exploitation',
  role: 'specifique',
  presentation: 'forecast',
  menuReglages: 'lien',
  marque: { cle: 'libelle.exp.titre-court', aide: 'libelle.exp.intro' },
  zone: textesALaLecture({
    id: EP_EXP_ID,
    kind: 'zone',
    numbered: true,
    label: 'libelle.exp.titre-court',
    acronym: 'libelle.exp.sigle',
    eyebrow: 'libelle.exp.surtitre',
    mission: 'libelle.exp.intro',
    home: ACCUEIL,
    band: 'flagship',
    size: 'feature',
    tone: 'nav-teal',
    module: 'exp',
    sections,
  }),
  routes,
};
