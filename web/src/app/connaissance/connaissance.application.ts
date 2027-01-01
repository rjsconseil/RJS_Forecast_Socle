import type { ApplicationDeclaration } from '../platform/application';
import { defineSuiteApplication, suiteDeclaration } from '../suite-cadre/contrat/suite-application';

export const CONNAISSANCE_ID = 'connaissance';

/**
 * La fiche de Connaissance Forecast : petite sœur de la fratrie Programme.
 * Elle organise la base de connaissance en petits sites (espaces wiki), avec lecture à la demande (`onDemand`),
 * historique des révisions, comparaison LCS et recherche plein texte PostgreSQL 17.
 */
export const CONNAISSANCE_SUITE = defineSuiteApplication({
  id: CONNAISSANCE_ID,
  module: 'connaissance',
  genealogie: 'connaissance',
  basePath: '/connaissance',
  source: 'connaissance-forecast',
  tone: 'nav-navy',
  icon: 'historique',
  texts: {
    title: 'libelle.connaissance.titre',
    shortTitle: 'libelle.connaissance.titre-court',
    acronym: 'libelle.connaissance.sigle',
    eyebrow: 'libelle.connaissance.surtitre',
    mission: 'libelle.connaissance.intro',
  },
  frame: () => import('./cadre/connaissance-cadre.page').then((m) => m.ConnaissanceCadrePage),
  families: [
    {
      id: 'connaissance-famille-wiki',
      label: 'libelle.connaissance.famille.wiki',
      help: 'libelle.connaissance.famille.wiki-aide',
      ops: 'pilotage',
      tools: [
        {
          id: 'connaissance-espaces',
          path: '',
          label: 'libelle.connaissance.nav.espaces',
          help: 'libelle.connaissance.aide.espaces',
          icon: 'patrimoine',
          load: () => import('./vues/connaissance-espaces.page').then((m) => m.ConnaissanceEspacesPage),
          details: [
            {
              path: 'espaces/:id',
              label: 'libelle.connaissance.nav.espace-detail',
              load: () => import('./vues/connaissance-espace-detail.page').then((m) => m.ConnaissanceEspaceDetailPage),
            },
          ],
        },
        {
          id: 'connaissance-articles',
          path: 'articles',
          label: 'libelle.connaissance.nav.articles',
          help: 'libelle.connaissance.aide.articles',
          icon: 'historique',
          load: () => import('./vues/connaissance-articles.page').then((m) => m.ConnaissanceArticlesPage),
          aliases: ['kb'],
        },
      ],
      linked: [
        { id: 'ticketing-file', label: 'libelle.connaissance.nav.tickets', help: 'libelle.connaissance.aide.tickets' },
      ],
    },
  ],
});

/** Connaissance Forecast : application autonome de niveau 3 sur le Moteur #2 (schéma « Program »). */
export const CONNAISSANCE_APPLICATION: ApplicationDeclaration = {
  id: CONNAISSANCE_ID,
  categorie: 'exploitation',
  moteur: 'exploitation',
  role: 'specifique',
  ...suiteDeclaration(CONNAISSANCE_SUITE),
};
