import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { FundingSource, ProjectBudget } from '../../../platform/connexion';
import { calcul } from '../../../core/calculs-du-site';
import { CentsPipe, enCentimes, parseAmount } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { inputChecked, inputValue } from '../../../shared/dom-events';

/** Formulaire intégré d'enveloppe d'un projet : Présentation pure. */
@Component({
  selector: 'bpm-project-envelope-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe],
  host: { style: 'display: contents' },
  styleUrl: './project.page.scss',
  template: `
    @let b = budget();
    <form
      id="project-envelope-form"
      class="envelope-editor"
      (submit)="$event.preventDefault(); submitForm.emit()"
    >
      @if (b.regime) {
        <label for="project-envelope-mode">{{ 'libelle.projets.fiche.ajustement' | texte }}</label>
        <select id="project-envelope-mode" [value]="mode()" [disabled]="busy()" (change)="modeChange.emit($any(inputValue($event)))">
          <option value="total">{{ 'libelle.projets.fiche.fixer-le-montant-total' | texte }}</option>
          <option value="add">{{ 'libelle.projets.fiche.ajouter-des-moyens' | texte }}</option>
        </select>
      }
      <label for="project-envelope">{{ (mode() === 'add' ? 'libelle.projets.commun.montant-a-ajouter' : 'libelle.projets.commun.montant-enveloppe') | texte }}</label>
      <input
        id="project-envelope"
        inputmode="decimal"
        autocomplete="off"
        [value]="allocation()"
        [disabled]="busy()"
        (input)="allocationChange.emit(inputValue($event))"
        aria-describedby="envelope-help"
      />
      @if (mode() === 'add' && increasedEnvelope() !== null) {
        <p>{{ 'libelle.projets.fiche.nouveau-total' | texte }} <strong>{{ increasedEnvelope() | cents }}</strong></p>
      }
      <label for="project-envelope-source">{{ 'libelle.commun.enveloppe-financee-par' | texte }}</label>
      <select id="project-envelope-source" [value]="source()" [disabled]="busy() || b.fundingSourceLocked" (change)="sourceChange.emit($any(inputValue($event)))">
        <option value="cycle">{{ 'libelle.commun.le-budget-du-quotidien-cycle-en-cours' | texte }}</option>
        <option value="patrimoine">{{ 'libelle.commun.le-patrimoine-hors-cycle' | texte }}</option>
      </select>
      @if (b.etalementActif) {
        <label for="project-envelope-spread">
          <input
            id="project-envelope-spread"
            type="checkbox"
            [checked]="spreadEnabled()"
            [disabled]="busy()"
            (change)="spreadEnabledChange.emit(inputChecked($event))"
          />
          {{ 'libelle.projets.fiche.etalement-activer' | texte }}
        </label>
        @if (spreadEnabled()) {
          <label for="project-envelope-spread-periods">{{ 'libelle.projets.fiche.etalement-periodes' | texte }}</label>
          <input
            id="project-envelope-spread-periods"
            type="number"
            step="1"
            inputmode="numeric"
            [value]="spreadPeriods()"
            [disabled]="busy()"
            (input)="spreadPeriodsChange.emit(inputValue($event))"
          />
          <label for="project-envelope-spread-start">{{ 'libelle.projets.fiche.etalement-debut' | texte }}</label>
          <input
            id="project-envelope-spread-start"
            type="text"
            autocomplete="off"
            [placeholder]="'libelle.projets.fiche.etalement-debut-exemple' | texte"
            [value]="spreadStartKey()"
            [disabled]="busy()"
            (input)="spreadStartKeyChange.emit(inputValue($event))"
          />
        }
      }
      <p id="envelope-help">
        {{ 'libelle.projets.fiche.les-depenses-et-gains-des-taches-sont-im' | texte }}
        @if (b.fundingSourceLocked) { {{ 'libelle.projets.fiche.la-source-est-fixee-des-reglements-y-son' | texte }} }
        @if (!b.regime && b.paidCents) {
          {{ 'libelle.projets.fiche.les' | texte }} {{ b.paidCents | cents }} {{ 'libelle.projets.fiche.deja-regles-restent-dans-lhistorique-du-2' | texte }}
        }
      </p>
      @if (error()) {
        <p class="is-error" role="alert">{{ error() }}</p>
      }
      <div class="cockpit-actions">
        <button type="submit" class="btn btn-primary" [disabled]="busy()">
          {{ busy() ? 'Enregistrement…' : 'Enregistrer' }}</button
        ><button
          type="button"
          class="btn btn-secondary"
          [disabled]="busy()"
          (click)="cancelled.emit()"
        >
          {{ 'libelle.commun.annuler' | texte }}
        </button>
      </div>
    </form>
  `,
})
export class BpmProjectEnvelopeForm {
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;
  readonly budget = input.required<ProjectBudget>();
  readonly mode = input.required<'total' | 'add'>();
  readonly allocation = input('');
  readonly source = input.required<FundingSource>();
  readonly spreadEnabled = input(false);
  readonly spreadPeriods = input('');
  readonly spreadStartKey = input('');
  readonly error = input<string | null>(null);
  readonly busy = input(false);
  readonly modeChange = output<'total' | 'add'>();
  readonly allocationChange = output<string>();
  readonly sourceChange = output<FundingSource>();
  readonly spreadEnabledChange = output<boolean>();
  readonly spreadPeriodsChange = output<string>();
  readonly spreadStartKeyChange = output<string>();
  readonly submitForm = output<void>();
  readonly cancelled = output<void>();

  protected readonly increasedEnvelope = computed(() => {
    if (this.mode() !== 'add') return null;
    const v = parseAmount(this.allocation());
    if (typeof v !== 'number') return null;
    return calcul('financement.enveloppeAugmentee', { enveloppe: this.budget().allocationCents, ajout: enCentimes(v) });
  });
}
