// F5 — SERVICES (moteur général) : adresses neutres, description du moteur et sondes d'intégrité.
export const F_SERVICES = {
  code: 'F5',
  id: 'services',
  part: 'general',
  label: { en: 'Services', fr: 'Services' },
  purpose: {
    en: 'Offers the actions as neutral routes, describes the engine and checks its integrity.',
    fr: 'Offre les actions par des adresses neutres, décrit le moteur et contrôle son intégrité.',
  },
  requires: ['calculations'],
  levers: {
    F_EXT_L_describe: { method: 'GET', path: '/', label: { en: 'Describe the engine', fr: 'Décrire le moteur' } },
    F_EXT_L_inspect: { method: 'GET', path: '/integrity', label: { en: 'Check the integrity of the data', fr: 'Contrôler l’intégrité des données' } },
  },
  messages: {
    'route.unknown': { en: 'Unknown address: {method} {path}.', fr: 'Adresse inconnue : {method} {path}.' },
  },
};
