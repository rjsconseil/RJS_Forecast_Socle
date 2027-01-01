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
    // Les écrans repris de *Mon projet de vie* : un bloc provisoire, à enlever d'un coup avec `gestion/` et `avecGestion`.
    {
      id: 'gestion-famille-quotidien',
      label: 'libelle.mpv.menu.quotidien',
      help: 'libelle.mpv.quotidien.role',
      ops: 'pilotage',
      hue: 'quotidien',
      tools: [
        {
          id: 'gestion-quotidien',
          path: 'gestion',
          label: 'libelle.mpv.quotidien.accueil',
          help: 'libelle.mpv.quotidien.accueil.aide',
          icon: 'quotidien',
          load: ecranRepris,
        },
        {
          id: 'gestion-previsions',
          path: 'gestion/previsions',
          label: 'libelle.mpv.previsions',
          help: 'libelle.mpv.previsions.aide',
          icon: 'meteo',
          under: 'gestion-quotidien',
          load: ecranRepris,
        },
        {
          id: 'gestion-budget',
          path: 'gestion/budget',
          label: 'libelle.cycles.synthese.budget-recurrent',
          help: 'libelle.mpv.preparer.budget.aide',
          icon: 'budget',
          under: 'gestion-quotidien',
          load: ecranRepris,
        },
        {
          id: 'gestion-mouvements',
          path: 'gestion/mouvements',
          label: 'libelle.quotidien.apercu.mouvements',
          help: 'libelle.mpv.vivre.mouvements.aide',
          icon: 'mouvements',
          under: 'gestion-quotidien',
          load: ecranRepris,
        },
        {
          id: 'gestion-patrimoine',
          path: 'gestion/patrimoine',
          label: 'libelle.commun.patrimoine',
          help: 'libelle.patrimoine.situation.ce-que-vos-cycles-ont-construit-constate',
          icon: 'patrimoine',
          load: ecranRepris,
        },
        {
          id: 'gestion-objectif',
          path: 'gestion/objectif',
          label: 'libelle.patrimoine.projection.objectif-et-projection',
          help: 'libelle.mpv.patrimoine.objectif.aide',
          icon: 'objectif',
          under: 'gestion-patrimoine',
          load: ecranRepris,
        },
        {
          id: 'gestion-echeances',
          path: 'gestion/objectif/echeances',
          label: 'libelle.patrimoine.objectifs.objectifs-dates',
          help: 'libelle.mpv.patrimoine.objectifs-dates.aide',
          icon: 'objectifs',
          under: 'gestion-patrimoine',
          load: ecranRepris,
        },
        {
          id: 'gestion-calendrier',
          path: 'gestion/calendrier',
          label: 'libelle.mpv.vivre.calendrier',
          help: 'libelle.mpv.vivre.calendrier.aide',
          icon: 'calendrier',
          load: ecranRepris,
        },
        {
          id: 'gestion-taches',
          path: 'gestion/taches',
          label: 'libelle.site.tasks-board.taches',
          help: 'libelle.mpv.projets.taches.aide',
          icon: 'taches',
          under: 'gestion-calendrier',
          load: ecranRepris,
        },
      ],
    },
    {
      id: 'gestion-famille-projets',
      label: 'libelle.navigation.ecrans.projets-finances',
      help: 'libelle.mpv.projets.role',
      ops: 'pilotage',
      tools: [
        {
          id: 'gestion-projets',
          path: 'gestion/projets',
          label: 'libelle.quotidien.gestion.projets-de-la-vie',
          help: 'libelle.mpv.projets.projets.aide',
          icon: 'projets',
          load: ecranRepris,
          details: [
            { path: 'gestion/projets/:id', label: 'libelle.navigation.ecrans.fiche-du-projet', load: ecranRepris },
            { path: 'gestion/projets/:id/budget', label: 'libelle.navigation.ecrans.budget-du-projet', load: ecranRepris },
            { path: 'gestion/projets/:id/taches', label: 'libelle.projets.fiche.taches-du-projet', load: ecranRepris },
          ],
        },
        {
          id: 'gestion-reglements',
          path: 'gestion/reglements',
          label: 'libelle.projets.reglements.titre',
          help: 'libelle.mpv.projets.reglements.aide',
          icon: 'reglements',
          under: 'gestion-projets',
          load: ecranRepris,
        },
      ],
    },
    {
      id: 'gestion-famille-cycles',
      label: 'libelle.mpv.menu.cycles',
      help: 'libelle.mpv.cloturer.role',
      ops: 'pilotage',
      hue: 'cycles',
      tools: [
        {
          id: 'gestion-cloture',
          path: 'gestion/cloture',
          label: 'libelle.mpv.cloturer.cloture',
          help: 'libelle.mpv.cloturer.cloture.aide',
          icon: 'cloture',
          load: ecranRepris,
        },
        {
          id: 'gestion-cycle-reglages',
          path: 'gestion/cloture/reglages',
          label: 'libelle.mpv.cloturer.reglages-du-cycle',
          help: 'libelle.mpv.cloturer.reglages-du-cycle.aide',
          icon: 'reglages',
          under: 'gestion-cloture',
          load: ecranRepris,
        },
        {
          id: 'gestion-bilans',
          path: 'gestion/bilans',
          label: 'libelle.mpv.cloturer.bilans',
          help: 'libelle.mpv.cloturer.bilans.aide',
          icon: 'bilans',
          under: 'gestion-cloture',
          load: ecranRepris,
        },
      ],
    },
    {
      id: 'programme-famille-reglages',
      label: 'libelle.programme.famille.reglages',
      help: 'libelle.programme.famille.reglages-aide',
      ops: 'plateforme',
      tools: [
        {
          id: 'programme-equipe',
          path: 'equipe',
          label: 'libelle.programme.nav.equipe',
          help: 'libelle.programme.aide.equipe',
          icon: 'membres',
          load: () => import('./vues/programme-equipe.page').then((m) => m.ProgrammeEquipePage),
        },
        {
          id: 'programme-regles',
          path: 'regles',
          label: 'libelle.programme.nav.regles',
          help: 'libelle.programme.aide.regles',
          icon: 'parametres',
          load: () => import('./vues/programme-regles.page').then((m) => m.ProgrammeReglesPage),
        },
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
