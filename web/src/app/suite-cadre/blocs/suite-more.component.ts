import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { TextePipe } from '../../core/textes';

/** Le nombre de lignes montrées d'abord, puis ajoutées à chaque fois. */
export const SUITE_PAGE = 50;

/**
 * Poupée 6 · la suite d'une longue liste. L'écran montre d'abord un début lisible ; ce bouton en ajoute et dit combien il en
 * reste. Il disparaît quand tout est là.
 *
 *     readonly montrees = signal(SUITE_PAGE);
 *     @for (ligne of lignes().slice(0, montrees()); track ligne.id) { … }
 *     <rjs-suite-more [total]="lignes().length" [(shown)]="montrees" />
 */
@Component({
  selector: 'rjs-suite-more',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  host: { class: 'suite-actions' },
  template: `
    @if (rest() > 0) {
      <button type="button" class="suite-btn" (click)="shown.set(shown() + page)">
        {{ 'libelle.suite.bloc.la-suite' | texte: { reste: rest() } }}
      </button>
    }
  `,
})
export class SuiteMoreComponent {
  readonly total = input.required<number>();
  readonly shown = model.required<number>();
  protected readonly page = SUITE_PAGE;
  protected readonly rest = computed(() => this.total() - this.shown());
}
