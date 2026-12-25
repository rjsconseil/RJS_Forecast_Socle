// MOTEUR DE FINANCEMENT — Grammaire officielle des noms du moteur (`F_` / `f_`) et de ses pistons (`F_EXT_*`).
// Source unique partagée par le registre (F1), l'assembleur SQL des pistons et le contrôle automatique du dépôt.
//
//   F_<nom> / f_<nom>        pièce du moteur : aucun autre code, aucune autre table ne porte ce préfixe
//   F_EXT_<bus>              prise racine, sans étage (ex. F_EXT_sql)
//   F_EXT_<0-9>_<nom>        piston numéroté : un étage du calcul SQL ; l'étage k ne lit que les étages j < k
//   F_EXT_<A-Z>_<Nom>        piston à lettre : une famille d'extension JavaScript (table F_LETTERS)

/** Préfixe réservé au moteur de financement. */
export const F_ENGINE_PREFIX = /^[Ff]_/;

/** Prise racine sans étage. */
export const F_EXTENSION_BUS = /^F_EXT_[a-z][a-z0-9_]*$/;

/** Piston numéroté : étage ordonné du calcul SQL. */
export const F_EXTENSION_STAGE = /^F_EXT_([0-9])_[a-z][a-z0-9_]*$/;

/** Piston à lettre : famille d'extension JavaScript. */
export const F_EXTENSION_LETTER = /^F_EXT_([A-Z])_[A-Za-z][A-Za-z0-9_]*$/;

/**
 * Familles de pistons à lettre. La liste évolue avec le moteur : une nouvelle famille est une ligne de plus ici,
 * et rien d'autre. Une lettre absente de la table est refusée partout (registre, installateur, contrôle).
 */
export const F_LETTERS = Object.freeze({
  C: Object.freeze({ id: 'contract', label: { en: 'Contract', fr: 'Contrat' }, purpose: { en: 'What a host declares or must provide.', fr: 'Ce qu’un hôte déclare ou doit fournir.' } }),
  G: Object.freeze({ id: 'guard', label: { en: 'Guard', fr: 'Garde' }, purpose: { en: 'Refuses a write before it happens.', fr: 'Refuse une écriture avant qu’elle ait lieu.' } }),
  H: Object.freeze({ id: 'hook', label: { en: 'Hook', fr: 'Suite' }, purpose: { en: 'Acts right after a write, in the same command.', fr: 'Agit juste après une écriture, dans la même commande.' } }),
  L: Object.freeze({ id: 'lever', label: { en: 'Lever', fr: 'Levier' }, purpose: { en: 'The single entry point of an action.', fr: 'L’entrée unique d’une action.' } }),
  T: Object.freeze({ id: 'translator', label: { en: 'Translator', fr: 'Traducteur' }, purpose: { en: 'Turns the host’s words, periods or formats into the engine’s.', fr: 'Traduit les mots, périodes ou formats de l’hôte pour le moteur.' } }),
});

/** Étage d'un piston numéroté (0 à 9), ou null. */
export function f_stageOf(name) {
  const m = F_EXTENSION_STAGE.exec(String(name));
  return m ? Number(m[1]) : null;
}

/** Lettre d'un piston à lettre quand sa famille est connue, ou null. */
export function f_letterOf(name) {
  const m = F_EXTENSION_LETTER.exec(String(name));
  return m && Object.hasOwn(F_LETTERS, m[1]) ? m[1] : null;
}

/** Vrai si `name` respecte la grammaire des pistons. */
export function f_isExtensionName(name) {
  return f_stageOf(name) !== null || f_letterOf(name) !== null || F_EXTENSION_BUS.test(String(name));
}

/** Pistons numérotés rangés dans l'ordre de montage : par étage, puis par nom. */
export function f_sortByStage(names) {
  return [...names].sort((a, b) => (f_stageOf(a) ?? 10) - (f_stageOf(b) ?? 10) || (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Indépendance descendante : un piston d'étage k ne lit que des pistons d'étage j < k.
 * Rend les lectures fautives (tableau vide : l'étage est correct).
 */
export function f_stageViolations(name, references) {
  const stage = f_stageOf(name);
  if (stage === null) return [];
  return [...new Set(references)].filter((r) => r !== name && f_stageOf(r) !== null && f_stageOf(r) >= stage);
}
