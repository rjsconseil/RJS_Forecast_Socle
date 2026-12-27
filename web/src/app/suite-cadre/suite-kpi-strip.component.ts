import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { SuiteKpi } from './suite-cadre.types';

/** Bandeau de cartes KPI générique du Cadre 1 (`suite-cadre`). */
@Component({
  selector: 'rjs-suite-kpi-strip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="suite-kpi-grid" role="list">
      @for (kpi of items(); track kpi.id) {
        <article
          class="suite-kpi-card"
          role="listitem"
          [attr.tabindex]="kpi.clickable ? 0 : null"
          [attr.data-tone]="kpi.tone ?? 'neutral'"
          [class.suite-kpi-clickable]="kpi.clickable"
          (click)="onCardClick(kpi)"
          (keydown.enter)="onCardClick(kpi)"
        >
          <span class="suite-kpi-label">{{ kpi.label }}</span>
          <strong class="suite-kpi-value">{{ kpi.value }}</strong>
          @if (kpi.hint) {
            <span class="suite-kpi-hint">{{ kpi.hint }}</span>
          }
        </article>
      }
    </div>
  `,
  styles: [`
    .suite-kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: var(--ecart-12);
    }
    .suite-kpi-card {
      display: flex;
      flex-direction: column;
      gap: var(--ecart-4);
      padding: var(--ecart-14) var(--ecart-16);
      border-radius: var(--radius-lg);
      background: var(--raised-surface);
      border: var(--trait-1) solid var(--card-border);
      border-top-width: 3px;
      box-shadow: var(--card-shadow);
      transition: transform var(--ease-fast), border-color var(--ease-fast);
    }
    .suite-kpi-card[data-tone='info'] { border-top-color: var(--cyan-700); }
    .suite-kpi-card[data-tone='accent'] { border-top-color: var(--indigo-700); }
    .suite-kpi-card[data-tone='ok'] { border-top-color: var(--status-success); }
    .suite-kpi-card[data-tone='warn'] { border-top-color: var(--status-warning); }
    .suite-kpi-card[data-tone='danger'] { border-top-color: var(--status-danger); }
    .suite-kpi-clickable { cursor: pointer; }
    .suite-kpi-clickable:hover { transform: translateY(var(--card-lift)); border-color: var(--card-border-hover); }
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
    }
    .suite-kpi-hint {
      font-size: var(--fs-xs);
      color: var(--board-card-muted);
    }
  `],
})
export class SuiteKpiStripComponent {
  readonly items = input.required<readonly SuiteKpi[]>();
  readonly selectKpi = output<SuiteKpi>();

  protected onCardClick(kpi: SuiteKpi): void {
    if (kpi.clickable) this.selectKpi.emit(kpi);
  }
}
