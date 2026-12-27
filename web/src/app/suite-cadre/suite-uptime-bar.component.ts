import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { SuiteUptimeDay } from './suite-cadre.types';

const SEG_W = 8;
const SEG_GAP = 2;
const SEG_H = 26;

/**
 * Barre de disponibilité 30 jours en SVG natif (zéro dépendance externe, 100 % jetons Forecast).
 * Utilisée par OUT-SUP-02 (Disponibilité & SLO) et le Cockpit Programme.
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
      <svg
        class="suite-uptime-svg"
        [attr.viewBox]="viewBox()"
        role="img"
        focusable="false"
        [attr.aria-label]="ariaLabel()"
      >
        @for (seg of segments(); track seg.key) {
          <rect
            class="suite-uptime-seg"
            [attr.data-status]="seg.status"
            [attr.x]="seg.x"
            y="2"
            [attr.width]="segW"
            [attr.height]="segH"
            rx="2"
          >
            <title>{{ seg.tooltip }}</title>
          </rect>
        }
      </svg>
    </figure>
  `,
  styles: [`
    .suite-uptime {
      margin: 0;
      padding: var(--ecart-12) var(--ecart-14);
      border-radius: var(--a-radius-sm, var(--radius-lg));
      background: var(--bpm-surface, var(--raised-surface));
      border: var(--trait-1) solid var(--bpm-line, var(--card-border));
      display: flex;
      flex-direction: column;
      gap: var(--ecart-8);
    }
    .suite-uptime-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--ecart-8);
    }
    .suite-uptime-label {
      font-size: var(--fs-xs);
      font-weight: var(--fw-semibold);
      color: var(--bpm-muted, var(--board-card-muted));
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .suite-uptime-summary {
      font-family: var(--font-mono);
      font-size: var(--fs-sm);
      font-weight: var(--fw-bold);
      color: var(--bpm-text, var(--ink));
      font-variant-numeric: tabular-nums;
    }
    .suite-uptime-svg {
      display: block;
      width: 100%;
      height: 30px;
    }
    .suite-uptime-seg {
      fill: var(--bpm-line, var(--line));
    }
    .suite-uptime-seg[data-status='ok'] { fill: var(--status-success); }
    .suite-uptime-seg[data-status='warn'] { fill: var(--status-warning); }
    .suite-uptime-seg[data-status='fail'] { fill: var(--status-danger); }
  `],
})
export class SuiteUptimeBarComponent {
  protected readonly segW = SEG_W;
  protected readonly segH = SEG_H;

  readonly label = input.required<string>();
  readonly summary = input('');
  readonly days = input<readonly SuiteUptimeDay[]>([]);

  protected readonly segments = computed(() => {
    const list = this.days();
    const effective: SuiteUptimeDay[] = list.length > 0
      ? [...list]
      : Array.from({ length: 30 }, (_, idx) => ({ date: `J-${30 - idx}`, status: 'empty' as const }));
    return effective.map((d, i) => {
      const pct = d.availabilityPct !== undefined && d.availabilityPct !== null ? ` · ${d.availabilityPct}%` : '';
      const detail = d.detail ? ` · ${d.detail}` : '';
      return {
        key: `${d.date}-${i}`,
        x: i * (SEG_W + SEG_GAP),
        status: d.status,
        tooltip: `${d.date} · ${d.status}${pct}${detail}`,
      };
    });
  });

  protected readonly viewBox = computed(() => {
    const n = Math.max(1, this.segments().length);
    const width = n * SEG_W + (n - 1) * SEG_GAP;
    return `0 0 ${width} ${SEG_H + 4}`;
  });

  protected readonly ariaLabel = computed(() =>
    this.summary() ? `${this.label()} : ${this.summary()}` : this.label(),
  );
}
