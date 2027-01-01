import { ChangeDetectionStrategy, Component, computed, input, model, numberAttribute } from '@angular/core';
import { inputValue } from '../../shared/dom-events';
import { suiteChoices, type SuiteOption } from '../contrat/suite-display';

/** Ce qui se saisit. `code` : un texte long en chasse fixe (YAML, JSON). Un champ qui a des `options` est un choix. */
export type SuiteFieldKind = 'text' | 'longtext' | 'code' | 'number' | 'date' | 'search';

/**
 * Poupée 6 · le champ : son nom, sa saisie et son aide, reliés entre eux pour le clavier et la lecture d'écran. Il écrit
 * dans un signal de l'écran, qui reste seul à décider quoi en faire.
 *
 *     <rjs-suite-field name="tck-titre" [label]="'libelle.…' | texte" [(value)]="titre" />
 *     <rjs-suite-field name="tck-cause" kind="longtext" [label]="'libelle.…' | texte" [(value)]="cause" />
 *     <rjs-suite-field name="tck-gravite" [label]="'libelle.…' | texte" [options]="gravites" [(value)]="gravite" />
 */
@Component({
  selector: 'rjs-suite-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'suite-field' },
  template: `
    <label [for]="name()">{{ label() }}</label>
    @if (choices(); as list) {
      <select [id]="name()" class="suite-input" [disabled]="disabled()" [attr.aria-describedby]="helpId()" (change)="onChoice($event)">
        @if (emptyLabel(); as empty) {
          <option value="" [selected]="value() === ''">{{ empty }}</option>
        }
        @for (choice of list; track choice.value) {
          <option [value]="choice.value" [selected]="choice.value === value()">{{ choice.label }}</option>
        }
      </select>
    } @else if (kind() === 'longtext' || kind() === 'code') {
      <textarea
        [id]="name()"
        class="suite-input"
        [class.suite-input-mono]="kind() === 'code'"
        [disabled]="disabled()"
        [placeholder]="placeholder()"
        [attr.spellcheck]="kind() === 'code' ? 'false' : null"
        [attr.aria-describedby]="helpId()"
        [value]="value()"
        (input)="onInput($event)"
      ></textarea>
    } @else {
      <input
        [id]="name()"
        class="suite-input"
        [type]="kind()"
        [disabled]="disabled()"
        [placeholder]="placeholder()"
        [attr.min]="min()"
        [attr.max]="max()"
        [attr.maxlength]="maxlength()"
        [attr.aria-describedby]="helpId()"
        [value]="value()"
        (input)="onInput($event)"
        (change)="onLeave($event)"
      />
    }
    @if (help()) {
      <small class="suite-muted" [id]="helpId()">{{ help() }}</small>
    }
  `,
})
export class SuiteFieldComponent<T extends string | number = string> {
  /** Le nom du champ dans la page : il relie l'étiquette à la saisie. */
  readonly name = input.required<string>();
  readonly label = input.required<string>();
  readonly value = model.required<T>();
  readonly kind = input<SuiteFieldKind>('text');
  /** Les choix possibles ; une simple liste de mots suffit quand le mot se montre tel quel. */
  readonly options = input<readonly (string | SuiteOption)[] | null>(null);
  /** Le choix « aucun » ou « tous » en tête de liste ; absent, il faut choisir. */
  readonly emptyLabel = input('');
  readonly placeholder = input('');
  readonly help = input('');
  readonly disabled = input(false);
  readonly min = input(null, { transform: numberAttributeOrNull });
  readonly max = input(null, { transform: numberAttributeOrNull });
  readonly maxlength = input(null, { transform: numberAttributeOrNull });

  protected readonly helpId = computed(() => (this.help() ? `${this.name()}-aide` : null));
  protected readonly choices = computed(() => {
    const options = this.options();
    return options ? suiteChoices(options) : null;
  });

  protected onChoice(event: Event): void {
    this.value.set(inputValue(event) as T);
  }

  /** Un nombre en cours de frappe (champ vidé, signe seul) laisse la dernière valeur juste. */
  protected onInput(event: Event): void {
    const saisie = inputValue(event);
    if (typeof this.value() !== 'number') this.value.set(saisie as T);
    else if (saisie !== '' && Number.isFinite(Number(saisie))) this.value.set(Number(saisie) as T);
  }

  /** En quittant le champ, un nombre revient entre ses bornes et le champ montre ce qui est retenu. */
  protected onLeave(event: Event): void {
    const value = this.value();
    if (typeof value !== 'number') return;
    const borne = Math.max(this.min() ?? value, Math.min(this.max() ?? value, value));
    if (borne !== value) this.value.set(borne as T);
    (event.target as HTMLInputElement).value = String(borne);
  }
}

/** Le nombre écrit dans un champ facultatif (`kind="number"` sur un signal de texte) ; null s'il est vide ou illisible. */
export function suiteNumber(written: string): number | null {
  const text = written.trim();
  return text !== '' && Number.isFinite(Number(text)) ? Number(text) : null;
}

function numberAttributeOrNull(value: unknown): number | null {
  return value === null || value === undefined || value === '' ? null : numberAttribute(value);
}
