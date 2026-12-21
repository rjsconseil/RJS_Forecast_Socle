// MOTEUR — Grammaire officielle des identifiants moteur (`M_` / `m_`) et extensions (`M_EXT_*`).
// Source unique partagée par le registre runtime (`m_registre.mjs`), le compilateur SQL (`m_extensions_sql.mjs`)
// et le contrôleur statique (`scripts/controle-moteur.mjs`).

/** Préfixe réservé au moteur (hors `M_EXT_*` conformes à la grammaire). */
export const RE_PREFIXE_MOTEUR = /^[Mm]_/;

/** Bus racine sans étage (`M_EXT_<bus>`, ex. `M_EXT_sql`). */
export const RE_EXT_BUS = /^M_EXT_[a-z][a-z0-9_]*$/;

/** Étage DAG ordonné (`M_EXT_<0-9>_<nom>`, ex. `M_EXT_0_mouvements`, `M_EXT_2_enveloppes`). */
export const RE_EXT_ETAGE = /^M_EXT_([0-9])_[a-z][a-z0-9_]*$/;

/** Extension typée (`C` Catalogue, `G` Garde, `H` Hook, `T` Transform, `L` Levier). */
export const RE_EXT_TYPED = /^M_EXT_(C|G|H|T|L)_[A-Za-z][A-Za-z0-9_]*$/;

/**
 * Vrai si `nom` respecte la grammaire officielle `M_EXT_*`.
 * @param {string} nom
 * @returns {boolean}
 */
export function estNomMExtValide(nom) {
  return RE_EXT_ETAGE.test(nom) || RE_EXT_TYPED.test(nom) || RE_EXT_BUS.test(nom);
}
