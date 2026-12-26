// Projets de la vie dans l'application BPM (niveau 3) : lectures de présentation (fiches, synthèses, contrôles de fin
// de cycle), composition des créations et enchaînement des commandes. Les règles et commandes du financement
// (enveloppe, parts des tâches, retours, demandes, dépassements, facturation) sont celles du middleware Budget
// (`../budget/funding.mjs`) ; BPM lui fournit la période du cycle (extension `fundingPeriod`).
//
// Les projets et les tâches restent ceux du noyau, seule source : leur création passe par le noyau. BPM les lit,
// les rattache et change leur état par les commandes du noyau ; il ne duplique aucune donnée de financement. Les créations depuis BPM composent les builders du
// noyau et du middleware Budget en une seule écriture Object Management.
//
// L'attribution des enveloppes et des parts réserve des moyens sans opération financière.
// Seuls les flux des tâches validés sont imputés au cycle ou au patrimoine, selon chaque opération.
import { createProjectReads } from './project-reads.mjs';
import { createProjectCommands } from './project-commands.mjs';

export { inRegime, isValidatedCharge, isValidatedRefund, isValidatedMove, projectMoveCents, OVERRUN_REASONS, OVERRUN_STATUS, countsInCycle, drawsOnPatrimoine, fundingSourceOf } from '../budget/api.mjs';
export {
  projectBudget, projectExtensions, LIFE_BUDGET_KEYS, lifeProjectBudget, cycleChecks, lifeChecks,
  lifeFunding, cycleStandardsOf, patrimoineStandardsOf, fundedStandardsOf, specialProjectLines,
} from './project-figures.mjs';

export function createProjects(socle, h) {
  const reads = createProjectReads(socle, h);
  return { ...reads, ...createProjectCommands(socle, reads.projectDetail) };
}
