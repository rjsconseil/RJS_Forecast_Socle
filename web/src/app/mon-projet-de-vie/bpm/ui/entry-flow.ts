import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, output } from '@angular/core';
import type { BpmBudgetRef, EntryInput } from '../../../platform/connexion';
import { BpmModal } from './modal';
import { BpmOperationEditor } from './operation-editor';
import { BpmState } from './state';
import { TextePipe } from '../../../core/textes';
import { BpmEntryFlowRelais } from './entry-flow.relais';

/** L'ouverture de l'éditeur fait partie du parcours : Présentation pure, lecture portée par `BpmEntryFlowRelais`. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-entry-flow',
  imports: [TextePipe, BpmOperationEditor, BpmState, BpmModal],
  providers: [BpmEntryFlowRelais],
  template: `
    @if (id() && budgets().length) {
      @if (id() === 'new' || selectedLine()) {
        <bpm-operation-editor
          [budgets]="budgets()"
          [line]="selectedLine()"
          [defaults]="defaults()"
          [taskFundingRequired]="taskFundingRequired()"
          (closed)="close()"
          (saved)="complete($event)"
        />
      } @else {
        <bpm-modal [open]="true" [headed]="true" [title]="'libelle.bpm.entry-flow.reprendre-loperation' | texte" (closed)="close()">
          <bpm-state [loading]="line.loading()" [error]="line.error()" (retry)="line.reload()" />
          @if (!line.loading() && line.data()?.line?.id === id() && !selectedLine()) {
            <p class="bpm-error" role="alert">{{ 'libelle.bpm.entry-flow.cette-operation-appartient-a-un-autre-pr' | texte }}</p>
            <button type="button" class="btn btn-secondary" (click)="close()">{{ 'libelle.commun.fermer' | texte }}</button>
          }
        </bpm-modal>
      }
    }
  `,
})
export class BpmEntryFlow {
  private readonly destroy = inject(DestroyRef);
  private readonly relais = inject(BpmEntryFlowRelais);
  readonly budgets = input.required<BpmBudgetRef[]>();
  readonly defaults = input<Partial<EntryInput>>({});
  readonly taskFundingRequired = input(false);
  /** Paramètres d'adresse qui accompagnent la saisie (tâche, sens…) : ils partent avec elle. */
  readonly clearOnClose = input<string[]>([]);
  readonly saved = output<string>();

  protected readonly id = this.relais.id;
  protected readonly line = this.relais.line;
  protected readonly selectedLine = computed(() =>
    this.id() !== 'new' && this.line.data()?.line.id === this.id() && this.budgets().some(b => b.id === this.line.data()?.line.budgetId) ? this.line.data()!.line : null,
  );

  protected close() {
    return this.relais.close(this.clearOnClose());
  }

  protected async complete(message: string) {
    await this.close();
    if (!this.destroy.destroyed) this.saved.emit(message);
  }
}
