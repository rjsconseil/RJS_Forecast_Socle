import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { inputValue } from '../shared/dom-events';
import { SuiteBadgeComponent } from './suite-badge.component';
import type { SuiteSearchResult, SuiteTone } from './suite-cadre.types';

/**
 * Palette de recherche globale Cadre 1 (`Cmd+K` / `Ctrl+K`) — Présentation pure.
 * Consomme les résultats SQL fédérés (`FUNC_EP_SAV_recherche_globale`) fournis par la Zone Tampon hôte.
 */
@Component({
  selector: 'rjs-suite-command-palette',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SuiteBadgeComponent],
  host: {
    '(document:keydown)': 'onGlobalKeydown($event)',
  },
  styles: [`
    .suite-cmdk-backdrop {
      position: fixed;
      inset: 0;
      z-index: 900;
      background: color-mix(in srgb, var(--ink) 42%, transparent);
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding: 10vh var(--ecart-16) var(--ecart-16);
    }
    .suite-cmdk-dialog {
      width: min(640px, 100%);
      max-height: 72vh;
      display: flex;
      flex-direction: column;
      background: var(--bpm-surface, var(--raised-surface));
      border: var(--trait-1) solid var(--bpm-line, var(--card-border));
      border-radius: var(--a-radius, var(--radius-lg));
      box-shadow: var(--bpm-shadow, var(--card-shadow));
      overflow: hidden;
    }
    .suite-cmdk-head {
      display: flex;
      align-items: center;
      gap: var(--ecart-10);
      padding: var(--ecart-12) var(--ecart-16);
      border-bottom: var(--trait-1) solid var(--bpm-line, var(--line));
    }
    .suite-cmdk-input {
      flex: 1;
      border: 0;
      outline: none;
      background: transparent;
      color: var(--bpm-text, var(--ink));
      font-size: var(--fs-md);
      font-family: var(--font-sans);
    }
    .suite-cmdk-close {
      height: var(--control-compact-height);
      padding: 0 var(--ecart-10);
      border-radius: 6px;
      border: var(--trait-1) solid var(--control-line);
      background: var(--bpm-soft, var(--soft));
      color: var(--bpm-text, var(--ink));
      font-size: var(--fs-xs);
      cursor: pointer;
    }
    .suite-cmdk-list {
      overflow-y: auto;
      padding: var(--ecart-8);
      display: flex;
      flex-direction: column;
      gap: var(--ecart-4);
    }
    .suite-cmdk-item {
      width: 100%;
      text-align: left;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--ecart-10);
      padding: var(--ecart-10) var(--ecart-12);
      border-radius: var(--radius-md);
      border: var(--trait-1) solid transparent;
      background: transparent;
      color: var(--bpm-text, var(--ink));
      cursor: pointer;
    }
    .suite-cmdk-item:hover,
    .suite-cmdk-item:focus-visible {
      background: var(--astra-wash, var(--hover-surface));
      border-color: var(--astra-keyline, var(--line));
      outline: none;
    }
    .suite-cmdk-title {
      font-size: var(--fs-sm);
      font-weight: var(--fw-semibold);
      display: block;
    }
    .suite-cmdk-sub {
      font-size: var(--fs-xs);
      color: var(--bpm-muted, var(--board-card-muted));
      display: block;
    }
    .suite-cmdk-code {
      font-family: var(--font-mono);
      font-size: var(--fs-xs);
      color: var(--astra-link, var(--identity-formation-site));
      margin-right: var(--ecart-6);
    }
    .suite-cmdk-empty {
      margin: 0;
      padding: var(--ecart-18);
      text-align: center;
      font-size: var(--fs-sm);
      color: var(--bpm-muted, var(--board-card-muted));
    }
  `],
  template: `
    @if (open()) {
      <div
        class="suite-cmdk-backdrop"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        [attr.aria-label]="title()"
        (click)="onBackdropClick($event)"
        (keydown.escape)="closed.emit()"
      >
        <div class="suite-cmdk-dialog">
          <div class="suite-cmdk-head">
            <input
              type="search"
              class="suite-cmdk-input"
              autofocus
              [value]="query()"
              [placeholder]="placeholder()"
              [attr.aria-label]="title()"
              (input)="onQueryInput($event)"
            />
            <button type="button" class="suite-cmdk-close" (click)="closed.emit()">
              {{ closeLabel() }}
            </button>
          </div>

          <div class="suite-cmdk-list" role="listbox" [attr.aria-label]="title()">
            @if (!query().trim()) {
              <p class="suite-cmdk-empty">{{ hintText() }}</p>
            } @else if (results().length === 0 && !loading()) {
              <p class="suite-cmdk-empty">{{ emptyText() }}</p>
            } @else {
              @for (item of results(); track item.entityType + ':' + item.id) {
                <button
                  type="button"
                  role="option"
                  [attr.aria-selected]="false"
                  class="suite-cmdk-item"
                  (click)="selectItem.emit(item)"
                >
                  <span>
                    <span class="suite-cmdk-title">
                      <span class="suite-cmdk-code">{{ item.code }}</span>
                      {{ item.title }}
                    </span>
                    @if (item.subtitle) {
                      <span class="suite-cmdk-sub">{{ item.subtitle }}</span>
                    }
                  </span>
                  <rjs-suite-badge [label]="item.entityType" [tone]="toneOf(item.entityType)" />
                </button>
              }
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class SuiteCommandPaletteComponent {
  readonly open = input(false);
  readonly title = input('');
  readonly placeholder = input('');
  readonly hintText = input('');
  readonly emptyText = input('');
  readonly closeLabel = input('');
  readonly loading = input(false);
  readonly results = input<readonly SuiteSearchResult[]>([]);

  readonly openRequested = output<void>();
  readonly closed = output<void>();
  readonly queryChange = output<string>();
  readonly selectItem = output<SuiteSearchResult>();

  protected readonly query = signal('');

  protected onGlobalKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (this.open()) {
        this.closed.emit();
      } else {
        this.query.set('');
        this.openRequested.emit();
      }
      return;
    }
    if (event.key === 'Escape' && this.open()) {
      event.preventDefault();
      this.closed.emit();
    }
  }

  protected onQueryInput(event: Event): void {
    const val = inputValue(event);
    this.query.set(val);
    this.queryChange.emit(val);
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closed.emit();
  }

  protected toneOf(entityType: string): SuiteTone {
    if (entityType === 'ticket') return 'danger';
    if (entityType === 'risk') return 'warn';
    if (entityType === 'kb') return 'ok';
    if (entityType === 'tool') return 'accent';
    return 'info';
  }
}
