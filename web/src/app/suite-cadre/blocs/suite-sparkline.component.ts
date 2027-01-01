import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import type { SuiteTone } from '../contrat/suite-display';
import { suiteFigure } from './suite-figure.pipe';

const VIEW_W = 240;
const VIEW_H = 64;
const PAD_X = 6;
const PAD_Y = 8;
const PLOT_W = VIEW_W - PAD_X * 2;
const PLOT_H = VIEW_H - PAD_Y * 2;
const BOTTOM_Y = VIEW_H - PAD_Y;
const MID_Y = VIEW_H / 2;

const round2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Poupée 6 · une courbe : les dernières mesures, la plus récente écrite en clair, et jusqu'à deux seuils qui alertent.
 * Dessinée en SVG, sans bibliothèque.
 */
@Component({
  selector: 'rjs-suite-sparkline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    <figure class="suite-sparkline" [attr.data-tone]="tone()">
      <figcaption class="suite-sparkline-head">
        <span class="suite-sparkline-label">{{ label() }}</span>
        <strong class="suite-sparkline-value">{{ lastValueDisplay() }}</strong>
      </figcaption>
      @if (chart(); as c) {
        <svg
          class="suite-sparkline-svg"
          viewBox="0 0 240 64"
          role="img"
          focusable="false"
          [attr.aria-label]="ariaLabel()"
        >
          <polygon class="suite-sparkline-area" [attr.points]="c.areaPoints" />
          @if (c.warnY !== null) {
            <line
              class="suite-sparkline-threshold suite-sparkline-threshold-warn"
              [attr.x1]="padX"
              [attr.x2]="maxX"
              [attr.y1]="c.warnY"
              [attr.y2]="c.warnY"
            />
          }
          @if (c.critY !== null) {
            <line
              class="suite-sparkline-threshold suite-sparkline-threshold-crit"
              [attr.x1]="padX"
              [attr.x2]="maxX"
              [attr.y1]="c.critY"
              [attr.y2]="c.critY"
            />
          }
          <polyline class="suite-sparkline-line" [attr.points]="c.linePoints" />
          <circle class="suite-sparkline-dot" [attr.cx]="c.lastX" [attr.cy]="c.lastY" r="3" />
        </svg>
      } @else {
        <span class="suite-sparkline-none">{{ 'libelle.suite.bloc.sans-mesure' | texte }}</span>
      }
      @if (hint()) {
        <span class="suite-sparkline-hint">{{ hint() }}</span>
      }
    </figure>
  `,
  styles: [`
    .suite-sparkline {
      --spark-color: var(--slate-600);
      margin: 0;
      padding: var(--ecart-12) var(--ecart-14);
      border-radius: var(--radius-lg);
      background: var(--raised-surface);
      border: var(--trait-1) solid var(--card-border);
      box-shadow: var(--card-shadow);
      display: flex;
      flex-direction: column;
      gap: var(--ecart-8);
    }
    .suite-sparkline[data-tone='info'] { --spark-color: var(--cyan-700); }
    .suite-sparkline[data-tone='accent'] { --spark-color: var(--indigo-700); }
    .suite-sparkline[data-tone='ok'] { --spark-color: var(--status-success); }
    .suite-sparkline[data-tone='warn'] { --spark-color: var(--status-warning); }
    .suite-sparkline[data-tone='danger'] { --spark-color: var(--status-danger); }
    .suite-sparkline-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--ecart-8);
    }
    .suite-sparkline-label {
      font-size: var(--fs-xs);
      font-weight: var(--fw-semibold);
      color: var(--board-card-muted);
      text-transform: uppercase;
      letter-spacing: 0.03em;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .suite-sparkline-value {
      font-size: var(--fs-sm);
      font-weight: var(--fw-bold);
      color: var(--ink);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .suite-sparkline-svg {
      display: block;
      width: 100%;
      height: auto;
      overflow: visible;
    }
    .suite-sparkline-area {
      fill: var(--spark-color);
      fill-opacity: 0.14;
      stroke: none;
    }
    .suite-sparkline-line {
      fill: none;
      stroke: var(--spark-color);
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .suite-sparkline-dot {
      fill: var(--spark-color);
    }
    .suite-sparkline-threshold {
      fill: none;
      stroke-width: 1.25;
      stroke-dasharray: 4 3;
    }
    .suite-sparkline-threshold-warn {
      stroke: var(--status-warning);
    }
    .suite-sparkline-threshold-crit {
      stroke: var(--status-danger);
      stroke-dasharray: 2 2;
    }
    .suite-sparkline-none,
    .suite-sparkline-hint {
      font-size: var(--fs-xs);
      color: var(--board-card-muted);
    }
  `],
})
export class SuiteSparklineComponent {
  protected readonly padX = PAD_X;
  protected readonly maxX = VIEW_W - PAD_X;

  readonly label = input.required<string>();
  readonly points = input<readonly number[]>([]);
  readonly unit = input<string>('');
  /** La dernière mesure déjà écrite, quand son unité ne se lit pas telle quelle. */
  readonly valueText = input('');
  readonly hint = input('');
  readonly tone = input<SuiteTone>('neutral');
  readonly thresholdWarn = input<number | null>(null);
  readonly thresholdCrit = input<number | null>(null);

  protected readonly cleanPoints = computed(() =>
    this.points().filter((n) => Number.isFinite(n)),
  );

  protected readonly chart = computed(() => {
    const vals = this.cleanPoints();
    if (vals.length === 0) return null;

    const warn = this.thresholdWarn();
    const crit = this.thresholdCrit();
    const hasWarn = warn !== null && Number.isFinite(warn);
    const hasCrit = crit !== null && Number.isFinite(crit);
    const domain = [...vals];
    if (hasWarn) domain.push(warn);
    if (hasCrit) domain.push(crit);

    const min = Math.min(...domain);
    const max = Math.max(...domain);
    const span = max - min;
    const mapY = (v: number): number =>
      span === 0 ? MID_Y : round2(PAD_Y + (1 - (v - min) / span) * PLOT_H);

    const pts =
      vals.length === 1
        ? [
            { x: PAD_X, y: mapY(vals[0]) },
            { x: VIEW_W - PAD_X, y: mapY(vals[0]) },
          ]
        : vals.map((v, i) => ({
            x: round2(PAD_X + (i / (vals.length - 1)) * PLOT_W),
            y: mapY(v),
          }));

    const linePoints = pts.map((p) => `${p.x},${p.y}`).join(' ');
    const first = pts[0];
    const last = pts[pts.length - 1];
    return {
      linePoints,
      areaPoints: `${linePoints} ${last.x},${BOTTOM_Y} ${first.x},${BOTTOM_Y}`,
      lastX: last.x,
      lastY: last.y,
      warnY: hasWarn ? mapY(warn) : null,
      critY: hasCrit ? mapY(crit) : null,
    };
  });

  protected readonly lastValueDisplay = computed(() => {
    const vals = this.cleanPoints();
    if (vals.length === 0) return '—';
    if (this.valueText()) return this.valueText();
    const u = this.unit().trim();
    return `${suiteFigure(vals[vals.length - 1])}${u && ` ${u}`}`;
  });

  protected readonly ariaLabel = computed(() => `${this.label()} : ${this.lastValueDisplay()}`);
}
