// Accès de BPM à sa composition, à sa liaison de cycle et à ses clôtures (lectures de ses propres natures).
export const compositionOf = (state, userId) => Object.values(state.bpmCompositions).find((c) => c.userId === userId) ?? null;
export const cycleOf = (state, compositionId) => Object.values(state.cycleLinks).find((c) => c.bpmCompositionId === compositionId) ?? null;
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
export const closuresOf = (state, cycleId) => Object.values(state.closures).filter((c) => c.cycleLinkId === cycleId).sort((a, b) => a.periodStart.localeCompare(b.periodStart));
/** Cycles ouverts et enregistrés (table CL_cycles) d'une liaison de cycle, par clé de période (AAAA-MM). */
export const cyclePeriodsOf = (state, cycleLinkId) => new Map(Object.values(state.cycles ?? {}).filter((c) => c.cycleLinkId === cycleLinkId).map((c) => [c.periodKey, c]));
