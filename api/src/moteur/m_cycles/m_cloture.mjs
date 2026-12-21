// MOTEUR M7 — Clôture générique, reports (`M_EXT_L_reporter`), finalisation (`M_EXT_L_cloturer`),
// reconstitution du journal et agrégation des contrôles de clôture. 100 % agnostique des domaines métier.
import { objectsWith } from '../m_stockage/m_index_memoire.mjs';
import { M_EXT_L_figer } from './m_snapshots.mjs';

/** Jour local d'un horodatage ISO (AAAA-MM-JJ). */
export const m_jourLocal = (iso) => (iso ? new Date(iso).toLocaleDateString('sv-SE') : null);

/**
 * Levier générique de décision de report d'un point de clôture (`M_closing_decisions`).
 * Crée, met à jour ou annule la décision sur `(cycleLinkId, periodKey, pointId)`.
 */
export function M_EXT_L_reporter(tx, om, {
  cycleLinkId,
  periodKey,
  pointId,
  targetPeriodKey,
  existingDecision = null,
  stateActive = 'active',
  stateCancelled = 'cancelled',
}) {
  if (targetPeriodKey == null) {
    if (existingDecision) om.update(tx, existingDecision, { state: stateCancelled, targetPeriodKey: null });
    return null;
  }
  if (existingDecision) {
    return om.update(tx, existingDecision, { state: stateActive, targetPeriodKey });
  }
  return om.create(tx, 'closingDecision', {
    cycleLinkId,
    periodKey,
    pointId,
    targetPeriodKey,
    state: stateActive,
  });
}

/**
 * Levier générique de clôture atomique d'une période :
 *  1. enregistre l'instantané figé via `M_EXT_L_figer` (si fourni) ;
 *  2. exécute les reports d'éléments (`onCarry`) ;
 *  3. passe les décisions actives de la période à l'état `stateApplied`.
 */
export function M_EXT_L_cloturer(tx, om, {
  cycleLinkId,
  periodKey,
  snapshot = null,
  carryItems = [],
  onCarry = null,
  isDecisionActive = (d) => d.state === 'active',
  stateApplied = 'applied',
}) {
  if (snapshot) M_EXT_L_figer(tx, snapshot);
  if (onCarry) {
    for (const item of carryItems) onCarry(tx, item);
  }
  let appliedCount = 0;
  for (const decision of objectsWith(tx.draft.closingDecisions, 'cycleLinkId', cycleLinkId)) {
    if (decision.periodKey === periodKey && isDecisionActive(decision)) {
      om.update(tx, decision, { state: stateApplied });
      appliedCount += 1;
    }
  }
  return { appliedCount, carriedCount: carryItems.length };
}

/**
 * Regroupe les actions par `(command, objectId, day)` en comptant les répétitions et en gardant la plus récente.
 */
export function m_regrouperActions(actions) {
  const grouped = new Map();
  for (const a of actions) {
    const key = `${a.command}|${a.objectId}|${m_jourLocal(a.at)}`;
    const g = grouped.get(key);
    if (g) {
      g.count += 1;
      if (a.at > g.at) Object.assign(g, { ...a, count: g.count, firstAt: g.firstAt });
      else g.firstAt = a.at < g.firstAt ? a.at : g.firstAt;
    } else {
      grouped.set(key, { ...a, count: 1, firstAt: a.at });
    }
  }
  return [...grouped.values()].sort((a, z) => z.at.localeCompare(a.at));
}

/**
 * Reconstitue la chronologie des actions d'un utilisateur depuis `since` (AAAA-MM-JJ) :
 *  1. lit `state.journal` pour cet utilisateur ;
 *  2. si le journal ne remonte pas jusqu'à `since`, complète avec les marques `provenance` / `lastChange`
 *     des objets des collections surveillées ;
 *  3. traduit chaque entrée brute via `resolveAction` puis regroupe les répétitions par `(command, objectId, day)`.
 */
export function m_reconstituerActions(state, { userId, since, collections, resolveAction }) {
  const journal = state.journal ?? [];
  const journalFrom = journal[0]?.at ?? null;
  const raw = journal
    .filter((e) => e.userId === userId && e.outcome !== 'failed' && m_jourLocal(e.at) >= since)
    .map((e) => ({ command: e.command, at: e.at, ids: [...(e.created ?? []), ...(e.updated ?? [])], source: 'journal' }));

  const complete = !journalFrom || m_jourLocal(journalFrom) <= since;
  if (!complete) {
    for (const col of collections) {
      for (const o of Object.values(state[col] ?? {})) {
        if (!o || o.userId !== userId) continue;
        for (const mark of [o.provenance, o.lastChange]) {
          if (!mark?.command || !mark.at || mark.at >= journalFrom || m_jourLocal(mark.at) < since) continue;
          raw.push({ command: mark.command, at: mark.at, ids: [o.id], source: 'objects' });
        }
      }
    }
  }
  return {
    items: m_regrouperActions(raw.map(resolveAction).filter(Boolean)),
    journalFrom,
    complete,
  };
}

/**
 * Trie et synthétise une liste de contrôles de clôture (comptes par état + liste des contrôles bloquants en échec).
 */
export function m_syntheseControlesCloture(checks, { levelOrder, stateOrder = { fail: 0, warn: 1, later: 2, ok: 3 } }) {
  const sorted = [...checks].sort(
    (a, z) => (levelOrder[a.level] ?? 99) - (levelOrder[z.level] ?? 99) || (stateOrder[a.state] ?? 99) - (stateOrder[z.state] ?? 99),
  );
  const count = (st) => sorted.filter((c) => c.state === st).length;
  return {
    items: sorted,
    ok: count('ok'),
    warn: count('warn'),
    fail: count('fail'),
    later: count('later'),
    total: sorted.length,
    blocking: sorted.filter((c) => c.level === 'blocking' && c.state === 'fail').map((c) => c.label),
  };
}
