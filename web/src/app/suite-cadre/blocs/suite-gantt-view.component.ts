import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TextePipe } from '../../core/textes';
import type { SuiteGanttItem, SuiteTone } from '../contrat/suite-display';
import { suiteState, type SuiteStates } from '../contrat/suite-states';
import { SuiteBadgeComponent } from './suite-badge.component';
import { suiteMoment } from './suite-moment.pipe';

interface GanttProjectedRow {
  readonly item: SuiteGanttItem;
  readonly leftPct: number;
  readonly widthPct: number;
  /** Ses deux dates, au format du site. */
  readonly window: string;
  readonly state: { readonly label: string; readonly tone: SuiteTone };
}

const toEpochDay = (iso: string): number => {
  const ts = Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(ts) ? Math.floor(ts / 86_400_000) : 0;
};

/**
 * Poupée 6 · le calendrier en barres (Gantt) : chaque tâche à sa place dans le temps, ses jalons, et l'alerte quand des
 * tâches s'attendent en rond. Les dates, les retards et les cycles viennent de la base ; le bloc ne fait que dessiner.
 */
@Component({
  selector: 'rjs-suite-gantt-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteBadgeComponent],
  styles: [`
    .suite-gantt-wrap {
      display: flex;
      flex-direction: column;
      gap: var(--ecart-12);
    }
    .suite-gantt-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--ecart-8);
    }
    .suite-gantt-title {
      margin: 0;
      font-size: var(--fs-md);
      font-weight: var(--fw-bold);
      color: var(--bpm-text, var(--ink));
    }
    .suite-gantt-cycle {
      margin: 0;
      padding: var(--ecart-10) var(--ecart-12);
      border-radius: var(--radius-md);
      background: var(--status-danger-surface);
      color: var(--status-danger);
      border: var(--trait-1) solid color-mix(in srgb, var(--status-danger) 35%, transparent);
      font-size: var(--fs-xs);
      font-weight: var(--fw-semibold);
    }
    .suite-gantt-row {
      display: grid;
      grid-template-columns: minmax(190px, 260px) minmax(0, 1fr) auto;
      align-items: center;
      gap: var(--ecart-12);
      padding: var(--ecart-8) var(--ecart-10);
      border-bottom: var(--trait-1) solid var(--bpm-line, var(--line));
    }
    .suite-gantt-label {
      background: transparent;
      border: 0;
      padding: 0;
      text-align: left;
      cursor: pointer;
      color: var(--bpm-text, var(--ink));
      display: flex;
      flex-direction: column;
      gap: var(--ecart-2);
    }
    .suite-gantt-code {
      font-family: var(--font-mono);
      font-size: var(--fs-xs);
      color: var(--astra-link, var(--identity-formation-site));
      font-weight: var(--fw-semibold);
    }
    .suite-gantt-meta {
      font-size: var(--fs-xs);
      color: var(--bpm-muted, var(--board-card-muted));
    }
    .suite-gantt-track {
      position: relative;
      height: 22px;
      border-radius: var(--radius-pill);
      background: var(--bpm-soft, var(--soft));
      border: var(--trait-1) solid var(--bpm-line, var(--line));
      overflow: hidden;
    }
    .suite-gantt-bar {
      position: absolute;
      top: 3px;
      bottom: 3px;
      border-radius: var(--radius-pill);
      background: var(--astra-iris, var(--identity-formation-site));
      min-width: 10px;
    }
    .suite-gantt-bar.is-milestone {
      background: var(--teinte-patrimoine, var(--astra-iris));
    }
    .suite-gantt-bar[data-tone='ok'] {
      background: var(--status-success);
    }
    .suite-gantt-bar[data-tone='danger'] {
      background: var(--status-danger);
    }
    .suite-gantt-empty {
      margin: 0;
      font-size: var(--fs-sm);
      color: var(--bpm-muted, var(--board-card-muted));
    }
    .suite-gantt-badges {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ecart-6);
      align-items: center;
    }
    @media (max-width: 720px) {
      .suite-gantt-row {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `],
  template: `
    <section class="suite-gantt-wrap">
      <header class="suite-gantt-head">
        <h3 class="suite-gantt-title">{{ title() }}</h3>
        <div class="suite-gantt-badges">
          @if (windowLabel()) {
            <rjs-suite-badge [label]="windowLabel()" tone="neutral" />
          }
          @if (criticalLabel()) {
            <rjs-suite-badge [label]="criticalLabel()" [tone]="criticalCount() > 0 ? 'warn' : 'ok'" />
          }
        </div>
      </header>

      @if (hasCycle()) {
        <p class="suite-gantt-cycle" role="alert">{{ cycleAlertText() }}</p>
      }

      @for (row of projectedRows(); track row.item.id) {
        <div class="suite-gantt-row">
          <button type="button" class="suite-gantt-label" (click)="selectProject.emit(row.item.projectId)">
            <span class="suite-gantt-code">{{ row.item.projectCode }} · {{ row.item.code }}</span>
            <strong>{{ row.item.title }}</strong>
            <span class="suite-gantt-meta">
              {{ row.window }}
              @if (row.item.dependsOnCode) {
                · ← {{ row.item.dependsOnCode }}
              }
            </span>
          </button>

          <div class="suite-gantt-track" [attr.title]="row.window">
            <div
              class="suite-gantt-bar"
              [class.is-milestone]="row.item.isMilestone"
              [attr.data-tone]="row.state.tone"
              [style.left.%]="row.leftPct"
              [style.width.%]="row.widthPct"
            ></div>
          </div>

          <div class="suite-gantt-badges">
            <rjs-suite-badge [label]="row.state.label" [tone]="row.state.tone" />
            <rjs-suite-badge [label]="'libelle.suite.bloc.jours' | texte: { nombre: row.item.durationDays }" />
          </div>
        </div>
      } @empty {
        <p class="suite-gantt-empty">{{ emptyText() }}</p>
      }
    </section>
  `,
})
export class SuiteGanttViewComponent {
  readonly items = input<readonly SuiteGanttItem[]>([]);
  /** Les états d'une tâche, tels que l'application les nomme. */
  readonly states = input<SuiteStates>({});
  readonly title = input('');
  readonly cycleAlertText = input('');
  readonly criticalLabel = input('');
  readonly emptyText = input('');

