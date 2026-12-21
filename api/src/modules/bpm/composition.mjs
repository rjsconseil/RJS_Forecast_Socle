// Accès de BPM à sa composition, à sa liaison de cycle et à ses clôtures (lectures de ses propres natures).
import { objectsWith } from '../../moteur/m_stockage/m_index_memoire.mjs';
export const compositionOf = (state, userId) => objectsWith(state.bpmCompositions, 'userId', userId)[0] ?? null;
export const cycleOf = (state, compositionId) => objectsWith(state.cycleLinks, 'bpmCompositionId', compositionId)[0] ?? null;
/**
 * Épargne visée figée à la clôture d'un cycle (règle de Roosevelt, 1/12/2026 : un cycle clos se juge partout sur
 * l'épargne visée en vigueur à sa clôture). Lue sur la clôture, sinon sur son bilan enregistré ; `undefined` pour une
 * clôture ancienne qui ne l'a pas gardée (on retombe alors sur l'épargne visée actuelle).
 */
export function frozenSavingsTargetOf(closure) {
  if (!closure) return undefined;
  if (closure.savingsTargetCents !== undefined) return closure.savingsTargetCents;
  if (closure.bilan?.flows && 'savingsTargetCents' in closure.bilan.flows) return closure.bilan.flows.savingsTargetCents ?? null;
  return undefined;
}
export const closuresOf = (state, cycleId) => [...objectsWith(state.closures, 'cycleLinkId', cycleId)].sort((a, b) => a.periodStart.localeCompare(b.periodStart));
/** Cycles ouverts et enregistrés (table CL_cycles) d'une liaison de cycle, par clé de période (AAAA-MM). */
export const cyclePeriodsOf = (state, cycleLinkId) => new Map(objectsWith(state.cycles, 'cycleLinkId', cycleLinkId).map((c) => [c.periodKey, c]));
