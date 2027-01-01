import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SuiteCopyComponent } from './suite-copy.component';

/**
 * Poupée 6 · la commande d'un terminal : à quoi elle sert, son texte et le bouton qui la copie. Ce bloc la montre, il ne la
 * lance pas.
 */
@Component({
  selector: 'rjs-suite-command',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SuiteCopyComponent],
  host: { class: 'suite-command' },
  template: `
    <div class="suite-command-head">
      <span class="suite-field-label">{{ label() }}</span>
      <rjs-suite-copy [text]="text()" />
    </div>
    <pre class="suite-pre"><code>{{ text() }}</code></pre>
  `,
})
export class SuiteCommandComponent {
  readonly label = input('');
  readonly text = input.required<string>();
}
