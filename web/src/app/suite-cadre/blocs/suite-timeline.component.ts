import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { SuiteTimelineItem } from '../contrat/suite-display';
import { SuiteBadgeComponent } from './suite-badge.component';
import { SuiteMomentPipe } from './suite-moment.pipe';

/** Poupée 6 · le fil : ce qui s'est passé, dans l'ordre où l'écran le donne. */
@Component({
  selector: 'rjs-suite-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SuiteBadgeComponent, SuiteMomentPipe],
  template: `
    @if (items().length === 0) {
      <p class="suite-muted">{{ emptyText() }}</p>
    } @else {
      <ol class="suite-timeline">
        @for (item of items(); track item.id) {
          <li class="suite-timeline-item" [attr.data-tone]="item.tone ?? 'neutral'">
            <div class="suite-timeline-head">
              @if (item.badge) {
                <rjs-suite-badge [label]="item.badge" [tone]="item.tone ?? 'neutral'" />
              }
              <strong class="suite-timeline-title">{{ item.title }}</strong>
              <time class="suite-timeline-at">{{ item.at | suiteMoment }}</time>
            </div>
            @if (item.detail) {
              <p class="suite-timeline-detail">{{ item.detail }}</p>
            }
            @if (item.author) {
              <span class="suite-timeline-author">{{ item.author }}</span>
            }
          </li>
        }
      </ol>
    }
  `,
  styles: [`
    .suite-timeline {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--ecart-10);
    }
    .suite-timeline-item {
      padding: var(--ecart-10) var(--ecart-12);
      border-left: 3px solid var(--line);
      background: var(--soft);
      border-radius: 0 var(--radius-md) var(--radius-md) 0;
      display: flex;
      flex-direction: column;
      gap: var(--ecart-4);
    }
    .suite-timeline-item[data-tone='ok'] { border-left-color: var(--status-success); }
    .suite-timeline-item[data-tone='warn'] { border-left-color: var(--status-warning); }
    .suite-timeline-item[data-tone='danger'] { border-left-color: var(--status-danger); }
    .suite-timeline-item[data-tone='info'] { border-left-color: var(--cyan-700); }
    .suite-timeline-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ecart-8);
    }
    .suite-timeline-title {
      font-size: var(--fs-sm);
      color: var(--ink);
    }
    .suite-timeline-at {
      margin-left: auto;
      font-size: var(--fs-xs);
      color: var(--board-card-muted);
    }
    .suite-timeline-detail {
      margin: 0;
      font-size: var(--fs-sm);
      color: var(--ink);
      white-space: pre-wrap;
    }
    .suite-timeline-author {
      font-size: var(--fs-xs);
      color: var(--board-card-muted);
    }
  `],
})
export class SuiteTimelineComponent {
  readonly items = input.required<readonly SuiteTimelineItem[]>();
  readonly emptyText = input('');
}
