import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { suiteAddress } from '../contrat/suite-application';
import type { SuiteKpi } from '../contrat/suite-display';
import { suiteWritten } from './suite-figure.pipe';

/**
 * Poupée 6 · les chiffres clés d'un écran, en tête de son état des lieux. Un chiffre qui nomme un outil (`tool`) y mène :
 * c'est là qu'on le comprend et qu'on agit dessus.
 */
@Component({
  selector: 'rjs-suite-kpi-strip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink],
  template: `
    <ng-template #figure let-kpi>
      <span class="suite-kpi-label">{{ kpi.label }}</span>
      <strong class="suite-kpi-value">{{ written(kpi.value) }}</strong>
      @if (kpi.hint) {
        <span class="suite-kpi-hint">{{ kpi.hint }}</span>
      }
    </ng-template>

    <div class="suite-kpi-grid" role="list" [attr.data-count]="items().length">
      @for (kpi of items(); track kpi.id) {
        <div role="listitem">
          @if (addressOf(kpi); as address) {
            <a class="suite-kpi-card suite-kpi-link" [attr.data-tone]="kpi.tone ?? 'neutral'" [routerLink]="address">
              <ng-container [ngTemplateOutlet]="figure" [ngTemplateOutletContext]="{ $implicit: kpi }" />
            </a>
          } @else {
            <div class="suite-kpi-card" [attr.data-tone]="kpi.tone ?? 'neutral'">
              <ng-container [ngTemplateOutlet]="figure" [ngTemplateOutletContext]="{ $implicit: kpi }" />
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .suite-kpi-grid {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ecart-12);
    }
    /* Quatre par ligne, ou trois quand le compte tombe juste : la dernière ligne n'a jamais de trou. */
    .suite-kpi-grid > * {
      display: flex;
      flex: 1 1 max(22%, 150px);
      min-width: 0;
    }
    .suite-kpi-grid:is([data-count='3'], [data-count='5'], [data-count='6'], [data-count='9']) > * {
      flex-basis: max(30%, 150px);
    }
    .suite-kpi-card {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: var(--ecart-4);
      min-width: 0;
      padding: var(--ecart-14) var(--ecart-16);
      border-radius: var(--radius-lg);
      background: var(--raised-surface);
      border: var(--trait-1) solid var(--card-border);
      border-top-width: 3px;
      box-shadow: var(--card-shadow);
      color: inherit;
      text-decoration: none;
      transition: transform var(--ease-fast), border-color var(--ease-fast);
    }
    .suite-kpi-card[data-tone='info'] { border-top-color: var(--cyan-700); }
    .suite-kpi-card[data-tone='accent'] { border-top-color: var(--indigo-700); }
    .suite-kpi-card[data-tone='ok'] { border-top-color: var(--status-success); }
    .suite-kpi-card[data-tone='warn'] { border-top-color: var(--status-warning); }
    .suite-kpi-card[data-tone='danger'] { border-top-color: var(--status-danger); }
    .suite-kpi-link:hover { transform: translateY(var(--card-lift)); border-color: var(--card-border-hover); }
    .suite-kpi-label {
      font-size: var(--fs-xs);
      font-weight: var(--fw-semibold);
      color: var(--board-card-muted);
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .suite-kpi-value {
      font-size: var(--fs-2xl);
      font-weight: var(--fw-bold);
      color: var(--ink);
      line-height: var(--lh-tight);
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
    .suite-kpi-hint {
      font-size: var(--fs-xs);
      color: var(--board-card-muted);
    }
  `],
})
export class SuiteKpiStripComponent {
  protected readonly written = suiteWritten;
  readonly items = input.required<readonly SuiteKpi[]>();

  protected addressOf(kpi: SuiteKpi): string | null {
    return kpi.tool ? suiteAddress(kpi.tool) : null;
  }
}
