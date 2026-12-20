import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import type { ClosingPoint, ProjectOverrun, TaskBudgetRequest } from '../../../platform/connexion';
import { BpmOverrunRequestComponent, BpmTaskRequestsComponent } from '../projects/project-parts';
import { BpmState } from '../ui/state';
import { BpmCapDialog } from '../ui/cap-dialog';
import { BpmModal } from '../ui/modal';
import { TextePipe } from '../../../core/textes';
import { BpmClosingCapRelais, BpmClosingDecisionRelais } from './closing-dialogs.relais';

/** Les fenêtres « Régler le problème » prennent la présentation de la fiche d'échéance (`bpm-line-detail`). */
const DIALOG_STYLES = ['../ref-styles/bpm-context.scss', '../ref-styles/bpm-pages.scss', '../ui/line-detail.scss'];

/**
 * « Régler le problème » d'une décision de financement, en fenêtre : Présentation pure.
 * Lectures et décisions transitent par `BpmClosingDecisionRelais` (Zone Tampon).
 */
@Component({
  selector: 'bpm-closing-decision',
  imports: [TextePipe, BpmModal, BpmState, BpmOverrunRequestComponent, BpmTaskRequestsComponent],
  providers: [BpmClosingDecisionRelais],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: DIALOG_STYLES,
  template: `
    <bpm-modal [open]="true" [headed]="true" [title]="point().label" [busy]="busy()" (closed)="closed.emit()">
      <div class="bpm-guide">
        <bpm-state [loading]="read.loading() && !read.data()" [error]="read.error()" (retry)="read.reload()" />
        @if (error(); as e) { <p class="bpm-error" role="alert">{{ e }}</p> }
        @if (read.data(); as d) {
          <header><small>{{ 'libelle.bpm.closing-dialogs.decision-de-financement-projet-nom' | texte: { nom: point().project?.name ?? '' } }}</small></header>
          @if (overrun(); as o) {
            <bpm-overrun-request [overrun]="o" [busy]="busy()" (decide)="decideOverrun(o, $event)" />
          } @else if (request(); as r) {
            <bpm-task-requests [requests]="[r]" [funded]="!!d.budget?.regime" [busy]="busy()" (decide)="decideRequest($event)" />
          } @else {
            <p class="bld-saved" role="status">{{ 'libelle.bpm.closing-dialogs.cette-decision-nest-plus-en-attente-elle' | texte }}</p>
          }
          <p class="bpm-help">{{ 'aide.cloture.decision' | texte }}</p>
        }
      </div>
    </bpm-modal>
  `,
})
export class BpmClosingDecision {
  private readonly relais = inject(BpmClosingDecisionRelais);
  readonly point = input.required<ClosingPoint>();
  readonly closed = output<void>();
  readonly done = output<string>();

  protected readonly read = this.relais.creerLecture(() => this.point().project?.coreProjectId ?? null);
  protected readonly busy = this.relais.busy;
  protected readonly error = this.relais.error;
  protected readonly overrun = computed(() => {
    const p = this.point();
    return p.decisionKind === 'overrun' ? this.read.data()?.overruns.find((o) => o.id === p.decisionId && o.status === 'pending') ?? null : null;
  });
  protected readonly request = computed(() => {
    const p = this.point();
    return p.decisionKind === 'request' ? this.read.data()?.requests.find((r) => r.id === p.decisionId && (r.status === 'pending' || r.status === 'awaiting-life')) ?? null : null;
  });

  protected decideOverrun(o: ProjectOverrun, decision: 'approve' | 'refuse') {
    return this.relais.decideOverrun(o, decision, (msg) => this.done.emit(msg));
  }

  protected decideRequest(e: { request: TaskBudgetRequest; decision: 'approve' | 'refuse' | 'cancel' }) {
    return this.relais.decideRequest(e.request, e.decision, this.read.data()?.budget?.revision, (msg) => this.done.emit(msg));
  }
}

/**
 * « Régler le problème » d'un poste au-delà de son plafond : Présentation pure.
 * Lecture portée par `BpmClosingCapRelais` (Zone Tampon).
 */
@Component({
  selector: 'bpm-closing-cap',
  imports: [TextePipe, BpmModal, BpmState, BpmCapDialog],
  providers: [BpmClosingCapRelais],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: DIALOG_STYLES,
  template: `
    @if (read.data(); as v) {
      <bpm-cap-dialog [centers]="centers()" [initialRef]="refs()[0] ?? null" [choose]="centers().length > 1" [revision]="v.lifeBudget.revision" [levels]="v.levels"
        [periodLabel]="v.context.period?.label ?? 'ce cycle'" (closed)="closed.emit()" (saved)="saved.emit($event)" />
    } @else {
      <bpm-modal [open]="true" [headed]="true" [title]="'libelle.commun.plafond-du-poste' | texte" (closed)="closed.emit()">
        <div class="bpm-guide"><bpm-state [loading]="read.loading()" [error]="read.error()" (retry)="read.reload()" /></div>
      </bpm-modal>
    }
  `,
})
export class BpmClosingCap {
  private readonly relais = inject(BpmClosingCapRelais);
  readonly refs = input.required<string[]>();
  readonly periodKey = input.required<string>();
  readonly closed = output<void>();
  readonly saved = output<string>();

  protected readonly read = this.relais.creerLecture(() => this.periodKey());
  protected readonly centers = computed(() => {
    const refs = new Set(this.refs());
    return (this.read.data()?.centers ?? []).filter((c) => refs.has(c.ref));
  });
}
