// F1 — REGISTRE (moteur général) : assemble les organes et les fournisseurs, tient les frontières, les erreurs et les contrôles de saisie.
export const F_REGISTRY = {
  code: 'F1',
  id: 'registry',
  part: 'general',
  label: { en: 'Registry', fr: 'Registre' },
  purpose: {
    en: 'Assembles the organs and the host’s plugs, keeps the borders, the errors and the input checks.',
    fr: 'Assemble les organes et les branchements de l’hôte, tient les frontières, les erreurs et les contrôles de saisie.',
  },
  requires: [],
  scripts: { tables: 'f_registry' },
  // Les mots, les textes, l'écriture des montants et des jours, et les erreurs : l'hôte remplace ce qu'il veut.
  sockets: { F_EXT_T_vocabulary: 'merge', F_EXT_T_messages: 'map', F_EXT_T_format: 'single', F_EXT_T_error: 'single' },
  messages: {
    'context.missing': { en: 'No context: choose a profile.', fr: 'Contexte absent : choisir un user.' },
    'field.required': { en: 'The field {field} is required.', fr: 'Le champ {field} est obligatoire.' },
    'field.text': { en: 'The field {field} must be a text.', fr: 'Le champ {field} doit être un texte.' },
    'field.empty': { en: 'The field {field} cannot be empty.', fr: 'Le champ {field} ne peut pas être vide.' },
    'field.length': { en: 'The field {field} exceeds {max} characters.', fr: 'Le champ {field} dépasse {max} caractères.' },
    'field.date': { en: 'The field {field} must be a valid calendar date YYYY-MM-DD.', fr: 'Le champ {field} doit être une date civile valide AAAA-MM-JJ.' },
    'field.money': { en: 'The field {field} must be an amount in euros.', fr: 'Le champ {field} doit être un montant en euros.' },
    'field.negative': { en: 'The field {field} cannot be negative.', fr: 'Le champ {field} ne peut pas être négatif.' },
    'field.positive': { en: 'The field {field} must be strictly positive.', fr: 'Le champ {field} doit être strictement positif.' },
    'field.decimals': { en: 'The field {field} accepts two decimals at most.', fr: 'Le champ {field} accepte au plus deux décimales.' },
    'field.choice': { en: 'Invalid value for {field}.', fr: 'Valeur invalide pour {field}.' },
    'field.yesNo': { en: 'Choose yes or no.', fr: 'Choisissez oui ou non.' },
    'field.integer': { en: 'The field {field} must be a whole number between {min} and {max}.', fr: 'Le champ {field} doit être un entier entre {min} et {max}.' },
    'field.revision': { en: 'The expected version (expectedRevision) is required.', fr: 'La version attendue (expectedRevision) est requise.' },
  },
};
