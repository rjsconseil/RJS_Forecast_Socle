import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

let rang = 0;

/**
 * Poupée 6 · le panneau : un sujet, son titre, ses gestes et son contenu. Tout écran de la suite est une pile de panneaux.
 *
 *     <rjs-suite-panel [title]="'libelle.…' | texte" accent>
 *       <button panelActions class="suite-btn">…</button>
 *       …le contenu…
 *     </rjs-suite-panel>
 */
@Component({
  selector: 'rjs-suite-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'suite-panel',
    role: 'region',
    '[class.suite-panel-accent]': 'accent()',
    '[attr.aria-labelledby]': 'title() ? headingId : null',
  },
  template: `
    @if (title()) {
      <header class="suite-panel-head">
        <h2 class="suite-panel-title" [id]="headingId">{{ title() }}</h2>
        <div class="suite-actions suite-panel-actions"><ng-content select="[panelActions]" /></div>
      </header>
    }
    <ng-content />
  `,
})
export class SuitePanelComponent {
  protected readonly headingId = `suite-panneau-${++rang}`;
  readonly title = input('');
  /** Le panneau principal de l'écran : un filet à la teinte de la famille. */
  readonly accent = input(false, { transform: booleanAttribute });
}
