import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { formatNumber } from '../../core/format';
import { TextePipe } from '../../core/textes';

/** Au-delà, une valeur se montre par son début. */
const SHORT = 160;

/**
 * Poupée 6 · une valeur technique, courte ou très longue. Courte, elle se lit en entier. Longue (un réglage de plusieurs
 * milliers de caractères), elle montre son début et sa taille ; un clic l'ouvre dans un cadre qui défile.
 *
 *     <rjs-suite-value [text]="parametre.valeur" />
 */
@Component({
  selector: 'rjs-suite-value',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    @if (long()) {
      <details (toggle)="opened.set(!opened())">
        <summary class="suite-value-start">
          <code class="suite-code suite-code-long">{{ start() }}</code>
          <span class="suite-muted">{{ 'libelle.suite.bloc.caracteres' | texte: { nombre: size() } }}</span>
        </summary>
        @if (opened()) {
          <pre class="suite-pre"><code>{{ text() }}</code></pre>
        }
      </details>
    } @else {
      <code class="suite-code suite-code-long">{{ text() }}</code>
    }
  `,
  styles: [`
    .suite-value-start {
      cursor: pointer;
    }
  `],
})
export class SuiteValueComponent {
  readonly text = input.required<string>();
  protected readonly opened = signal(false);
  protected readonly long = computed(() => this.text().length > SHORT);
  protected readonly start = computed(() => `${this.text().slice(0, SHORT)}…`);
  protected readonly size = computed(() => formatNumber(this.text().length, 0));
}
