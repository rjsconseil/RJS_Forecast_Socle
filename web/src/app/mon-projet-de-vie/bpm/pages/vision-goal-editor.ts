import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { GoalType, LifeGoal } from '../../../platform/connexion';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { BpmFormActions } from '../ui/form-actions';
import { BpmModal } from '../ui/modal';
import { TextePipe } from '../../../core/textes';
import { BpmGoalEditorRelais } from './vision-goal-editor.relais';

export interface GoalTypeOption {
  key: GoalType;
  label: string;
  consumes: boolean;
}

const GOAL_SYMBOL: Record<GoalType, string> = { etudes: '🎓', retraite: '🌅', achat: '🏡', securite: '🛟', transmission: '🤝', autre: '✦' };

/**
 * Éditeur d'objectif de projection : Présentation pure. Brouillons, clé d'idempotence et écritures
 * transitent par `BpmGoalEditorRelais` (Zone Tampon).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-goal-editor',
  imports: [TextePipe, BpmFormActions, FormsModule, BpmModal],
  providers: [BpmGoalEditorRelais],
  styleUrls: ['../ref-styles/bpm-pages.scss', '../ref-styles/bpm-vision.page.scss'],
  template: `
    <bpm-modal [headed]="true" [open]="true" [title]="heading()" [busy]="busy()" (closed)="closed.emit()">
      <form class="bv-form" (ngSubmit)="save()" (input)="relais.draft?.save()" (change)="relais.draft?.save()" novalidate>
        @if (relais.draft?.restored) { <p class="bpm-help" role="status">{{ 'aide.brouillonRepris' | texte }}</p> }
        <div class="bv-kinds" role="radiogroup" [attr.aria-label]="'libelle.bpm.vision-goal-editor.type-dobjectif' | texte">
          @for (t of types(); track t.key) {
            <label class="bv-kind" [class.is-selected]="type() === t.key">
              <input type="radio" name="type" [value]="t.key" [(ngModel)]="type" [attr.aria-invalid]="err('type') ? 'true' : null" />
              <span aria-hidden="true">{{ symbol(t.key) }}</span>{{ t.label }}
            </label>
          }
        </div>
        @if (err('type')) { <p class="bpm-error" role="alert">{{ err('type') }}</p> }
        <p class="bpm-help">{{ typeHelp() }}</p>
        <p class="bpm-help">{{ 'aide.objectifProjection.role' | texte }}</p>
        <div class="bv-fields">
          <label>
            {{ 'libelle.commun.libelle' | texte }}
            <input autofocus name="label" [(ngModel)]="label" maxlength="200" [attr.aria-invalid]="err('label') ? 'true' : null" />
            @if (err('label')) { <span class="bpm-error">{{ err('label') }}</span> }
          </label>
          <label>
            {{ 'libelle.bpm.vision-goal-editor.cible-en-euros-d-aujourd-hui' | texte }}
            <input name="target" inputmode="decimal" [(ngModel)]="target" [attr.aria-invalid]="err('targetToday') ? 'true' : null" />
            @if (err('targetToday')) { <span class="bpm-error">{{ err('targetToday') }}</span> }
          </label>
          <label>
            {{ 'libelle.bpm.vision-goal-editor.date' | texte }}
            <input name="date" type="date" [(ngModel)]="date" [attr.aria-invalid]="err('date') ? 'true' : null" />
            @if (err('date')) { <span class="bpm-error">{{ err('date') }}</span> }
          </label>
        </div>
        <p class="bpm-help">{{ 'aide.objectifProjection.montant' | texte }}</p>
        @if (error(); as e) {
          <div class="bpm-error" role="alert">
            {{ e.message }}
            @if (e.isConflict) {
              <p>{{ 'libelle.bpm.vision-goal-editor.l-objectif-a-ete-modifie-ailleurs-votre' | texte }}</p>
            } @else {
              <p>{{ 'libelle.bpm.vision-goal-editor.rien-n-a-ete-enregistre-votre-saisie-est' | texte }}</p>
            }
          </div>
        }
        <bpm-form-actions [busy]="busy()" [label]="goal() ? 'Enregistrer les modifications' : 'Ajouter l’objectif'" (cancelled)="cancel()" />
      </form>
    </bpm-modal>
  `,
})
export class BpmGoalEditor implements OnInit {
  protected readonly relais = inject(BpmGoalEditorRelais);
  readonly goal = input<LifeGoal | null>(null);
  readonly types = input.required<GoalTypeOption[]>();
  readonly closed = output<void>();
  readonly saved = output<string>();

  protected readonly label = this.relais.label;
  protected readonly type = this.relais.type;
  protected readonly date = this.relais.date;
  protected readonly target = this.relais.target;
  protected readonly busy = this.relais.busy;
  protected readonly error = this.relais.error;

  protected symbol = (t: GoalType) => GOAL_SYMBOL[t] ?? '✦';
  protected heading = computed(() => (this.goal() ? 'Modifier l’objectif' : texteDuSite('libelle.bpm.vision-goal-editor.ajouter-un-objectif')));
  protected typeHelp = computed(() => {
    const t = this.types().find((x) => x.key === this.type());
    return !t ? '' : t.consumes ? texteDuSite('libelle.bpm.vision-goal-editor.consomme-le-capital-dans-la-projection') : texteDuSite('libelle.bpm.vision-goal-editor.reserve-une-part-du-capital-sans');
  });

  ngOnInit() {
    this.relais.init(this.goal());
  }

  protected cancel() {
    this.relais.clearDraft();
    this.closed.emit();
  }

  protected err(field: string) {
    return this.relais.err(field);
  }

  async save() {
    const msg = await this.relais.save(this.goal());
    if (msg !== null) this.saved.emit(msg);
  }
}
