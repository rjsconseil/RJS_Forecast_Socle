import type { ApplicationDeclaration } from '../platform/application';
import { defineSuiteApplication, suiteDeclaration } from '../suite-cadre/contrat/suite-application';

export const FORGE_ID = 'forge';

/**
 * La fiche de Forge Forecast : ses familles et leurs outils. Le menu, les onglets, les titres, les adresses et la recherche
 * en sont tirés (docs/socle/POUPEES-RUSSES.md) ; ajouter un écran, c'est ajouter un outil ici.
 */
export const FORGE_SUITE = defineSuiteApplication({
  id: FORGE_ID,
  module: 'forge',
  genealogie: 'forge',
  basePath: '/forge',
  source: 'forge-forecast',
  tone: 'nav-navy',
  icon: 'parametres',
  texts: {
    title: 'libelle.forge.titre',
    shortTitle: 'libelle.forge.titre-court',
    acronym: 'libelle.forge.sigle',
    eyebrow: 'libelle.forge.surtitre',
    mission: 'libelle.forge.intro',
  },
  frame: () => import('./cadre/forge-cadre.page').then((m) => m.ForgeCadrePage),
  families: [
    {
      id: 'forge-famille-fabrique',
      label: 'libelle.forge.famille.fabrique',
      help: 'libelle.forge.famille.fabrique-aide',
      ops: 'plateforme',
      tools: [
        {
          id: 'forge-catalogue',
          path: '',
          label: 'libelle.forge.nav.catalogue',
          help: 'libelle.forge.aide.catalogue',
          icon: 'projets',
          load: () => import('./vues/forge-catalogue.page').then((m) => m.ForgeCataloguePage),
        },
        {
          id: 'forge-creer',
          path: 'creer',
          label: 'libelle.forge.nav.creer',
          help: 'libelle.forge.aide.creer',
          icon: 'nouveau',
          load: () => import('./vues/forge-formulaire.page').then((m) => m.ForgeFormulairePage),
          details: [
            {
              path: 'modifier/:code',
              label: 'libelle.forge.nav.modifier',
              load: () => import('./vues/forge-formulaire.page').then((m) => m.ForgeFormulairePage),
            },
          ],
        },
      ],
    },
    {
      id: 'forge-famille-reperes',
      label: 'libelle.forge.famille.reperes',
      help: 'libelle.forge.famille.reperes-aide',
      ops: 'plateforme',
      tools: [
        {
          id: 'forge-manuel',
          path: 'manuel',
          label: 'libelle.forge.nav.manuel',
          help: 'libelle.forge.aide.manuel',
          icon: 'listes',
          load: () => import('./vues/forge-manuel.page').then((m) => m.ForgeManuelPage),
        },
        {
          id: 'forge-logs',
          path: 'journal-2iam',
          label: 'libelle.forge.nav.logs',
          help: 'libelle.forge.aide.logs',
          icon: 'historique',
          load: () => import('./vues/forge-logs.page').then((m) => m.ForgeLogsPage),
        },
        {
          id: 'forge-chub',
          path: 'chub',
          label: 'libelle.forge.nav.chub',
          help: 'libelle.forge.aide.chub',
          icon: 'reglages',
          load: () => import('./vues/forge-chub.page').then((m) => m.ForgeChubPage),
        },
      ],
      linked: [
        { id: 'programme-portail', label: 'libelle.forge.nav.portail', help: 'libelle.forge.aide.portail' },
        { id: 'connaissance-espaces', label: 'libelle.forge.nav.connaissance', help: 'libelle.forge.aide.connaissance' },
      ],
    },
  ],
});

/** Forge Forecast : l'application qui fabrique les applications de niveau 3 et leurs services. */
export const FORGE_APPLICATION: ApplicationDeclaration = {
  id: FORGE_ID,
  categorie: 'exploitation',
  moteur: 'exploitation',
  role: 'specifique',
  ...suiteDeclaration(FORGE_SUITE),
};
