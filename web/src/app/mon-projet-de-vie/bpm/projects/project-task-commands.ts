// Gestes de la fiche projet sur ses tâches et leurs dépenses : statut (boutons ou glisser-déposer), rattachement,
// règlement d'une échéance. Les règles restent au noyau et au middleware Budget ; la fiche est relue après chaque geste.
import { signal, type Signal } from '@angular/core';
import type { CdkDragDrop } from '@angular/cdk/drag-drop';
import { newRequestKey, toApiError, type Api } from '../../../core/api.service';
import { parseAmount } from '../../../core/format';
import { TASK_STATUS_LABEL, type TaskStatus } from '../../../core/models';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import type { BpmApi, BpmProjectDetail, BpmTaskCard, ProjectChargeLine } from '../../../platform/connexion';
import { displayDate } from '../../../projects/workspace-parts';
import type { BpmFormDraft } from '../ui/form-draft';
import type { ProjectWriteFlow } from './project-write-flow';

export interface ProjectTaskCommandsHost {
  data: Signal<BpmProjectDetail | null>;
  projectId(): string;
  load(): Promise<unknown>;
  writes: ProjectWriteFlow;
  api: Api;
  bpm: BpmApi;
  /** Referme la saisie du règlement une fois enregistré. */
  settled(): void;
}

export class ProjectTaskCommands {
  readonly dragActive = signal(false);
  readonly dropTarget = signal<TaskStatus | null>(null);
  private dragCancelled = false;

  constructor(private readonly host: ProjectTaskCommandsHost) {}
  private get busy() { return this.host.writes.busy; }
  private get notice() { return this.host.writes.notice; }

  dragStarted() {
    this.dragCancelled = false;
    this.dragActive.set(true);
  }
  dragEnded() {
    this.dragActive.set(false);
    this.dropTarget.set(null);
  }
  cancelDrag() {
    if (!this.dragActive()) return;
    this.dragCancelled = true;
    this.notice.set({ text: texteDuSite('libelle.projets.fiche.deplacement-annule-la-tache-ne-sera'), error: false });
  }
  dropped(e: CdkDragDrop<TaskStatus, TaskStatus, BpmTaskCard>) {
    this.dragEnded();
    const cancelled = this.dragCancelled;
    this.dragCancelled = false;
    if (cancelled || this.busy() || e.previousContainer === e.container || !e.isPointerOverContainer) return;
    return this.changeStatus(e.item.data, e.container.data);
  }

  async changeStatus(t: BpmTaskCard, status: TaskStatus, select?: HTMLSelectElement) {
    if (status === t.task.status || this.busy() || t.task.projectId !== this.host.projectId()) return;
    this.busy.set(true);
    try {
      const r = await this.host.api.changeTaskStatus(t.task.id, status, t.task.revision);
      const project = r.affectedProjects?.[0];
      await this.host.load();
      this.notice.set({
        text: [
          texteDuSite('libelle.projets.fiche.titre-enregistree-en-libelle', { titre: r.task.title, libelle: TASK_STATUS_LABEL[r.task.status] }),
          project ? `Projet : ${project.view.statusLabel}.` : '',
          ...(r.effects ?? []).map((x) => x.message),
        ]
          .filter(Boolean)
          .join(' '),
        error: false,
      });
    } catch (err) {
      if (select) select.value = t.task.status;
      const e = toApiError(err);
      await this.host.load();
      this.notice.set({ text: e.isConflict ? texteDuSite('libelle.projets.fiche.conflit-la-tache-a-change-ailleurs') : e.message, error: true });
    } finally {
      this.busy.set(false);
    }
  }

  attach(t: BpmTaskCard | undefined) {
    if (!t) return;
    return this.host.writes.run(
      () => this.host.api.attachTask(t.task.id, this.host.projectId(), t.task.revision),
      texteDuSite('libelle.projets.fiche.titre-rattachee-au-projet', { titre: t.task.title }),
    );
  }
  detach(t: BpmTaskCard) {
    return this.host.writes.run(
      () => this.host.api.detachTask(t.task.id, t.task.revision),
      texteDuSite('libelle.projets.fiche.titre-detachee-du-projet-elle-reste', { titre: t.task.title }),
    );
  }

  settle(c: ProjectChargeLine, f: HTMLFormControlsCollection, draft?: BpmFormDraft) {
    const get = (n: string) => (f.namedItem(n) as HTMLInputElement | null)?.value ?? '';
    const amount = parseAmount(get('amount'));
    const realizedDate = get('date');
    if (amount === null || amount === 'invalid' || amount <= 0 || !realizedDate) {
      this.notice.set({ text: texteDuSite('libelle.projets.fiche.indiquez-la-date-et-le-montant'), error: true });
      return;
    }
    const requestKey = newRequestKey();
    const action = (fund?: boolean) =>
      c.kind === 'occurrence' && c.recurrenceId && c.occurrenceDate
        ? this.host.bpm.settleOccurrence(c.recurrenceId, { requestKey, occurrenceDate: c.occurrenceDate, realizedAmount: amount, realizedDate, fund })
        : this.host.bpm.realizeOperation(c.operationId!, { expectedRevision: c.revision ?? 0, realizedAmount: amount, realizedDate, fund });
    return this.host.writes.run(
      async (fund) => {
        await action(fund);
        draft?.clear();
        this.host.settled();
      },
      () => this.settlementResult(c),
      texteDuSite('libelle.projets.fiche.le-reglement-de-libelle', { libelle: c.label }),
    );
  }
  /** La lecture du middleware fait foi, y compris pour un règlement antidaté. */
  private settlementResult(c: ProjectChargeLine) {
    const read = this.host.data()?.charges.find((line) => line.id === c.id);
    const nombre = texteDuSite('libelle.projets.fiche.reglement-de-libelle-enregistre', { libelle: c.label });
    if (read?.validated) return texteDuSite('libelle.projets.fiche.nombre-il-est-remonte-au-budget', { nombre, date: displayDate(read.realizedDate!) });
    if (read?.beforeAllocation) return texteDuSite('libelle.projets.fiche.nombre-sa-date-reelle-precede-lattribution', { nombre });
    if (read?.settled) return texteDuSite('libelle.projets.fiche.nombre-ce-projet-na-pas-denveloppe', { nombre });
    return `${nombre} Le projet a été actualisé ; sa date réelle détermine la période du règlement.`;
  }
}
