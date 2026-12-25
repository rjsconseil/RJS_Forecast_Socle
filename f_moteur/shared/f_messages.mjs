// MOTEUR DE FINANCEMENT — Messages : un texte par clé et par langue, valeurs entre accolades (`{label}`).
// Le moteur ne porte aucune phrase dans son code : il cite une clé, l'hôte choisit la langue ou remplace le texte.

const F_PLACEHOLDER = /\{([A-Za-z][A-Za-z0-9]*)\}/g;

/**
 * Texte `{ en, fr }` dans la langue demandée ; à défaut l'anglais, puis la première langue connue. Une fonction est relue à
 * chaque fois : c'est ainsi qu'un hôte donne un libellé que ses propres réglages peuvent changer.
 */
export function f_localized(text, locale = 'en') {
  if (text === null || text === undefined) return '';
  if (typeof text === 'function') return f_localized(text(), locale);
  if (typeof text === 'string') return text;
  return text[locale] ?? text.en ?? Object.values(text)[0] ?? '';
}

/** Remplace `{nom}` par sa valeur ; un repère sans valeur reste visible, pour ne jamais masquer un oubli. */
export function f_fill(template, values = {}) {
  return String(template).replace(F_PLACEHOLDER, (mark, name) => (values[name] === undefined || values[name] === null ? mark : String(values[name])));
}

/**
 * Dictionnaire des messages.
 * @param {Record<string, string | Record<string, string>>} catalog clé → texte par langue
 * @param {{ locale?: string, overrides?: Record<string, string | Record<string, string>> }} [options]
 */
export function f_createMessages(catalog, { locale = 'en', overrides = {} } = {}) {
  for (const key of Object.keys(overrides)) {
    if (!Object.hasOwn(catalog, key)) throw new Error(`F_EXT_T_messages : message inconnu « ${key} ».`);
  }
  const texts = { ...catalog, ...overrides };
  return Object.freeze({
    locale,
    keys: Object.freeze(Object.keys(texts)),
    has: (key) => Object.hasOwn(texts, key),
    text(key, values = {}) {
      if (!Object.hasOwn(texts, key)) throw new Error(`Message du moteur inconnu : ${key}`);
      return f_fill(f_localized(texts[key], locale), values);
    },
  });
}
