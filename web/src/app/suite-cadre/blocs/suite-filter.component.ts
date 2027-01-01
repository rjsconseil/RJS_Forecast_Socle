import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { inputValue } from '../../shared/dom-events';
import { suiteChoices, type SuiteOption } from '../contrat/suite-display';

/**
 * Poupée 6 · le filtre d'une liste. Sans choix, il dit ce qu'il filtre et qu'il montre tout (« Sévérité : tout »), et sa
 * valeur est vide.
 *
 *     <rjs-suite-filter toolbarFilters [label]="'libelle.…' | texte" [options]="severites" [(value)]="filtreSeverite" />
 */
@Component({
  selector: 'rjs-suite-filter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  styles: [`
    :host {
      display: inline-flex;
      max-width: 220px;
      min-width: 0;
    }
  `],
  template: `
    <select class="suite-input" [attr.aria-label]="label()" (change)="value.set(chosen($event))">
      <option value="" [selected]="value() === ''">{{ 'libelle.suite.bloc.filtre-tout' | texte: { filtre: label() } }}</option>
      @for (choice of choices(); track choice.value) {
        <option [value]="choice.value" [selected]="choice.value === value()">{{ choice.label }}</option>
      }
    </select>
  `,
})
export class SuiteFilterComponent<T extends string = string> {
  /** Ce qu'il filtre : « Sévérité ». */
  readonly label = input.required<string>();
  readonly options = input.required<readonly (string | SuiteOption)[]>();
  readonly value = model.required<T | ''>();

  protected readonly choices = computed(() => suiteChoices(this.options()));

  protected chosen(event: Event): T | '' {
    return inputValue(event) as T | '';
  }
}
