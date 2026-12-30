// 2M1 — REGISTRE (Partie I · Moteur Général) : assemble les organes et branchements, tient les frontières, erreurs et contrôles.
export const _2M_REGISTRY = Object.freeze({
  code: '2M1',
  id: 'registry',
  part: 'general',
  label: { en: 'Registry', fr: 'Registre' },
  purpose: {
    en: 'Assembles the organs and host plugs, enforces boundaries, neutral errors and input validation.',
    fr: 'Assemble les organes et les branchements de l’hôte, tient les frontières, les erreurs neutres et les contrôles.',
  },
  requires: [],
  scripts: { tables: '2m_registry' },
  sockets: {
    '2M_EXT_T_vocabulary': 'merge',
    '2M_EXT_T_messages': 'map',
    '2M_EXT_T_error': 'single',
  },
  messages: {
    'context.missing': { en: 'Missing execution context (scopeId/actorId required).', fr: 'Contexte d’exécution absent (scopeId/actorId requis).' },
    'field.required': { en: 'Field {field} is required.', fr: 'Le champ {field} est obligatoire.' },
    'field.empty': { en: 'Field {field} cannot be empty.', fr: 'Le champ {field} ne peut pas être vide.' },
    'field.length': { en: 'Field {field} exceeds maximum length ({max}).', fr: 'Le champ {field} dépasse la longueur maximale ({max}).' },
    'field.text': { en: 'Field {field} must be a non-empty text.', fr: 'Le champ {field} doit être un texte non vide.' },
    'field.date': { en: 'Field {field} must be a valid calendar date YYYY-MM-DD.', fr: 'Le champ {field} doit être une date civile valide AAAA-MM-JJ.' },
    'field.boolean': { en: 'Field {field} must be a boolean.', fr: 'Le champ {field} doit être un booléen.' },
    'field.yesNo': { en: 'Field {field} must be a boolean.', fr: 'Le champ {field} doit être un booléen.' },
    'field.integer': { en: 'Field {field} must be an integer between {min} and {max}.', fr: 'Le champ {field} doit être un entier entre {min} et {max}.' },
    'field.choice': { en: 'Invalid value for {field}.', fr: 'Valeur invalide pour {field}.' },
    'field.ident': { en: 'Field {field} is not a valid SQL identifier.', fr: 'Le champ {field} n’est pas un identifiant SQL valide.' },
    'field.revision': { en: 'The expected revision (expectedRevision) is required.', fr: 'La révision attendue (expectedRevision) est requise.' },
  },
});
