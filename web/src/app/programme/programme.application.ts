import type { ApplicationDeclaration } from '../platform/application';
import { defineSuiteApplication, suiteDeclaration } from '../suite-cadre/contrat/suite-application';
import { avecGestion } from './gestion/gestion.declaration';

export const PROGRAMME_ID = 'programme';

/** L'hôte des écrans repris de *Mon projet de vie* (bloc `gestion/`). */
const ecranRepris = () => import('./gestion/cadre/gestion-hote').then((m) => m.GestionHote);

/**
 * La fiche de Pilotage Programme : ses familles et leurs outils. Le menu, les onglets, les titres, les adresses et la
 * recherche en sont tirés (docs/socle/POUPEES-RUSSES.md) ; ajouter un écran, c'est ajouter un outil ici.
 */
export const PROGRAMME_SUITE = defineSuiteApplication({
  id: PROGRAMME_ID,
  module: 'programme',
  basePath: '/programme',
  source: 'pilotage-programme',
  tone: 'nav-navy',
  icon: 'pilotage',
  texts: {
    title: 'libelle.programme.titre',
    shortTitle: 'libelle.programme.titre-court',
    acronym: 'libelle.programme.sigle',
    eyebrow: 'libelle.programme.surtitre',
    mission: 'libelle.programme.intro',
  },
  frame: () => import('./cadre/programme-cadre.page').then((m) => m.ProgrammeCadrePage),
  families: [
    {
      id: 'programme-famille-pilotage',
      label: 'libelle.programme.famille.pilotage',
      help: 'libelle.programme.famille.pilotage-aide',
      ops: 'pilotage',
      tools: [
        {
          id: 'programme-cockpit',
          path: '',
          label: 'libelle.programme.nav.cockpit',
          help: 'libelle.programme.aide.cockpit',
          icon: 'quotidien',
          load: () => import('./vues/programme-cockpit.page').then((m) => m.ProgrammeCockpitPage),
        },
        {
          id: 'programme-projets',
          path: 'projets',
          label: 'libelle.programme.nav.projets',
          help: 'libelle.programme.aide.projets',
          icon: 'projets',
          load: () => import('./vues/programme-projets.page').then((m) => m.ProgrammeProjetsPage),
          details: [
            {
              path: 'projets/:id',
              label: 'libelle.programme.nav.projet-detail',
              load: () => import('./vues/programme-projet-detail.page').then((m) => m.ProgrammeProjetDetailPage),
            },
          ],
        },
        {
          id: 'programme-gouvernance',
          path: 'gouvernance',
          label: 'libelle.programme.nav.gouvernance',
          help: 'libelle.programme.aide.gouvernance',
          icon: 'listes',
          load: () => import('./vues/programme-gouvernance.page').then((m) => m.ProgrammeGouvernancePage),
          aliases: ['livrables', 'decisions'],
        },
        {
          id: 'programme-portail',
          path: 'portail',
          label: 'libelle.programme.nav.portail',
          help: 'libelle.programme.aide.portail',
          icon: 'patrimoine',
          load: () => import('./vues/programme-portail.page').then((m) => m.ProgrammePortailPage),
        },
      ],
    },
    {
      id: 'programme-famille-operations',
      label: 'libelle.site.budget-test.operations',
      help: 'libelle.programme.famille.operations-aide',
      ops: 'mco',
      tools: [
        {
          id: 'programme-exploitation',
          path: 'exploitation',
          code: 'OUT-MCO-03',
          label: 'libelle.programme.nav.exploitation',
          help: 'libelle.programme.aide.exploitation',
          icon: 'cycle',
          load: () => import('./vues/programme-exploitation.page').then((m) => m.ProgrammeExploitationPage),
        },
      ],
      linked: [
        { id: 'ticketing-file', label: 'libelle.programme.nav.tickets', help: 'libelle.programme.aide.tickets' },
        { id: 'connaissance-espaces', label: 'libelle.programme.nav.kb', help: 'libelle.programme.aide.kb' },
      ],
    },
  ],
});

const declarationProgramme = suiteDeclaration(PROGRAMME_SUITE);

/** Pilotage Programme : application de niveau 3 sur le Moteur #2 (schémas « Program » et « Operations »). */
export const PROGRAMME_APPLICATION: ApplicationDeclaration = avecGestion({
  id: PROGRAMME_ID,
  categorie: 'programme',
  moteur: 'exploitation',
  role: 'specifique',
  ...declarationProgramme,
  routes: declarationProgramme.routes?.map((route, i) => (i === 0
    ? {
      ...route,
      children: [
        ...(route.children ?? []),
        // Anciennes adresses des tickets et de la connaissance, désormais portés par leurs applications sœurs.
        { path: 'tickets', pathMatch: 'full', redirectTo: '/ticketing' },
        { path: 'connaissance', pathMatch: 'full', redirectTo: '/connaissance/articles' },
        { path: 'kb', pathMatch: 'full', redirectTo: '/connaissance/articles' },
      ],
    }
    : route)),
});
