// Fenêtres de la fiche projet : saisie d'une dépense ou d'un gain, détail d'une ligne, modification du projet ou d'une
// tâche, décisions, part d'une tâche. Tout tient dans l'adresse, pour que l'arrière et le rechargement les rouvrent.
import { computed, signal, type Signal } from '@angular/core';
import { bpmQueryState, type BpmProjectDetail, type BpmTaskCard, type ProjectChargeLine, type RegisterLine } from '../../../platform/connexion';

/** À construire dans un contexte d'injection (champ d'un composant) : `bpmQueryState` lit la route. */
export class ProjectWindows {
  readonly entryId = bpmQueryState('entry', '', { overlay: true });
  readonly entryOpen = computed(() => !!this.entryId());
  readonly lineId = bpmQueryState<string | null>('ligne', null, { overlay: true });
  readonly project = bpmQueryState('editProject', false, { parse: (value) => value !== 'false', format: () => this.projectId() || 'current', overlay: true });
  readonly taskId = bpmQueryState('editTask', '', { overlay: true });
  readonly taskOpen = computed(() => !!this.taskId());
  readonly task = computed(() => this.data()?.tasks.find((t) => t.task.id === this.taskId()) ?? null);
  readonly taskProjects = computed(() => {
    const d = this.data();
    return d?.role === 'standard' ? [{ projectId: d.project.project.id, title: d.project.project.title }] : [];
  });
  readonly decisions = bpmQueryState('decisions', false, { parse: (value) => value !== 'false', format: () => 'open', overlay: true });
  readonly expenseTaskId = bpmQueryState<string | null>('expenseTask', null, { overlay: true });
  /** Sens de la saisie ouverte : dépense, ou remboursement reçu (déduit du réglé de la tâche et du projet). */
  readonly expenseDirection = bpmQueryState<'charge' | 'income'>('expenseDirection', 'charge', { overlay: true });
  /** Part d'une tâche ouverte depuis son chiffre (« À demander » ou le montant). */
  readonly share = signal<BpmTaskCard | null>(null);

  constructor(private readonly data: Signal<BpmProjectDetail | null>, private readonly projectId: () => string) {}

  createTask() {
    this.taskId.set('new');
  }
  editTask(t: BpmTaskCard) {
    this.taskId.set(t.task.id);
  }
  openExpense(taskId: string, direction: 'charge' | 'income') {
    this.expenseTaskId.set(taskId);
    this.expenseDirection.set(direction);
    this.entryId.set('new');
  }
  /** Refermer la saisie rend la fenêtre de la tâche telle qu'elle était : son contexte de saisie quitte l'adresse. */
  closeExpense() {
    this.expenseTaskId.set(null);
    this.expenseDirection.set('charge');
    this.entryId.set('');
  }
  openCharge(c: ProjectChargeLine) {
    this.lineId.set(c.id);
  }
  editCharge(line: RegisterLine) {
    this.lineId.set(null);
    this.entryId.set(line.id);
  }
  /** Relit l'adresse après un changement de route (autre projet, arrière, avant). */
  sync() {
    this.decisions.sync();
    this.taskId.sync();
    this.project.sync();
    this.entryId.sync();
    this.lineId.sync();
  }
}
