// MOTEUR M7 — Instantanés figés (« Live-or-Frozen », A7) : levier `M_EXT_L_figer` et lectures mémoire O(1).
// Synchronisé atomiquement avec PostgreSQL (`M_snapshots`, `M_snapshot_items`, `M_PROC_figer_instantane`).

/**
 * Levier moteur de gel d'instantané (`M_EXT_L_figer`) : enregistre dans le brouillon de la transaction
 * un instantané figé (`M_snapshots`) et ses lignes normalisées (`M_snapshot_items`), persisté dans la même
 * transaction PostgreSQL au COMMIT (et visible immédiatement en aperçu / simulation).
 *
 * @param {{ draft?: any, userId?: string | null }} tx Transaction OM (`tx.draft`, `tx.userId`)
 * @param {{ id: string, scope: string, entityId: string, payload?: object, items?: Array<{ kind: string, item_key: string, rang?: number, payload?: object }>, frozenAt?: string }} spec
 */
export function M_EXT_L_figer(tx, { id, scope, entityId, payload = {}, items = [], frozenAt = new Date().toISOString() }) {
  if (!tx?.draft) throw new Error('M_EXT_L_figer requiert une transaction OM active.');
  if (!id || !scope || !entityId) throw new Error('M_EXT_L_figer requiert id, scope et entityId.');
  tx.draft.m_snapshots ??= {};
  const normalises = items.map((it, idx) => ({
    kind: String(it.kind),
    item_key: String(it.item_key),
    rang: Number.isInteger(it.rang) ? it.rang : idx + 1,
    payload: it.payload ?? {},
  }));
  const snap = {
    id: String(id),
    userId: tx.userId ?? null,
    scope: String(scope),
    entityId: String(entityId),
    frozenAt,
    payload: payload ?? {},
    items: normalises,
  };
  tx.draft.m_snapshots[snap.id] = snap;
  return snap;
}

/** Retourne l'instantané figé correspondant à `(scope, entityId)` dans l'état (ou `null`). */
export function m_lireInstantane(state, scope, entityId) {
  const map = state?.m_snapshots;
  if (!map || !scope || !entityId) return null;
  if (map[entityId]?.scope === scope && map[entityId]?.entityId === entityId) return map[entityId];
  for (const s of Object.values(map)) {
    if (s.scope === scope && s.entityId === entityId) return s;
  }
  return null;
}

/** Vrai si `(scope, entityId)` dispose d'un instantané figé. */
export const m_estFige = (state, scope, entityId) => m_lireInstantane(state, scope, entityId) !== null;

/** Lignes d'un instantané figé filtrées par `kind`, triées par `rang` puis `item_key`. */
export function m_lignesInstantane(state, scope, entityId, kind = null) {
  const snap = m_lireInstantane(state, scope, entityId);
  if (!snap?.items?.length) return [];
  const rows = kind ? snap.items.filter((it) => it.kind === kind) : [...snap.items];
  return rows.sort((a, b) => (a.rang ?? 0) - (b.rang ?? 0) || String(a.item_key).localeCompare(String(b.item_key)));
}
