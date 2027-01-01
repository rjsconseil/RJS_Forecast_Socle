import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { inputChecked } from '../../shared/dom-events';

/**
 * Poupée 6 · la case à cocher, avec son nom cliquable.
 *
 *     <rjs-suite-check [label]="'libelle.…' | texte" [(checked)]="chiffree" />
 */
@Component({
  selector: 'rjs-suite-check',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="suite-checkbox">
      <input type="checkbox" [checked]="checked()" [disabled]="disabled()" (change)="checked.set(inputChecked($event))" />
      <span>{{ label() }}</span>
    </label>
  `,
})
export class SuiteCheckComponent {
  protected readonly inputChecked = inputChecked;
  readonly label = input.required<string>();
  readonly checked = model.required<boolean>();
  readonly disabled = input(false);
}
