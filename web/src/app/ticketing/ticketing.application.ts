import type { ApplicationDeclaration } from '../platform/application';
import { defineSuiteApplication, suiteDeclaration } from '../suite-cadre/contrat/suite-application';

export const TICKETING_ID = 'ticketing';

/**
 * La fiche de Ticketing Forecast : petite sœur de la fratrie Programme.
 * Elle écoute tous les signalements : tout ticket s'ouvre comme une tâche, se suit jusqu'à sa résolution, mesure son SLA
 * et se capitalise dans la Base de Connaissance.
 */
export const TICKETING_SUITE = defineSuiteApplication({
  id: TICKETING_ID,
  module: 'ticketing',
  genealogie: 'ticketing',
  basePath: '/ticketing',
  source: 'ticketing-forecast',
  tone: 'nav-cyan',
  icon: 'meteo',
  texts: {
    title: 'libelle.ticketing.titre',
    shortTitle: 'libelle.ticketing.titre-court',
    acronym: 'libelle.ticketing.sigle',
    eyebrow: 'libelle.ticketing.surtitre',
    mission: 'libelle.ticketing.intro',
  },
  frame: () => import('./cadre/ticketing-cadre.page').then((m) => m.TicketingCadrePage),
  families: [
    {
      id: 'ticketing-famille-suivi',
      label: 'libelle.ticketing.famille.suivi',
      help: 'libelle.ticketing.famille.suivi-aide',
      ops: 'pilotage',
      tools: [
        {
          id: 'ticketing-file',
          path: '',
          label: 'libelle.ticketing.nav.file',
          help: 'libelle.ticketing.aide.file',
          icon: 'meteo',
          load: () => import('./vues/ticketing-file.page').then((m) => m.TicketingFilePage),
        },
        {
          id: 'ticketing-sla',
          path: 'sla',
          label: 'libelle.ticketing.nav.sla',
          help: 'libelle.ticketing.aide.sla',
          icon: 'historique',
          load: () => import('./vues/ticketing-sla.page').then((m) => m.TicketingSlaPage),
        },
        {
          id: 'ticketing-ecoute',
          path: 'ecoute',
          label: 'libelle.ticketing.nav.ecoute',
          help: 'libelle.ticketing.aide.ecoute',
          icon: 'cycle',
          load: () => import('./vues/ticketing-ecoute.page').then((m) => m.TicketingEcoutePage),
        },
      ],
      linked: [
        { id: 'connaissance-articles', label: 'libelle.ticketing.nav.connaissance', help: 'libelle.ticketing.aide.connaissance' },
        { id: 'exp-incidents', label: 'libelle.ticketing.nav.incidents', help: 'libelle.ticketing.aide.incidents' },
      ],
    },
  ],
});

/** Ticketing Forecast : application autonome de niveau 3 sur le Moteur #2 (schéma « Operations »). */
export const TICKETING_APPLICATION: ApplicationDeclaration = {
  id: TICKETING_ID,
  categorie: 'exploitation',
  moteur: 'exploitation',
  role: 'specifique',
  ...suiteDeclaration(TICKETING_SUITE),
};
