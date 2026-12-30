import { FigureLabelPipe } from '../../core/figure-labels';
import { texteDuSite } from '../../core/rjsf-texte/textes';
import { BpmAmount } from './amount';
import type { BpmBudgetRef, CapPreview, Direction, EntryInput, RegisterLine } from '../tampon';
import { BpmFormActions } from './form-actions';
import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BpmRouterLink } from './bpm-router-link';
import { CentsPipe, signedCents } from '../../core/format';
import { BpmModal } from './modal';
import { capAlertText } from './caps';
import { BpmPostingImpact } from './posting-impact';
import { TextePipe } from '../../core/textes';
import { MentionPipe } from '../../core/champs-obligatoires';
import { BpmOperationEditorRelais } from './operation-editor.relais';
import { Rjs2iamDirective } from '../../suite-cadre/rjs-2iam.directive';

let editorId = 0;

/**
 * Éditeur d'opération partagé par toutes les pages BPM : Présentation pure.
 * Toute la logique de prévisualisation, brouillons, idempotence et écritures transite par
 * `BpmOperationEditorRelais` (Zone Tampon).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-operation-editor',
  imports: [TextePipe, MentionPipe, FigureLabelPipe, BpmAmount, BpmPostingImpact, BpmFormActions, FormsModule, BpmRouterLink, CentsPipe, BpmModal, Rjs2iamDirective],
  providers: [BpmOperationEditorRelais],
  styleUrls: ['../ref-styles/bpm-pages.scss', '../ref-styles/bpm-vision.page.scss', '../ref-styles/bpm-flow-editor.component.scss', './operation-editor.scss'],
  templateUrl: './operation-editor.html',
})
export class BpmOperationEditor implements OnInit {
  private readonly relais = inject(BpmOperationEditorRelais);

  readonly budgets = input.required<BpmBudgetRef[]>();
  readonly line = input<RegisterLine | null>(null);
  readonly defaults = input<Partial<EntryInput>>({});
  readonly taskFundingRequired = input(false);
  readonly closed = output<void>();
  readonly saved = output<string>();

  protected get draft() { return this.relais.draft; }
  protected readonly budgetId = this.relais.budgetId;
  protected readonly direction = this.relais.direction;
  protected readonly label = this.relais.label;
  protected readonly amount = this.relais.amount;
  protected readonly center = this.relais.center;
  protected readonly newCenter = this.relais.newCenter;
  protected readonly cadence = this.relais.cadence;
  protected readonly date = this.relais.date;
  protected readonly endDate = this.relais.endDate;
  protected readonly note = this.relais.note;
  protected readonly taskId = this.relais.taskId;
  protected readonly realized = this.relais.realized;
  protected readonly realizedDate = this.relais.realizedDate;
  protected readonly realizedAmount = this.relais.realizedAmount;
  protected readonly accountingDate = this.relais.accountingDate;
  protected readonly fundingSource = this.relais.fundingSource;
  protected readonly projectBudget = this.relais.projectBudget;
  protected readonly centers = this.relais.centers;
  protected readonly tasks = this.relais.tasks;
  protected readonly busy = this.relais.busy;
  protected readonly error = this.relais.error;
  protected readonly scopeNote = this.relais.scopeNote;
  protected readonly capPreview = this.relais.capPreview;
  protected readonly capPreviewError = this.relais.capPreviewError;
  protected readonly capConfirmation = this.relais.capConfirmation;
  protected readonly previewLoading = this.relais.previewLoading;
  protected readonly preview = this.relais.preview;
  protected readonly previewError = this.relais.previewError;
  protected readonly editing = this.relais.editing;
  protected readonly isRecurrence = this.relais.isRecurrence;
  protected readonly centerOptions = this.relais.centerOptions;
  protected readonly branchTasks = this.relais.branchTasks;
  protected readonly selectedBudget = this.relais.selectedBudget;
  protected readonly selectedTask = this.relais.selectedTask;
  protected readonly impactAmount = this.relais.impactAmount;
  protected readonly fundingIssue = this.relais.fundingIssue;

  protected readonly abs = Math.abs;
  protected readonly capWarning = (p: CapPreview) => p.alerts.map(capAlertText).join(' ');
  protected readonly sc = (v: number | null) => (v === null ? 'Inconnu' : signedCents(v));
  protected readonly stock = (v: number | null) => (v === null ? 'À renseigner' : signedCents(v));
  protected readonly impactId = `fe-impact-title-${++editorId}`;

  protected readonly heading = computed(() =>
    this.editing()
      ? (this.isRecurrence() ? texteDuSite('libelle.bpm.operation-editor.modifier-loperation-recurrente') : 'Modifier l’opération')
      : this.direction() === 'income'
        ? texteDuSite('libelle.bpm.operation-editor.saisir-une-entree')
        : texteDuSite('libelle.bpm.operation-editor.saisir-une-depense'),
  );

  constructor() {
    this.relais.attacher({
      budgets: () => this.budgets(),
      line: () => this.line(),
      defaults: () => this.defaults(),
      taskFundingRequired: () => this.taskFundingRequired(),
    });
  }

  ngOnInit() {
    return this.relais.init();
  }

  protected setRealized(value: boolean) { this.relais.setRealized(value); }
  protected keepPlanned() { this.relais.keepPlanned(); }
  protected toggleCadence() { this.relais.toggleCadence(); }
  protected setDirection(d: Direction) { this.relais.setDirection(d); }
  protected selectBudget(id: string) { this.relais.selectBudget(id); }
  protected fieldErr(name: string) { return this.relais.fieldErr(name); }
  protected close() { this.relais.clearDraft(); this.closed.emit(); }

  async save(fund = false) {
    const message = await this.relais.save(fund);
    if (message !== null) this.saved.emit(message);
  }
}
