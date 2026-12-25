// F3 — OBJETS (moteur général) : identité, révision, états et passages permis, reçus anti-doublon, gardes et suites.
export const F_OBJECTS = {
  code: 'F3',
  id: 'objects',
  part: 'general',
  label: { en: 'Objects', fr: 'Objets' },
  purpose: {
    en: 'Creates and changes objects under control: identity, revision, allowed transitions, guards and hooks.',
    fr: 'Crée et modifie les objets sous contrôle : identité, révision, passages permis, gardes et suites.',
  },
  requires: ['registry', 'storage'],
  // L'hôte y branche son gestionnaire d'objets (F_EXT_C_host) et ses champs en plus (F_EXT_C_schema) ; ses gardes et ses suites
  // (F_EXT_G_*, F_EXT_H_*) portent les noms qu'il veut.
  sockets: { F_EXT_C_host: 'single', F_EXT_C_schema: 'merge' },
  // Ce que toute écriture traverse, quel que soit le genre d'objet et d'où qu'elle vienne.
  guards: {
    F_EXT_G_schema: {
      label: { en: 'Fields and types', fr: 'Champs et types' },
      purpose: { en: 'Refuses an unknown field, a value of the wrong type or a missing mandatory field.', fr: 'Refuse un champ inconnu, une valeur du mauvais type ou un champ obligatoire absent.' },
    },
    F_EXT_G_references: {
      label: { en: 'References', fr: 'Références' },
      purpose: { en: 'Refuses a link to an object that does not exist in the same profile.', fr: 'Refuse un lien vers un objet qui n’existe pas dans le même profil.' },
    },
    F_EXT_G_transitions: {
      label: { en: 'Changes of state', fr: 'Changements d’état' },
      purpose: { en: 'Refuses a change of state that its list does not allow.', fr: 'Refuse un changement d’état que sa liste ne permet pas.' },
    },
  },
  // Sans adresse : les actions des organes l'emploient, il ne s'appelle pas du dehors.
  levers: { F_EXT_L_mutate: { label: { en: 'Create or change one object', fr: 'Créer ou modifier un objet' } } },
  messages: {
    'object.notFound': { en: 'Object not found in this scope.', fr: 'Objet introuvable dans ce périmètre.' },
    'object.stale': { en: 'A more recent version was saved in the meantime.', fr: 'Une version plus récente a été enregistrée entre-temps.' },
    'object.transition': { en: 'Forbidden change of state on {table}.{field}: {from} → {to}.', fr: 'Transition d’état interdite sur {table}.{field} : {from} → {to}.' },
    'object.unknownField': { en: 'Unknown field on {kind}: {field}.', fr: 'Champ inconnu sur {kind} : {field}.' },
    'object.type': { en: 'Invalid value for “{field}” (expected: {expected}).', fr: 'Valeur invalide pour « {field} » (attendu : {expected}).' },
    'object.reference': { en: 'The object referenced by {field} does not exist.', fr: 'L’objet référencé par {field} n’existe pas.' },
    'object.requestKey': { en: 'A stable request key (requestKey) is required for any creation.', fr: 'Une clé de demande stable (requestKey) est requise pour toute création.' },
    'object.requestKeyReused': { en: 'This request key was already used for another content.', fr: 'Cette clé de demande a déjà servi pour un autre contenu.' },
  },
};
