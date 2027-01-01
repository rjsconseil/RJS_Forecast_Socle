import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SuiteTone } from '../contrat/suite-display';

/** Poupée 6 · une pastille : un mot court ou un chiffre, sur la teinte de ce qu'il vaut. Pour un état, voir `rjs-suite-state`. */
@Component({
  selector: 'rjs-suite-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="suite-badge" [attr.data-tone]="tone()" [attr.title]="hint() || null">{{ label() }}</span>`,
  styles: [`
    .suite-badge {
      display: inline-flex;
      align-items: center;
      gap: var(--ecart-4);
      padding: var(--ecart-2) var(--ecart-8);
      border-radius: var(--radius-pill);
      font-size: var(--fs-xs);
      font-weight: var(--fw-semibold);
      line-height: var(--lh-snug);
      white-space: nowrap;
      border: var(--trait-1) solid var(--line);
      background: var(--soft);
      color: var(--ink);
    }
    .suite-badge[data-tone='info'] {
      background: var(--cyan-50);
      color: var(--cyan-800);
      border-color: var(--cyan-200);
    }
    .suite-badge[data-tone='accent'] {
      background: var(--pill-surface);
      color: var(--pill-ink);
      border-color: var(--indigo-200);
    }
    .suite-badge[data-tone='ok'] {
      background: var(--status-success-surface);
      color: var(--status-success);
      border-color: var(--green-200);
    }
    .suite-badge[data-tone='warn'] {
      background: var(--status-warning-surface);
      color: var(--status-warning);
      border-color: var(--amber-200);
    }
    .suite-badge[data-tone='danger'] {
      background: var(--status-danger-surface);
      color: var(--status-danger);
      border-color: var(--red-200);
    }
  `],
})
export class SuiteBadgeComponent {
  readonly label = input.required<string>();
  readonly tone = input<SuiteTone>('neutral');
  /** Ce que la teinte veut dire, quand la pastille montre un chiffre. */
  readonly hint = input('');
}
