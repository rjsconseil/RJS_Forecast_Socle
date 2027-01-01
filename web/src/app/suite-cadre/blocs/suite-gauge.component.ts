import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { percentText } from '../../core/format';
import type { SuiteTone } from '../contrat/suite-display';

const clampPct = (v: number): number => {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, Math.round(v * 100) / 100));
};

/**
 * Poupée 6 · une jauge : une part de 0 à 100, le repère de sa cible et une précision. Dessinée en SVG, sans bibliothèque.
 */
@Component({
  selector: 'rjs-suite-gauge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="suite-gauge" [attr.data-tone]="tone()">
      <div class="suite-gauge-head">
        <span class="suite-gauge-label">{{ label() }}</span>
        <strong class="suite-gauge-value">{{ displayValue() }}</strong>
      </div>
      <svg
        class="suite-gauge-svg"
        role="progressbar"
        focusable="false"
        aria-valuemin="0"
        aria-valuemax="100"
        [attr.aria-label]="label()"
        [attr.aria-valuenow]="clampedValue()"
        [attr.aria-valuetext]="displayValue()"
      >
        <rect class="suite-gauge-track" x="0" y="6" width="100%" height="8" rx="4" />
        <rect class="suite-gauge-fill" x="0" y="6" [attr.width]="clampedValue() + '%'" height="8" rx="4" />
        @if (targetX() !== null) {
          <line
            class="suite-gauge-target"
            [attr.x1]="targetX()"
            [attr.x2]="targetX()"
            y1="2"
            y2="18"
          />
        }
      </svg>
      @if (hint()) {
        <span class="suite-gauge-hint">{{ hint() }}</span>
      }
    </div>
  `,
  styles: [`
    .suite-gauge {
      --gauge-color: var(--slate-600);
      padding: var(--ecart-12) var(--ecart-14);
      border-radius: var(--radius-lg);
      background: var(--raised-surface);
      border: var(--trait-1) solid var(--card-border);
      box-shadow: var(--card-shadow);
      display: flex;
      flex-direction: column;
      gap: var(--ecart-6);
    }
    .suite-gauge[data-tone='info'] { --gauge-color: var(--cyan-700); }
    .suite-gauge[data-tone='accent'] { --gauge-color: var(--indigo-700); }
    .suite-gauge[data-tone='ok'] { --gauge-color: var(--status-success); }
    .suite-gauge[data-tone='warn'] { --gauge-color: var(--status-warning); }
    .suite-gauge[data-tone='danger'] { --gauge-color: var(--status-danger); }
    .suite-gauge-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--ecart-8);
    }
    .suite-gauge-label {
      font-size: var(--fs-xs);
      font-weight: var(--fw-semibold);
      color: var(--board-card-muted);
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .suite-gauge-value {
      font-size: var(--fs-sm);
      font-weight: var(--fw-bold);
      color: var(--ink);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .suite-gauge-svg {
      display: block;
      width: 100%;
      height: 20px;
      overflow: visible;
    }
    .suite-gauge-track {
      fill: var(--progress-track);
    }
    .suite-gauge-fill {
      fill: var(--gauge-color);
      transition: width var(--ease-fast);
    }
    .suite-gauge-target {
      stroke: var(--ink);
      stroke-width: 2;
      stroke-linecap: round;
    }
    .suite-gauge-hint {
      font-size: var(--fs-xs);
      color: var(--board-card-muted);
    }
  `],
})
export class SuiteGaugeComponent {
  readonly label = input.required<string>();
  readonly value = input<number>(0);
  readonly target = input<number | null>(null);
  readonly formattedValue = input<string>('');
  readonly hint = input<string>('');
  readonly tone = input<SuiteTone>('neutral');

  protected readonly clampedValue = computed(() => clampPct(this.value()));

  protected readonly targetX = computed(() => {
    const t = this.target();
    if (t === null || !Number.isFinite(t)) return null;
    return `${clampPct(t)}%`;
  });

  protected readonly displayValue = computed(() => {
    const fmt = this.formattedValue().trim();
    return fmt || percentText(this.clampedValue());
  });
}
