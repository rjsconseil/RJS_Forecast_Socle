// Catalogue produit des interfaces RJS Forecast stocké dans la table statique `M_interfaces`.
// Identifiants entiers positifs (>= 1) : 1 = BPM-Astra (interface standard par défaut), 2 = Mon projet de vie, 3 = Budget Famille.
export const CHUB_STANDARD_INTERFACE_ID = 1;
export const CHUB_STANDARD_INTERFACE = 'bpm-astra';

export const CHUB_INTERFACES = Object.freeze([
  Object.freeze({
    id: 1,
    code: 'bpm-astra',
    libelle: 'BPM-Astra (interface standard)',
    label: 'BPM-Astra (interface standard)',
    role: 'standard',
    basePath: '/bpm-astra',
    description: 'Interface standard de RJS Forecast, sélectionnée automatiquement par le back-office si aucune interface n’est active.',
    actif: false,
    parametres: Object.freeze({}),
  }),
  Object.freeze({
    id: 2,
    code: 'mon-projet-de-vie',
    libelle: 'Mon projet de vie',
    label: 'Mon projet de vie',
    role: 'specifique',
    basePath: '/mon-projet-de-vie',
    description: 'Interface guidée en parcours autour du quotidien, des projets de la vie, des cycles et du patrimoine.',
    actif: false,
    parametres: Object.freeze({}),
  }),
  Object.freeze({
    id: 3,
    code: 'famille',
    libelle: 'Budget Famille',
    label: 'Budget Famille',
    role: 'specifique',
    basePath: '/famille',
    description: 'Application du foyer : le budget commun, les comptes de chacun, les projets et les décisions prises ensemble.',
    actif: false,
    parametres: Object.freeze({}),
  }),
]);
