import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SuiteFact } from '../contrat/suite-display';
import { suiteWritten } from './suite-figure.pipe';

/** Poupée 6 · les données courtes : un nom, une valeur, parfois une précision. Une valeur absente s'écrit « — ». */
@Component({
  selector: 'rjs-suite-facts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl class="suite-facts">
      @for (fact of items(); track fact.label) {
        <div class="suite-fact" [attr.data-tone]="fact.tone ?? null">
          <dt>{{ fact.label }}</dt>
          <dd>
            <span class="suite-fact-value">{{ written(fact.value) }}</span>
            @if (fact.hint) {
              <small>{{ fact.hint }}</small>
            }
          </dd>
        </div>
      }
    </dl>
  `,
})
export class SuiteFactsComponent {
  protected readonly written = suiteWritten;
  readonly items = input.required<readonly SuiteFact[]>();
}
