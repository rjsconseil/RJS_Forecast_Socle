// Accès de BPM à sa composition, à sa liaison de cycle et à ses clôtures (lectures de ses propres natures).
import { objectById, objectsWith } from '../../moteur/m_stockage/m_index_memoire.mjs';
import { m_lireInstantane } from '../../moteur/m_cycles/m_snapshots.mjs';

export const compositionOf = (state, userId) => objectsWith(state.bpmCompositions, 'userId', userId)[0] ?? null;

/** Liaison de cycle par budget principal (ou par identifiant de composition BPM, résolu via son `budgetId`). */
export function cycleOf(state, compositionOrBudgetId) {
  if (!compositionOrBudgetId) return null;
  const comp = objectById(state.bpmCompositions, compositionOrBudgetId);
  const budgetId = comp?.budgetId ?? compositionOrBudgetId;
  return objectsWith(state.cycleLinks, 'budgetId', budgetId)[0] ?? null;
}

/** Charge utile de l'instantané figé `M_snapshots` d'une clôture (`calculation`, `figures`, `bilan`, `journey`, patrimoine). */
export const closureSnapshotOf = (state, closure) =>
  (state && closure?.id ? m_lireInstantane(state, 'closure', closure.id)?.payload ?? null : null);

/** Capitalisation Patrimoine créée pour une clôture (`PT_capitalizations.sourceKind = 'closure', sourceId = closure.id`). */
export const closureCapitalizationOf = (state, closure) =>
  (state && closure?.id ? objectsWith(state.capitalizations, 'sourceId', closure.id).find((k) => k.sourceKind === 'closure') ?? null : null);

/**
 * Épargne visée figée à la clôture d'un cycle (règle de Roosevelt, 1/12/2026 : un cycle clos se juge partout sur
 * l'épargne visée en vigueur à sa clôture). Lue sur la clôture, sinon sur son bilan enregistré (`M_snapshots` ou
 * repli objet) ; `undefined` pour une clôture ancienne qui ne l'a pas gardée (on retombe alors sur l'actuelle).
 */
export function frozenSavingsTargetOf(closure, state = null) {
  if (!closure) return undefined;
  if (closure.savingsTargetCents !== undefined) return closure.savingsTargetCents;
  const bilan = closure.bilan === undefined ? closureSnapshotOf(state, closure)?.bilan : closure.bilan;
  if (bilan?.flows && 'savingsTargetCents' in bilan.flows) return bilan.flows.savingsTargetCents ?? null;
  return undefined;
}
export const closuresOf = (state, cycleId) => [...objectsWith(state.closures, 'cycleLinkId', cycleId)].sort((a, b) => a.periodStart.localeCompare(b.periodStart));
/** Cycles ouverts et enregistrés (table M_cycles) d'une liaison de cycle, par clé de période (AAAA-MM). */
export const cyclePeriodsOf = (state, cycleLinkId) => new Map(objectsWith(state.cycles, 'cycleLinkId', cycleLinkId).map((c) => [c.periodKey, c]));
