// Lecture d'un script SQL : quelles procédures de section il déclare au mécanisme commun, et lesquelles gardent un résultat.

/**
 * Procédures déclarées par un script ("M_PROC_declarer_procedure"). `enregistree` est faux quand la lecture est relue à
 * chaque fois (`p_enregistrer => false`) : elle n'a pas de table de résultat.
 */
export function proceduresDeclarees(script) {
  return Array.from(
    script.matchAll(/CALL "M_PROC_declarer_procedure"\(\s*'([A-Z]+)'\s*,\s*'(\w+)'([\s\S]*?)\);/g),
    ([, section, traitement, options]) => ({ section, traitement, enregistree: !/p_enregistrer\s*=>\s*false/.test(options) }),
  );
}
