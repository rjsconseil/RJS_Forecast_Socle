import type { Route } from '@angular/router';
import { texteDuSite, textesALaLecture } from '../core/textes';
import type { PlanSection } from '../plan/site-plan';
import type { ApplicationDeclaration } from '../platform/application';

export const PROGRAMME_ID = 'programme';
const ACCUEIL = '/programme';
const t = texteDuSite;

const sections = textesALaLecture([{
  id: 'programme-poste',
  acronym: '1',
  label: 'libelle.programme.section',
  intention: 'libelle.programme.intro',
  description: 'libelle.programme.intro',
  tone: 'nav-cyan',
  space: 'bpm-parcours',
  home: 'direct',
  pages: [
    {
      id: 'programme-cockpit',
      label: 'libelle.programme.nav.cockpit',
      link: ACCUEIL,
      symbol: '⌘',
      tone: 'nav-cyan',
      description: 'libelle.programme.intro',
      result: 'libelle.programme.titre',
      exact: true,
    },
    {
      id: 'programme-gouvernance',
      label: 'libelle.programme.nav.gouvernance',
      link: `${ACCUEIL}/gouvernance`,
      symbol: '◫',
      tone: 'nav-cyan',
      description: 'libelle.programme.gouv.onglet.livrables',
      result: 'libelle.programme.nav.gouvernance',
      exact: true,
    },
    {
      id: 'programme-tickets',
      label: 'libelle.programme.nav.tickets',
      link: `${ACCUEIL}/tickets`,
      symbol: '⚑',
      tone: 'nav-cyan',
      description: 'libelle.programme.nav.tickets',
      result: 'libelle.programme.nav.tickets',
      exact: true,
    },
    {
      id: 'programme-kb',
      label: 'libelle.programme.nav.kb',
      link: `${ACCUEIL}/connaissance`,
      symbol: '▤',
      tone: 'nav-cyan',
      description: 'libelle.programme.nav.kb',
      result: 'libelle.programme.nav.kb',
      exact: true,
    },
    {
      id: 'programme-exploitation',
      label: 'libelle.programme.nav.exploitation',
      link: `${ACCUEIL}/exploitation`,
      symbol: '⚙',
      tone: 'nav-cyan',
      description: 'libelle.programme.nav.exploitation',
      result: 'libelle.programme.nav.exploitation',
      exact: true,
    },
    {
      id: 'programme-portail',
      label: 'libelle.programme.nav.portail',
      link: `${ACCUEIL}/portail`,
      symbol: '◈',
      tone: 'nav-cyan',
      description: 'libelle.programme.nav.portail',
      result: 'libelle.programme.nav.portail',
      exact: true,
    },
  ],
}] satisfies PlanSection[]);

const routes: Route[] = [{
  path: ACCUEIL.slice(1),
  title: t('libelle.programme.titre'),
  loadComponent: () => import('./cadre/programme-cadre.page').then((m) => m.ProgrammeCadrePage),
  children: [
    {
      path: '',
      pathMatch: 'full',
      title: t('libelle.programme.nav.cockpit'),
      loadComponent: () => import('./vues/programme-cockpit.page').then((m) => m.ProgrammeCockpitPage),
    },
    {
      path: 'gouvernance',
      title: t('libelle.programme.nav.gouvernance'),
      loadComponent: () => import('./vues/programme-gouvernance.page').then((m) => m.ProgrammeGouvernancePage),
    },
    {
      path: 'tickets',
      title: t('libelle.programme.nav.tickets'),
      loadComponent: () => import('./vues/programme-tickets.page').then((m) => m.ProgrammeTicketsPage),
    },
    {
      path: 'connaissance',
      title: t('libelle.programme.nav.kb'),
      loadComponent: () => import('./vues/programme-kb.page').then((m) => m.ProgrammeKbPage),
    },
    {
      path: 'exploitation',
      title: t('libelle.programme.nav.exploitation'),
      loadComponent: () => import('./vues/programme-exploitation.page').then((m) => m.ProgrammeExploitationPage),
    },
    {
      path: 'portail',
      title: t('libelle.programme.nav.portail'),
      loadComponent: () => import('./vues/programme-portail.page').then((m) => m.ProgrammePortailPage),
    },
  ],
}];

/** Pilotage Programme & Exploitation : application N3 sur le Moteur #2 ("Program" + "Operations"). */
export const PROGRAMME_APPLICATION: ApplicationDeclaration = {
  id: PROGRAMME_ID,
  categorie: 'programme',
  moteur: 'exploitation',
  role: 'specifique',
  presentation: 'forecast',
  menuReglages: 'lien',
  marque: { cle: 'libelle.programme.titre-court', aide: 'libelle.programme.intro' },
  zone: textesALaLecture({
    id: PROGRAMME_ID,
    kind: 'zone',
    numbered: true,
    label: 'libelle.programme.titre-court',
    acronym: 'libelle.programme.sigle',
    eyebrow: 'libelle.programme.surtitre',
    mission: 'libelle.programme.intro',
    home: ACCUEIL,
    band: 'flagship',
    size: 'feature',
    tone: 'nav-cyan',
    module: 'programme',
    sections,
  }),
  routes,
};
