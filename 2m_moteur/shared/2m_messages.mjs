// MOTEUR 2IAM (2M_) — Messages neutres autonomes (Partie I · Général).
// Zéro dépendance à un gestionnaire de textes externe : l'hôte peut brancher optionnellement `2M_EXT_T_messages` ou `2M_EXT_T_rjsfTm`.

export function _2m_localized(entry, locale = 'fr') {
  if (typeof entry === 'string') return entry;
  if (!entry || typeof entry !== 'object') return '';
  return entry[locale] ?? entry.fr ?? entry.en ?? Object.values(entry)[0] ?? '';
}

export function _2m_createMessages(catalogMessages = {}, { overrides = {}, locale = 'fr' } = {}) {
  const dict = {};
  for (const [key, entry] of Object.entries(catalogMessages)) {
    dict[key] = _2m_localized(overrides[key] ?? entry, locale);
  }
  for (const [key, entry] of Object.entries(overrides)) {
    if (!Object.hasOwn(dict, key)) dict[key] = _2m_localized(entry, locale);
  }
  return Object.freeze({
    locale,
    format(key, params = {}) {
      const template = dict[key] ?? key;
      return template.replace(/\{([A-Za-z0-9_]+)\}/g, (all, name) => (
        Object.hasOwn(params, name) ? String(params[name]) : all
      ));
    },
    has(key) {
      return Object.hasOwn(dict, key);
    },
  });
}
