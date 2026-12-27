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
  pages: [{
    id: 'programme-cockpit',
    label: 'libelle.programme.titre-court',
    link: ACCUEIL,
    symbol: '⌘',
    tone: 'nav-cyan',
    description: 'libelle.programme.intro',
    result: 'libelle.programme.titre',
    exact: true,
  }],
}] satisfies PlanSection[]);

const routes: Route[] = [{
  path: ACCUEIL.slice(1),
  pathMatch: 'full',
  title: t('libelle.programme.titre'),
  loadComponent: () => import('./programme.page').then((m) => m.ProgrammePage),
}];

/** Pilotage Programme & Exploitation : application N3 sur le Moteur #2 ("Program" + "Operations"). */
export const PROGRAMME_APPLICATION: ApplicationDeclaration = {
  id: PROGRAMME_ID,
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
