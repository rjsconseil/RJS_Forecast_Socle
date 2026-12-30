// 2M3 — OBJETS (Partie I · Moteur Général) : hôte natif, révision optimiste, transitions, 3 gardes automatiques (G) et suites (H).
export const _2M_OBJECTS = Object.freeze({
  code: '2M3',
  id: 'objects',
  part: 'general',
  label: { en: 'Objects', fr: 'Objets' },
  purpose: {
    en: 'Controls object identity, optimistic revision, allowed transitions, structural guards (G) and post-write hooks (H).',
    fr: 'Encadre identité, révision optimiste, transitions permises, gardes structurelles (G) et suites post-écriture (H).',
  },
  requires: ['registry', 'storage'],
  sockets: {
    '2M_EXT_C_host': 'single',
    '2M_EXT_C_schema': 'merge',
  },
  guards: {
    '2M_EXT_G_schema': {
      label: { en: 'Fields and types', fr: 'Champs et types' },
      purpose: { en: 'Refuses an unknown field, wrong type or missing mandatory field.', fr: 'Refuse un champ inconnu, un mauvais type ou un champ obligatoire absent.' },
    },
    '2M_EXT_G_references': {
      label: { en: 'References', fr: 'Références' },
      purpose: { en: 'Refuses a link to a missing or cross-scope object.', fr: 'Refuse un lien vers un objet inexistant ou d’un autre périmètre.' },
    },
    '2M_EXT_G_transitions': {
      label: { en: 'State transitions', fr: 'Transitions d’état' },
      purpose: { en: 'Refuses a state transition disallowed by its state machine.', fr: 'Refuse une transition d’état interdite par sa machine à états.' },
    },
  },
  levers: {
    '2M_EXT_L_mutate': {
      label: { en: 'Create or mutate one object under control', fr: 'Créer ou modifier un objet sous contrôle' },
    },
  },
  messages: {
    'object.notFound': { en: 'Object {id} not found in {kind}.', fr: 'Objet {id} introuvable dans {kind}.' },
    'object.stale': { en: 'Stale revision on {id} (expected {expectedRevision}, current {currentRevision}).', fr: 'Version obsolète sur {id} (attendu {expectedRevision}, courant {currentRevision}).' },
    'object.invalidTransition': { en: 'Transition {from} -> {to} is not allowed in list {list}.', fr: 'La transition {from} -> {to} est interdite dans la liste {list}.' },
    'object.unknownField': { en: 'Unknown field on {kind}: {field}.', fr: 'Champ inconnu sur {kind} : {field}.' },
    'object.type': { en: 'Invalid value for “{field}” (expected: {expected}).', fr: 'Valeur invalide pour « {field} » (attendu : {expected}).' },
    'object.reference': { en: 'The object referenced by {field} does not exist.', fr: 'L’objet référencé par {field} n’existe pas.' },
    'object.requestKey': { en: 'A stable request key (requestKey, 8..200 chars) is required for creation.', fr: 'Une clé de demande stable (requestKey, 8..200 car.) est requise pour toute création.' },
    'object.requestKeyReused': { en: 'Request key {requestKey} was already used for another payload.', fr: 'Cette clé de demande {requestKey} a déjà servi pour un autre contenu.' },
  },
});
