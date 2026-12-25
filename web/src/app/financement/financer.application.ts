import type { Route } from '@angular/router';
import { texteDuSite, textesALaLecture } from '../core/textes';
import type { PlanSection } from '../plan/site-plan';
import type { ApplicationDeclaration } from '../platform/application';

export const FINANCER_ID = 'financement';
const ACCUEIL = '/financement';
const t = texteDuSite;

const sections = textesALaLecture([{
  id: 'financer-moteur', acronym: '1', label: 'libelle.financer.section', intention: 'libelle.financer.intro', description: 'libelle.financer.intro',
  tone: 'nav-iris', space: 'bpm-parcours', home: 'direct',
  pages: [{ id: 'financer-accueil', label: 'libelle.financer.titre', link: ACCUEIL, symbol: '◫', tone: 'nav-iris', description: 'libelle.financer.intro', result: 'libelle.financer.titre', exact: true }],
}] satisfies PlanSection[]);

const routes: Route[] = [{
  path: ACCUEIL.slice(1), pathMatch: 'full', title: t('libelle.financer.titre'),
  loadComponent: () => import('./financer.page').then((m) => m.FinancerPage),
}];

/** Financement : l'application de niveau 3 qui présente le moteur de Financement, une seule page. */
export const FINANCER_APPLICATION: ApplicationDeclaration = {
  id: FINANCER_ID,
  role: 'specifique',
  presentation: 'forecast',
  menuReglages: 'lien',
  marque: { cle: 'libelle.financer.titre', aide: 'libelle.financer.intro' },
  zone: textesALaLecture({
    id: FINANCER_ID, kind: 'zone', numbered: true, label: 'libelle.financer.titre', acronym: 'libelle.financer.sigle', eyebrow: 'libelle.financer.surtitre',
    mission: 'libelle.financer.intro', home: ACCUEIL, band: 'flagship', size: 'feature', tone: 'nav-iris', module: 'financer', sections,
  }),
  routes,
};
