// Accès de BPM à sa composition, et au cadre de cycle que tient le middleware Budget (liaison, cycles ouverts, clôtures).
import { objectById, objectsWith } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
import { cycleLinkOf } from '../budget/api.mjs';
import { m_readSnapshot } from '../../../../m_moteur/api/m_cycles/m_snapshots.mjs';

export const compositionOf = (state, userId) => objectsWith(state.bpmCompositions, 'userId', userId)[0] ?? null;

/** Liaison de cycle par budget principal (ou par identifiant de composition BPM, résolu via son `budgetId`). */
export function cycleOf(state, compositionOrBudgetId) {
  if (!compositionOrBudgetId) return null;
  const comp = objectById(state.bpmCompositions, compositionOrBudgetId);
  return cycleLinkOf(state, comp?.budgetId ?? compositionOrBudgetId);
}

/** Charge utile de l'instantané figé `M_snapshots` d'une clôture (`calculation`, `figures`, `bilan`, `journey`, patrimoine). */
export const closureSnapshotOf = (state, closure) =>
  (state && closure?.id ? m_readSnapshot(state, 'closure', closure.id)?.payload ?? null : null);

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
