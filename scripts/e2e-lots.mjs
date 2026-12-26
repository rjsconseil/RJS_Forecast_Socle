// Répartition déterministe des parcours E2E Chromium en lots équilibrés (`--lot k/n`).
// Permet à la CI d'exécuter les lots en parallèle sous le même nom de contrôle requis (`Interface (site construit, Chromium)`).

export const ETAPES_E2E = Object.freeze([
  'navigation',
  'ecrans',
  'a11y',
  'textes',
  'gestes',
  'mpv',
  'chub',
  'applications',
  'projets',
]);

/**
 * Lots par défaut pour `total = 2` (équilibrés en durée réelle — `projets` couvrant 7 mois représente à lui seul
 * ~50 % du temps total — et conservant l'ordre exact lectures avant écritures dans le lot 1) :
 *  - Lot 1/2 : `e2e:auth` (CI) + `navigation`, `ecrans` (captures avant écriture), `textes`, `gestes`, `mpv`, `chub`, `applications` ;
 *  - Lot 2/2 : `projets` (scénario complet mai→novembre, lancé directement sur sa propre base/API sans pré-chargement redondant).
 */
export const LOTS_E2E_2 = Object.freeze({
  1: Object.freeze(['navigation', 'ecrans', 'a11y', 'textes', 'gestes', 'mpv', 'chub', 'applications']),
  2: Object.freeze(['projets']),
});

/** Analyse une spécification `k/n` (ex. `1/2`). Retourne `null` si absente. */
export function lireLotE2e(spec) {
  if (!spec) return null;
  const m = /^(\d+)\/(\d+)$/.exec(String(spec).trim());
  if (!m) throw new Error(`Lot E2E invalide : « ${spec} » (attendu k/n, ex. 1/2).`);
  const [index, total] = [Number(m[1]), Number(m[2])];
  if (total < 1 || index < 1 || index > total) {
    throw new Error(`Lot E2E hors bornes : ${index}/${total}.`);
  }
  return { index, total };
}

/** Retourne les étapes E2E affectées au lot `index/total`, sans oubli ni chevauchement. */
export function etapesDuLotE2e(index, total) {
  if (!Number.isSafeInteger(total) || total < 1 || !Number.isSafeInteger(index) || index < 1 || index > total) {
    throw new Error(`Lot E2E invalide : ${index}/${total}.`);
  }
  if (total === 1) return [...ETAPES_E2E];
  if (total === 2) return [...LOTS_E2E_2[index]];
  return ETAPES_E2E.filter((_, i) => (i % total) === (index - 1));
}
