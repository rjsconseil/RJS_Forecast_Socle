// P3 · Façade publique du middleware Budget : la seule porte d'import pour les modules qui en dépendent.
// Tout le reste du dossier est privé. Les commandes et lectures métier passent par `socle.modules.budget`.
export { CADENCES, CADENCE_LABEL, PER_YEAR, monthlyAverageCents, occurrenceDates, parseOccurrenceKey } from './recurrence.mjs';
export { addDays, today, periodContaining, cycleBounds, dayBefore, indexOfKey, periodByIndex, periodByKey, periodsPage, cycleIdOf, cycleRankOf, periodOfRank, periodAfterKey, periodsBetween } from '../cycle/api.mjs';
export { cycleFields, assertOpenDates, assertClosable, exigerRelecture } from '../cycle/api.mjs';
export { closuresOf, cycleLinkOf, cyclePeriodsOf, idCycleOf } from './cycles.mjs';
export { projectChecks, periodPaidCents } from './project-analysis.mjs';
export { CAP_LEVEL_PCT, capLevelOf, isNearCap } from './index.mjs';
export {
  STD, costCenterIdOf, standardCostCenterOf, costCenterRefOf,
  operationRealizedDateOf, operationAccountingDateOf, operationEffectiveDateOf,
  operationFundingSourceOf, operationPlannedFundingSourceOf, effectiveOperationFundingSourceOf,
} from './lines.mjs';
export { capsMapOf } from './plafonds.mjs';
// Financement des projets de la vie : chiffres purs et vues, lus par l'application pour ses pages.
export {
  abandonPlan, abandonPreview, allocationDateOf, budgetOfEnvelope, envelopeIdOf, envelopeOf, essentialOf, fmt, frDate,
  fundingFigures, inRegime, isAbandoned, isValidatedCharge, isValidatedMove, projectMoveCents, openRequest,
  OVERRUN_STATUS, overrunsOf, overrunView, requestsOf, requestView, sharesOf, standardOfProject, linkedProjectBudgets,
  sum, taskFunding, taskFundingRequiredOf, isValidatedRefund, OVERRUN_REASONS, FUNDING_SOURCES, fundingSourceOf,
  countsInCycle, drawsOnPatrimoine, projectFundingSource, projectAccountingDate,
} from './funding.mjs';
