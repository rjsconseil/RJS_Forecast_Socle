// MOTEUR M9 — Primitives agnostiques de plafonds, jauges de consommation et levier `M_EXT_L_cap`.
// 100 % pur moteur : zéro import de module métier ni de catalogue produit.
import { objectsWith } from '../m_storage/m_memory_index.mjs';

/** Seuils par défaut des niveaux de consommation d'un plafond (%). */
export const M_GAUGE_THRESHOLDS = Object.freeze({ mid: 50, high: 75, near: 90 });

/** Vrai si le plafond est approché (entre `levels.near` % et 100 % inclus). */
export const m_isNearCap = (capCents, engagedCents, levels = M_GAUGE_THRESHOLDS) =>
  capCents !== null && capCents !== undefined && capCents > 0 && engagedCents <= capCents && (engagedCents / capCents) * 100 >= levels.near;

/** Niveau d'une jauge de plafond : `none`, `low`, `mid`, `high`, `near` ou `over`. */
export function m_capLevel(capCents, engagedCents, levels = M_GAUGE_THRESHOLDS) {
  if (capCents === null || capCents === undefined || capCents <= 0) return 'none';
  if (engagedCents > capCents) return 'over';
  const used = (engagedCents / capCents) * 100;
  return used >= levels.near ? 'near' : used >= levels.high ? 'high' : used >= levels.mid ? 'mid' : 'low';
}

/** Carte `{ [ref]: capCents }` des plafonds actifs d'un conteneur dans `M_caps` (`state.budgetCaps`). */
export function m_activeCapsMap(collection, conteneurId, {
  champConteneur = 'budgetId',
  champRef = 'costCenterRef',
  estActif = (row) => row.state === 'active',
} = {}) {
  if (!conteneurId || !collection) return {};
  const out = {};
  for (const row of objectsWith(collection, champConteneur, conteneurId)) {
    if (estActif(row) && row.capCents != null) out[row[champRef]] = row.capCents;
  }
  return out;
}

/** Index des lignes de plafonds d'un conteneur par référence. */
export function m_capsIndexByRef(collection, conteneurId, { champConteneur = 'budgetId', champRef = 'costCenterRef' } = {}) {
  const byRef = new Map();
  if (!conteneurId || !collection) return byRef;
  for (const row of objectsWith(collection, champConteneur, conteneurId)) byRef.set(row[champRef], row);
  return byRef;
}

/**
 * Levier générique d'écriture de plafond (`M_EXT_L_cap`) dans `M_caps` (sans suppression OM : cycle `active|pending|removed`).
 * Retourne `true` si une création ou modification a eu lieu.
 */
export function M_EXT_L_cap(tx, om, byRef, {
  kind = 'budgetCap',
  budgetId,
  costCenterRef,
  state,
  capCents,
}) {
  const existing = byRef.get(costCenterRef);
  if (existing) {
    if (existing.state === state && (existing.capCents ?? null) === (capCents ?? null)) return false;
    om.update(tx, existing, { state, capCents });
    return true;
  }
  const created = om.create(tx, kind, { budgetId, costCenterRef, state, capCents });
  byRef.set(costCenterRef, created);
  return true;
}
