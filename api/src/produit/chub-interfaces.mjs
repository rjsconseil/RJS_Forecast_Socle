// Catalogue produit des interfaces RJS Forecast branchables sur la coquille neutre via CHUB.
// Règle back-office : si aucun réglage n'est configuré en administration, `bpm-astra` est l'interface standard par défaut.
export const CHUB_STANDARD_INTERFACE = 'bpm-astra';

export const CHUB_INTERFACES = Object.freeze([
  Object.freeze({
    id: 'bpm-astra',
    label: 'BPM-Astra (interface standard)',
    role: 'standard',
    basePath: '/bpm-astra',
    description: 'Interface standard de RJS Forecast, sélectionnée automatiquement par le back-office par défaut.',
  }),
  Object.freeze({
    id: 'mon-projet-de-vie',
    label: 'Mon projet de vie',
    role: 'specifique',
    basePath: '/mon-projet-de-vie',
    description: 'Interface guidée en parcours autour du quotidien, des projets de la vie, des cycles et du patrimoine.',
  }),
]);
