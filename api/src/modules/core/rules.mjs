// Noyau transverse : règles pures des tâches et des projets (états, complétude, temps).
// Aucune donnée financière ici : ni montant, ni type de Budget.
import { listeSysteme } from '../../../../m_moteur/api/m_settings/m_system_lists.mjs';
import { m_aggregateUnits, m_deriveParentState, m_completenessPercent } from '../../../../m_moteur/api/m_services/m_hierarchy.mjs';
import { agregat, calcul } from '../../produit/calculs/index.mjs';
import { codesDe, ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';
import '../../../../shared/produit/listes.mjs';

export const TASK_STATUSES = codesDe('statutTache');
const ST = ETATS.statutTache;

export const COLUMNS = [
  { id: 'todo', label: 'À faire' },
  { id: 'blocked', label: 'À prioriser' },
  { id: 'doing', label: 'En cours' },
  { id: 'done', label: 'Terminée' },
];

/** Libellés des statuts de tâche : liste système réglable (Réglages › Formats et listes). */
export const TASK_STATUS_LABEL = listeSysteme('taches.statut');

export const PROJECT_STATUS = {
  planned: { label: 'À faire', column: 'todo' },
  active: { label: 'En cours', column: 'doing' },
  done: { label: 'Terminée', column: 'done' },
  paused: { label: 'À prioriser', column: 'blocked' },
  onHold: { label: 'En pause', column: 'todo' },
  toResume: { label: 'À reprendre', column: 'blocked' },
  toFinish: { label: 'À finir', column: 'doing' },
};

export const PRIORITIES = ['low', 'medium', 'high'];

/**
 * État dérivé d'un projet depuis toutes ses tâches (contrat J1 §12, ordre exact).
 * @param {string[]} statuses états de toutes les tâches rattachées, sans filtre de lecture
 */
export function deriveProjectStatus(statuses) {
  return m_deriveParentState(statuses, {
    enCours: ST.doing,
    bloque: ST.blocked,
    aFaire: ST.todo,
    estTermine: (s) => PREDICATS_ETATS.estTacheTerminee(s),
    raffinementsPartiels: { planned: 'onHold', paused: 'toResume', active: 'toFinish' },
  });
}

export function completionPercent(statuses) {
  return m_completenessPercent(
    statuses,
    (s) => PREDICATS_ETATS.estTacheTerminee(s),
    (terminees, taches) => calcul('projets.avancement', { terminees, taches }),
  );
}

export function timeAggregates(tasks, totals) {
  const a = m_aggregateUnits(tasks, {
    totauxPrecalculs: totals,
    sommerPasses: (items) => agregat('projets.heuresPassees', items),
    calculerRapport: (args) => calcul('projets.tempsSurPrevu', args),
  });
  return {
    taskCount: a.total,
    estimatedTaskCount: a.estimes,
    missingEstimateCount: a.nonEstimes,
    plannedHoursKnown: a.prevuConnu,
    plannedIsPartial: a.prevuPartiel,
    spentHoursTotal: a.passeTotal,
    // Rapport d'usage du temps prévu : information, jamais source d'un état.
    spentToPlannedPercent: a.rapportPourcent,
  };
}

const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

export function explainProjectStatus(statuses, status) {
  if (statuses.length === 0) return `Aucune tâche : ${PROJECT_STATUS[status].label}`;
  const count = (s) => statuses.filter((x) => x === s).length;
  const parts = [
    [count('done'), 'tâche terminée', 'tâches terminées'],
    [count('doing'), 'tâche en cours', 'tâches en cours'],
    [count('blocked'), 'tâche à prioriser', 'tâches à prioriser'],
    [count('todo'), 'tâche à faire', 'tâches à faire'],
  ]
    .filter(([n]) => n > 0)
    .map(([n, one, many]) => plural(n, one, many));
  return `${parts.join(', ')} : ${PROJECT_STATUS[status].label}`;
}

/** Projection complète d'un projet depuis ses tâches réelles. */
export function projectView(project, tasks, totals) {
  const statuses = tasks.map((t) => t.status);
  const status = deriveProjectStatus(statuses);
  const countsByStatus = Object.fromEntries(TASK_STATUSES.map((s) => [s, statuses.filter((x) => x === s).length]));
  return {
    projectId: project.id,
    status,
    statusLabel: PROJECT_STATUS[status].label,
    column: PROJECT_STATUS[status].column,
    columnLabel: COLUMNS.find((c) => c.id === PROJECT_STATUS[status].column).label,
    explanation: explainProjectStatus(statuses, status),
    taskIds: tasks.map((t) => t.id),
    countsByStatus,
    doneCount: countsByStatus.done,
    completionPercent: completionPercent(statuses),
    time: timeAggregates(tasks, totals),
  };
}
