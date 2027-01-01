// P3 · Façade publique du noyau Projets & Tâches (`core`, niveau 1).
// Centralise les accesseurs des colonnes miroir de financement portées sur `MP_core_projects` et `MP_tasks`
// afin que toute évolution de leur stockage soit localisée en un point unique (Lot B.4).
import { codesDe, ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';

/** Priorités et état déduit d'un projet : les mêmes pour tout service qui présente des projets. */
export { PRIORITIES, deriveProjectStatus } from './rules.mjs';

export const TASK_STATUSES = codesDe('statutTache');
export const { estTacheOuverte, estTacheBloquee, estTacheTerminee } = PREDICATS_ETATS;
export const STATUTS_TACHE = ETATS.statutTache;

/** Identifiant de l'enveloppe de financement reliée à un projet noyau (`MP_core_projects.envelopeId`). */
export const projectEnvelopeIdOf = (project) => project?.envelopeId ?? null;

/** Montant miroir de l'enveloppe portée par un projet noyau (`MP_core_projects.envelopeAmountCents`). */
export const projectEnvelopeAmountCentsOf = (project) => project?.envelopeAmountCents ?? null;

/** Part allouée miroir d'une tâche (`MP_tasks.allocatedShareCents`). */
export const taskAllocatedShareCentsOf = (task) => task?.allocatedShareCents ?? null;

/** Jauge budgétaire miroir d'une tâche (`MP_tasks.budgetGaugeCents`). */
export const taskBudgetGaugeCentsOf = (task) => task?.budgetGaugeCents ?? null;

/** Montant effectivement dépensé miroir d'une tâche (`MP_tasks.effectiveSpentCents`). */
export const taskEffectiveSpentCentsOf = (task) => task?.effectiveSpentCents ?? null;

/** Vue groupée des colonnes miroir financières d'une tâche (`MP_tasks`). */
export const taskFinancialMirrorOf = (task) => ({
  allocatedShareCents: taskAllocatedShareCentsOf(task),
  budgetGaugeCents: taskBudgetGaugeCentsOf(task),
  effectiveSpentCents: taskEffectiveSpentCentsOf(task),
});
