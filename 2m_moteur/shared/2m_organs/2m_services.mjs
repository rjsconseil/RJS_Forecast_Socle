// 2M5 — SERVICES (Partie I · Moteur Général) : adressage neutre des leviers (L), introspection et traducteurs optionnels (T, E).
export const _2M_SERVICES = Object.freeze({
  code: '2M5',
  id: 'services',
  part: 'general',
  label: { en: 'Services', fr: 'Services' },
  purpose: {
    en: 'Transport-agnostic lever router, full engine introspection, optional host translators (T) and trace emitter (E).',
    fr: 'Routeur neutre des leviers, introspection complète du moteur, traducteurs hôte optionnels (T) et émetteur de trace (E).',
  },
  requires: ['registry', 'storage', 'objects', 'calculations'],
  sockets: {
    '2M_EXT_T_host': 'single',
    '2M_EXT_T_texts': 'single',
    '2M_EXT_E_trace': 'single',
  },
  levers: {
    '2M_EXT_L_describe': {
      method: 'GET',
      path: '/describe',
      label: { en: 'Describe assembled engine', fr: 'Décrire le moteur assemblé' },
    },
    '2M_EXT_L_inspect': {
      method: 'GET',
      path: '/inspect',
      label: { en: 'Inspect schema integrity and health', fr: 'Inspecter l’intégrité et la santé du schéma' },
    },
  },
  messages: {
    'route.unknown': { en: 'Unknown lever route: {method} {path}.', fr: 'Adresse de levier inconnue : {method} {path}.' },
  },
});