  readonly selectProject = output<string>();

  protected readonly hasCycle = computed(() => this.items().some((i) => i.hasCycle));
  protected readonly criticalCount = computed(() => this.items().filter((i) => i.isCritical).length);

  protected readonly bounds = computed(() => {
    const list = this.items();
    if (!list.length) return null;
    let minD = Number.POSITIVE_INFINITY;
    let maxD = Number.NEGATIVE_INFINITY;
    let minIso = list[0].startDate;
    let maxIso = list[0].endDate;
    for (const it of list) {
      const s = toEpochDay(it.startDate);
      const e = toEpochDay(it.endDate);
      if (s < minD) { minD = s; minIso = it.startDate; }
      if (e > maxD) { maxD = e; maxIso = it.endDate; }
    }
    const span = Math.max(1, maxD - minD + 1);
    return { minD, span, minIso, maxIso };
  });

  protected readonly windowLabel = computed(() => {
    const b = this.bounds();
    return b ? `${suiteMoment(b.minIso)} → ${suiteMoment(b.maxIso)}` : '';
  });

  protected readonly projectedRows = computed<GanttProjectedRow[]>(() => {
    const b = this.bounds();
    if (!b) return [];
    return this.items().map((item) => {
      const s = toEpochDay(item.startDate);
      // Le dernier jour est travaillé : la barre va jusqu'à sa fin.
      const e = Math.max(s, toEpochDay(item.endDate)) + 1;
      const leftPct = Math.max(0, Math.min(95, ((s - b.minD) / b.span) * 100));
      const widthPct = Math.max(4, Math.min(100 - leftPct, ((e - s) / b.span) * 100));
      const { label, tone } = suiteState(this.states(), item.status);
      return {
        item, leftPct, widthPct,
        window: `${suiteMoment(item.startDate)} → ${suiteMoment(item.endDate)}`,
        state: { label, tone: item.hasCycle || item.isOverdue ? 'danger' : tone },
      };
    });
  });
}
