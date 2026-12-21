// Déclaration des interfaces Angular RJS Forecast pour le scanner moteur `m_carte_reglages.mjs` (D1).
import { m_enregistrerSourcesCarte } from '../moteur/m_services/m_introspection/m_carte_reglages.mjs';

m_enregistrerSourcesCarte({
  basePrincipale: '/bpm-astra',
  fichierParties: 'astra/astra-parts.ts',
  parcoursInterfaces: [
    { base: '/mon-projet-de-vie', section: 'mon-projet-de-vie', parcours: 'mon-projet-de-vie/parcours' },
  ],
  fichierReglages: 'platform/reglage-du-site.ts',
});
