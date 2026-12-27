import type { Route } from '@angular/router';
import { texteDuSite, textesALaLecture } from '../core/textes';
import type { PlanSection } from '../plan/site-plan';
import type { ApplicationDeclaration } from '../platform/application';

export const PROGRAMME_ID = 'programme';
const ACCUEIL = '/programme';
const t = texteDuSite;

const sections = textesALaLecture([
  {
    id: 'programme-cockpit-sec',
    acronym: '1',
    label: 'libelle.programme.etape.cockpit',
    intention: 'libelle.programme.aide.cockpit',
    description: 'libelle.programme.aide.cockpit',
    tone: 'nav-navy',
    space: 'bpm-parcours',
    home: 'direct',
    pages: [
      {
        id: 'programme-cockpit',
        label: 'libelle.programme.nav.cockpit',
        link: ACCUEIL,
        symbol: 'quotidien',
        tone: 'nav-navy',
        description: 'libelle.programme.aide.cockpit',
        result: 'libelle.programme.titre',
        exact: true,
      },
    ],
  },
  {
    id: 'programme-projets-sec',
    acronym: '2',
    label: 'libelle.programme.etape.projets',
    intention: 'libelle.programme.aide.projets',
    description: 'libelle.programme.aide.projets',
    tone: 'nav-teal',
    space: 'bpm-parcours',
    pages: [
      {
        id: 'programme-projets',
        label: 'libelle.programme.nav.projets',
        link: `${ACCUEIL}/projets`,
        symbol: 'projets',
        tone: 'nav-teal',
        description: 'libelle.programme.aide.projets',
        result: 'libelle.programme.nav.projets',
        exact: false,
      },
    ],
  },
  {
    id: 'programme-gouvernance-sec',
    acronym: '3',
    label: 'libelle.programme.etape.gouvernance',
    intention: 'libelle.programme.aide.gouvernance',
    description: 'libelle.programme.aide.gouvernance',
    tone: 'nav-iris',
    space: 'bpm-parcours',
    pages: [
      {
        id: 'programme-gouvernance',
        label: 'libelle.programme.nav.gouvernance',
        link: `${ACCUEIL}/gouvernance`,
        symbol: 'listes',
        tone: 'nav-iris',
        description: 'libelle.programme.aide.gouvernance',
        result: 'libelle.programme.nav.gouvernance',
        exact: true,
      },
    ],
  },
  {
    id: 'programme-operations-sec',
    acronym: '4',
    label: 'libelle.programme.etape.operations',
    intention: 'libelle.programme.aide.operations',
    description: 'libelle.programme.aide.operations',
    tone: 'nav-petrol',
    space: 'bpm-parcours',
    pages: [
      {
        id: 'programme-exploitation',
        label: 'libelle.programme.nav.exploitation',
        link: `${ACCUEIL}/exploitation`,
        symbol: 'cycle',
        tone: 'nav-petrol',
        description: 'libelle.programme.nav.exploitation',
        result: 'libelle.programme.nav.exploitation',
        exact: true,
      },
      {
        id: 'programme-tickets',
        label: 'libelle.programme.nav.tickets',
        link: `${ACCUEIL}/tickets`,
        symbol: 'meteo',
        tone: 'nav-petrol',
        description: 'libelle.programme.nav.tickets',
        result: 'libelle.programme.nav.tickets',
        exact: true,
      },
      {
        id: 'programme-kb',
        label: 'libelle.programme.nav.kb',
        link: `${ACCUEIL}/connaissance`,
        symbol: 'historique',
        tone: 'nav-petrol',
        description: 'libelle.programme.nav.kb',
        result: 'libelle.programme.nav.kb',
        exact: true,
      },
    ],
  },
  {
    id: 'programme-portail-sec',
    acronym: '5',
    label: 'libelle.programme.etape.portail',
    intention: 'libelle.programme.aide.portail',
    description: 'libelle.programme.aide.portail',
    tone: 'nav-cyan',
    space: 'bpm-parcours',
    pages: [
      {
        id: 'programme-portail',
        label: 'libelle.programme.nav.portail',
        link: `${ACCUEIL}/portail`,
        symbol: 'patrimoine',
        tone: 'nav-cyan',
        description: 'libelle.programme.aide.portail',
        result: 'libelle.programme.nav.portail',
        exact: true,
      },
    ],
  },
] satisfies PlanSection[]);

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
      path: 'projets',
      title: t('libelle.programme.nav.projets'),
      loadComponent: () => import('./vues/programme-projets.page').then((m) => m.ProgrammeProjetsPage),
    },
    {
      path: 'projets/:id',
      title: t('libelle.programme.nav.projet-detail'),
      loadComponent: () => import('./vues/programme-projet-detail.page').then((m) => m.ProgrammeProjetDetailPage),
    },
    {
      path: 'gouvernance',
      title: t('libelle.programme.nav.gouvernance'),
      loadComponent: () => import('./vues/programme-gouvernance.page').then((m) => m.ProgrammeGouvernancePage),
    },
    {
      path: 'livrables',
      redirectTo: 'gouvernance',
      pathMatch: 'full',
    },
    {
      path: 'decisions',
      redirectTo: 'gouvernance',
      pathMatch: 'full',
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

/** Pilotage Programme V2 & Exploitation : application N3 sur le Moteur #2 ("Program" + "Operations"). */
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
    tone: 'nav-navy',
    module: 'programme',
    sections,
  }),
  routes,
};
