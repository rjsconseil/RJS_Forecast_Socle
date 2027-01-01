import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { inputValue } from '../../shared/dom-events';

/** Poupée 6 · la barre d'une liste : chercher, puis ses filtres (`toolbarFilters`) et ses gestes (`toolbarActions`). */
@Component({
  selector: 'rjs-suite-toolbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="suite-toolbar">
      @if (showSearch()) {
        <input
          type="search"
          class="suite-input suite-search-input"
          [value]="search()"
          [placeholder]="searchPlaceholder()"
          [attr.aria-label]="searchPlaceholder()"
          (input)="searchChange.emit(inputValue($event))"
        />
      }
      <div class="suite-toolbar-filters">
        <ng-content select="[toolbarFilters]" />
      </div>
      <div class="suite-toolbar-actions">
        <ng-content select="[toolbarActions]" />
      </div>
    </div>
  `,
  styles: [`
    .suite-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ecart-10);
      padding: var(--ecart-10) var(--ecart-12);
      background: var(--bpm-surface);
      border: var(--trait-1) solid var(--bpm-line);
      border-radius: var(--a-radius-sm);
    }
    /* Dans un panneau, la barre est déjà chez elle : pas de boîte dans la boîte. */
    :host-context(.suite-panel) .suite-toolbar {
      padding: 0;
      border: 0;
      background: none;
    }
    .suite-search-input {
      flex: 1 1 220px;
      min-width: 180px;
    }
    .suite-toolbar-filters,
    .suite-toolbar-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ecart-8);
      min-width: 0;
    }
    .suite-toolbar-filters:empty,
    .suite-toolbar-actions:empty {
      display: none;
    }
    .suite-toolbar-actions {
      margin-left: auto;
    }
  `],
})
export class SuiteToolbarComponent {
  protected readonly inputValue = inputValue;
  readonly showSearch = input(true);
  readonly search = input('');
  readonly searchPlaceholder = input('');
  readonly searchChange = output<string>();
}
