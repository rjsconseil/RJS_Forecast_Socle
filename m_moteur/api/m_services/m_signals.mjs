// MOTEUR M10c — Agrégateur générique de signaux de santé (météo) et sélecteur de parcours priorisé.
// 100 % pur moteur : zéro vocabulaire métier ni diagnostic produit codé en dur.

export const M_HEALTH_ORDER = Object.freeze(['alert', 'watch', 'unknown', 'ok']);

/** Retourne le niveau de santé le plus sévère parmi `etats`. */
export const m_worstHealth = (etats, ordre = M_HEALTH_ORDER) =>
  ordre.find((h) => etats.includes(h)) ?? ordre.at(-1);

/**
 * Agrège une liste de signaux `{ health }` en compteurs et clé de niveau global (`orage|nuages|eclaircies|soleil` par défaut).
 * @param {Array<{ health: string }>} signaux
 * @param {{ seuilCritique?: number, niveaux?: Record<string, any> }} [options]
 */
export function m_aggregateSignals(signaux, { seuilCritique = 2, niveaux = null } = {}) {
  const count = (h) => signaux.filter((s) => s.health === h).length;
  const counts = { ok: count('ok'), watch: count('watch'), alert: count('alert'), unknown: count('unknown') };
  const key = counts.alert >= seuilCritique
    ? 'orage'
    : counts.alert > 0
      ? 'nuages'
      : counts.watch + counts.unknown > 0
        ? 'eclaircies'
        : 'soleil';
  return niveaux ? { ...niveaux[key], counts } : { key, counts };
}

/**
 * Choisit la prochaine étape prioritaire d'un parcours multi-étapes.
 * @param {Array<{ cle: string, etat: string }>} etapes
 * @param {readonly string[]} priorite
 * @param {string} defaut
 * @param {(etape: { cle: string, etat: string }) => boolean} [estAFaire]
 */
export function m_prioritizedPath(etapes, priorite, defaut, estAFaire = (e) => e?.etat === 'a-faire') {
  const parCle = Object.fromEntries(etapes.map((e) => [e.cle, e]));
  const prochaine = priorite.find((c) => estAFaire(parCle[c])) ?? defaut;
  return { etapes, prochaine };
}
