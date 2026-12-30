import type { Route } from '@angular/router';
import { texteDuSite, textesALaLecture } from '../core/textes';
import type { PlanSection } from '../plan/site-plan';
import type { ApplicationDeclaration } from '../platform/application';

export const FORGE_ID = 'forge';
const ACCUEIL = '/forge';
const t = texteDuSite;

const sections = textesALaLecture([{
  id: 'forge-atelier',
  acronym: '1',
  label: 'libelle.forge.section',
  intention: 'libelle.forge.intro',
  description: 'libelle.forge.intro',
  tone: 'nav-iris',
  space: 'bpm-parcours',
  home: 'direct',
  pages: [
    {
      id: 'forge-catalogue',
      label: 'libelle.forge.nav.catalogue',
      link: ACCUEIL,
      symbol: 'projets',
      tone: 'nav-iris',
      description: 'libelle.forge.aide.catalogue',
      result: 'libelle.forge.titre',
      exact: true,
    },
    {
      id: 'forge-creer',
      label: 'libelle.forge.nav.creer',
      link: `${ACCUEIL}/creer`,
      symbol: 'listes',
      tone: 'nav-iris',
      description: 'libelle.forge.aide.creer',
      result: 'libelle.forge.nav.creer',
      exact: false,
    },
    {
      id: 'forge-manuel',
      label: 'libelle.forge.nav.manuel',
      link: `${ACCUEIL}/manuel`,
      symbol: 'historique',
      tone: 'nav-iris',
      description: 'libelle.forge.aide.manuel',
      result: 'libelle.forge.nav.manuel',
      exact: true,
    },
    {
      id: 'forge-chub',
      label: 'libelle.forge.nav.chub',
      link: `${ACCUEIL}/chub`,
      symbol: 'equilibre',
      tone: 'nav-iris',
      description: 'libelle.forge.aide.chub',
      result: 'libelle.forge.nav.chub',
      exact: true,
    },
    {
      id: 'forge-logs',
      label: 'libelle.forge.nav.logs',
      link: `${ACCUEIL}/journal-2iam`,
      symbol: 'cycle',
      tone: 'nav-iris',
      description: 'libelle.forge.aide.logs',
      result: 'libelle.forge.nav.logs',
      exact: true,
    },
  ],
}] satisfies PlanSection[]);

const routes: Route[] = [{
  path: ACCUEIL.slice(1),
  title: t('libelle.forge.titre'),
  loadComponent: () => import('./cadre/forge-cadre.page').then((m) => m.ForgeCadrePage),
  children: [
    {
      path: '',
      pathMatch: 'full',
      title: t('libelle.forge.nav.catalogue'),
      loadComponent: () => import('./vues/forge-catalogue.page').then((m) => m.ForgeCataloguePage),
    },
    {
      path: 'creer',
      title: t('libelle.forge.nav.creer'),
      loadComponent: () => import('./vues/forge-formulaire.page').then((m) => m.ForgeFormulairePage),
    },
    {
      path: 'modifier/:code',
      title: t('libelle.forge.nav.creer'),
      loadComponent: () => import('./vues/forge-formulaire.page').then((m) => m.ForgeFormulairePage),
    },
    {
      path: 'manuel',
      title: t('libelle.forge.nav.manuel'),
      loadComponent: () => import('./vues/forge-manuel.page').then((m) => m.ForgeManuelPage),
    },
    {
      path: 'chub',
      title: t('libelle.forge.nav.chub'),
      loadComponent: () => import('./vues/forge-chub.page').then((m) => m.ForgeChubPage),
    },
    {
      path: 'journal-2iam',
      title: t('libelle.forge.nav.logs'),
      loadComponent: () => import('./vues/forge-logs.page').then((m) => m.ForgeLogsPage),
    },
  ],
}];

/** Forge Forecast V1 : unique application N3 d'ingénierie sur Jambe 2 (route /forge). */
export const FORGE_APPLICATION: ApplicationDeclaration = {
  id: FORGE_ID,
  categorie: 'exploitation',
  moteur: 'exploitation',
  role: 'specifique',
  presentation: 'forecast',
  menuReglages: 'lien',
  marque: { cle: 'libelle.forge.titre-court', aide: 'libelle.forge.intro' },
  zone: textesALaLecture({
    id: FORGE_ID,
    kind: 'zone',
    numbered: true,
    label: 'libelle.forge.titre-court',
    acronym: 'libelle.forge.sigle',
    eyebrow: 'libelle.forge.surtitre',
    mission: 'libelle.forge.intro',
    home: ACCUEIL,
    band: 'flagship',
    size: 'feature',
    tone: 'nav-iris',
    module: 'forge',
    sections,
  }),
  routes,
};
