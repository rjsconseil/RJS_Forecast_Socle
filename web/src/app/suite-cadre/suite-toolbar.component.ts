import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { inputValue } from '../shared/dom-events';

/** Barre d'outils générique (recherche + filtres projetés + actions projetées) du Cadre 1. */
@Component({
  selector: 'rjs-suite-toolbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="suite-toolbar">
      @if (showSearch()) {
        <input
          type="search"
          class="suite-search-input"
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
      padding: var(--ecart-12) var(--ecart-14);
      background: var(--raised-surface);
      border: var(--trait-1) solid var(--card-border);
      border-radius: var(--radius-lg);
    }
    .suite-search-input {
      flex: 1 1 220px;
      min-width: 180px;
      height: var(--control-compact-height);
      padding: 0 var(--ecart-12);
      border: var(--trait-1) solid var(--control-line);
      border-radius: var(--radius-md);
      background: var(--field-surface);
      color: var(--ink);
      font-size: var(--fs-sm);
    }
    .suite-toolbar-filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ecart-8);
    }
    .suite-toolbar-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ecart-8);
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
