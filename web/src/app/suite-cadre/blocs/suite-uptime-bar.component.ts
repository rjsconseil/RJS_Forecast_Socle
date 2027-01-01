import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { percentText } from '../../core/format';
import type { SuiteUptimeDay } from '../contrat/suite-display';
import { SUITE_DAYS, suiteState } from '../contrat/suite-states';
import { suiteMoment } from './suite-moment.pipe';

/** Sans mesure, trente cases vides disent la période attendue. */
const EMPTY_DAYS: readonly SuiteUptimeDay[] = Array.from({ length: 30 }, () => ({ date: '', status: 'empty' }));
/** La part de chaque case laissée vide, pour séparer deux jours. */
const GAP = 0.2;

/**
 * Poupée 6 · une case par jour : vert, orange, rouge, ou vide quand rien n'a été mesuré. Au survol, la case dit son jour et
 * son état. Dessinée en SVG, sans bibliothèque.
 */
@Component({
  selector: 'rjs-suite-uptime-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="suite-uptime">
      <figcaption class="suite-uptime-head">
        <span class="suite-uptime-label">{{ label() }}</span>
        @if (summary()) {
          <strong class="suite-uptime-summary">{{ summary() }}</strong>
        }
      </figcaption>
      <svg class="suite-uptime-svg" role="img" focusable="false" [attr.aria-label]="ariaLabel()">
        @for (seg of segments(); track $index) {
          <rect class="suite-uptime-seg" [attr.data-status]="seg.status" [attr.x]="seg.x" y="2" [attr.width]="seg.width" height="26" rx="2">
            <title>{{ seg.tooltip }}</title>
          </rect>
        }
      </svg>
    </figure>
  `,
  styles: [`
    .suite-uptime {
      display: flex;
      flex-direction: column;
      gap: var(--ecart-8);
      margin: 0;
      padding: var(--ecart-12) var(--ecart-14);
      border: var(--trait-1) solid var(--bpm-line);
      border-radius: var(--a-radius-sm);
      background: var(--bpm-surface);
    }
    .suite-uptime-head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--ecart-8);
    }
    .suite-uptime-label {
      color: var(--bpm-muted);
      font-size: var(--fs-xs);
      font-weight: var(--fw-semibold);
    }
    .suite-uptime-summary {
      color: var(--bpm-text);
      font-size: var(--fs-sm);
      font-weight: var(--fw-bold);
      font-variant-numeric: tabular-nums;
    }
    .suite-uptime-svg {
      display: block;
      width: 100%;
      height: 30px;
    }
    .suite-uptime-seg {
      fill: var(--bpm-line);
    }
    .suite-uptime-seg[data-status='ok'] { fill: var(--status-success); }
    .suite-uptime-seg[data-status='warn'] { fill: var(--status-warning); }
    .suite-uptime-seg[data-status='fail'] { fill: var(--status-danger); }
  `],
})
export class SuiteUptimeBarComponent {
  readonly label = input.required<string>();
  readonly summary = input('');
  readonly days = input<readonly SuiteUptimeDay[]>([]);

  protected readonly segments = computed(() => {
    const days = this.days().length > 0 ? this.days() : EMPTY_DAYS;
    const step = 100 / days.length;
    return days.map((day, index) => ({
      status: day.status,
      x: `${index * step}%`,
      width: `${step * (1 - GAP)}%`,
      tooltip: [day.date && suiteMoment(day.date), suiteState(SUITE_DAYS, day.status).label,
        day.availabilityPct === undefined || day.availabilityPct === null ? '' : percentText(day.availabilityPct), day.detail]
        .filter(Boolean).join(' · '),
    }));
  });

  protected readonly ariaLabel = computed(() => (this.summary() ? `${this.label()} : ${this.summary()}` : this.label()));
}
