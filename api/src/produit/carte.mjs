// Déclaration des interfaces Angular RJS Forecast pour le scanner moteur `m_carte_reglages.mjs` (D1).
import { CHUB_INTERFACES, CHUB_STANDARD_INTERFACE_ID } from './chub-interfaces.mjs';
import { m_enregistrerSourcesCarte } from '../moteur/m_services/m_introspection/m_carte_reglages.mjs';

m_enregistrerSourcesCarte({
  basePrincipale: CHUB_INTERFACES.find((i) => i.id === CHUB_STANDARD_INTERFACE_ID).basePath,
  fichierParties: null,
  // Chaque interface à parcours range ses pages dans `web/src/app/<code>/parcours/` : rien à ajouter ici.
  parcoursInterfaces: CHUB_INTERFACES
    .map((i) => ({ base: i.basePath, section: i.code, parcours: `${i.code}/parcours` })),
  fichierReglages: 'platform/reglage-du-site.ts',
});
