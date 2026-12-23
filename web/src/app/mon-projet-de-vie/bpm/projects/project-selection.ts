// Ce que la fiche projet montre de ses tâches : recherche et priorité de suivi (dans l'adresse), tâches visibles par
// statut, avancement, et ce qui attend une décision ou un règlement dans cette sélection. Aucune écriture.
import { computed, type Signal } from '@angular/core';
import { bpmQueryState, type BpmProjectDetail, type BpmTaskCard } from '../../../platform/connexion';
import { filterProjectTasks, groupProjectTasksByColumn, isProjectTaskLate, projectTaskProgressPct } from './project-view.helpers';

const today = () => new Date().toISOString().slice(0, 10);

/** À construire dans un contexte d'injection (champ d'un composant) : `bpmQueryState` lit la route. */
export class ProjectSelection {
  readonly query = bpmQueryState('q', '', { replace: true });
  readonly attention = bpmQueryState('attention', 'all');
  readonly active = computed(() => !!this.query().trim() || this.attention() !== 'all');

  constructor(private readonly data: Signal<BpmProjectDetail | null>) {}

  private readonly day = computed(() => this.data()?.context.calculationDate ?? today());
  readonly visible = computed(() => filterProjectTasks(this.data()?.tasks ?? [], this.query(), this.attention(), this.day()));
  readonly byColumn = computed(() => groupProjectTasksByColumn(this.visible()));
  readonly doneCount = computed(() => (this.data()?.tasks ?? []).filter((t) => t.task.status === 'done').length);
  readonly progress = computed(() => projectTaskProgressPct(this.doneCount(), this.data()?.tasks.length ?? 0));
  /** Tâches sans projet que la fiche peut rattacher. */
  readonly available = computed(() => (this.data()?.attachable ?? []).filter((t) => !t.task.projectId && t.pathways.canChangeProject));
  readonly unassignedCharges = computed(() => (this.data()?.charges ?? []).filter((c) => !c.taskId));
  readonly requestHistory = computed(() => (this.data()?.requests ?? []).filter((x) => x.status !== 'pending' && x.status !== 'awaiting-life'));

  readonly pendingRequests = computed(() =>
    (this.data()?.role === 'life' ? [] : (this.data()?.requests ?? [])).filter((r) => (r.status === 'pending' || r.status === 'awaiting-life') && this.matches(r.taskId)),
  );
  readonly pendingDecisions = computed(() =>
    (this.data()?.role === 'life' ? (this.data()?.life?.pendingRequests ?? []) : (this.data()?.overruns ?? [])).filter((o) => o.status === 'pending' && this.matches(o.taskId)),
  );
  readonly pendingCount = computed(() => this.pendingDecisions().length + this.pendingRequests().length);
  /** Règlement exigible le plus ancien. */
  readonly nextCharge = computed(() =>
    (this.data()?.charges ?? []).filter((c) => !c.settled && this.matches(c.taskId) && c.plannedDate <= this.day()).sort((a, b) => a.plannedDate.localeCompare(b.plannedDate))[0] ?? null,
  );
  /** Tâche à reprendre : bloquée, puis en retard, puis terminée avec une part à rendre, puis à poursuivre. */
  readonly nextTask = computed(() => {
    const tasks = this.visible();
    return (
      tasks.find((t) => t.task.status === 'blocked') ??
      tasks.find((t) => this.isLate(t)) ??
      tasks.find((t) => t.task.status === 'done' && (t.budget?.unusedCents ?? 0) > 0) ??
      tasks.find((t) => t.task.status !== 'done') ??
      null
    );
  });

  isLate(t: BpmTaskCard): boolean {
    return isProjectTaskLate(t, this.day());
  }
  private matches(taskId: string | null): boolean {
    return !this.active() || (!!taskId && this.visible().some((t) => t.task.id === taskId));
  }
  reset() {
    this.query.set('');
    this.attention.set('all');
  }
  sync() {
    this.query.sync();
    this.attention.sync();
  }
}
