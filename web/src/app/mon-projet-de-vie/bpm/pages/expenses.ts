import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { CentsPipe, ShortDatePipe, SignedCentsPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { BpmPageContext } from '../../../platform/page-context';
import { BpmAmount } from '../ui/amount';
import { BpmCapDialog } from '../ui/cap-dialog';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmCapGauge } from '../ui/caps';
import { BpmEntryFlow } from '../ui/entry-flow';
import { BpmLineDetail } from '../ui/line-detail';
import { BpmPageFrame } from '../ui/page-frame';
import { BpmQuickSettle } from '../ui/quick-settle';
import { BpmState } from '../ui/state';
import { BpmExpensesController } from './expenses.controller';
import { inputValue, detailsOpen } from '../../../shared/dom-events';

/**
 * Dépenses / Mouvements de la période : Présentation pure composée avec `BpmExpensesController` (Zone Tampon).
 */
@Component({
  selector: 'bpm-page-expenses',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, BpmAmount, BpmQuickSettle, FormsModule, BpmRouterLink, BpmPageFrame, BpmState, BpmLineDetail, BpmEntryFlow, BpmCapGauge, BpmCapDialog, SignedCentsPipe, CentsPipe, ShortDatePipe],
  providers: [BpmPageContext, BpmExpensesController],
  styleUrls: ['../ref-styles/bpm-pages.scss', '../ref-styles/bpm-money.scss', '../ref-styles/bpm-expenses.page.scss', './bpm-money-page.scss', './vision-workspace.scss'],
  templateUrl: './expenses.html',
  styles: `
    :host { display: block; }
    .expense-direction { display: grid; gap: var(--ecart-8); align-content: start; }
    .expense-active-filters { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ecart-6); margin: var(--ecart-8) 0 0; }
    .expense-active-filters .chip { display: inline-flex; align-items: center; gap: 4px; }
    .expense-active-filters .x { border: 0; background: none; padding: 0 0 0 4px; cursor: pointer; font: inherit; color: inherit; min-height: 0; }
    .expense-group h2 a { color: inherit; text-decoration: none; }
    .expense-group h2 a:hover { text-decoration: underline; }
    .expense-center-heading bpm-cap-gauge { margin-top: var(--ecart-6); }
    .mpv-cap-trigger {
      display: block; max-width: 100%; width: 100%; border: 0; background: transparent;
      text-align: start; color: var(--astra-iris, var(--app-accent)); font: inherit;
      padding: var(--ecart-6); border-radius: var(--radius-sm); cursor: pointer;
    }
    .mpv-cap-trigger:hover, .mpv-cap-trigger:focus-visible { background: var(--soft); outline: 1px solid currentColor; }
    .mpv-cap-trigger:disabled { cursor: progress; }
    .mpv-cap-trigger small { font-weight: 600; }
    .expense-caps-alert { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ecart-6) var(--ecart-12); padding: var(--ecart-10) var(--ecart-16); border: 1px solid color-mix(in srgb, var(--status-danger) 40%, var(--line)); border-radius: var(--radius-sm); background: var(--status-danger-surface); color: var(--status-danger); }
    .expense-caps-alert a { margin-left: auto; font-weight: var(--fw-semibold); }
    .expense-caps-item { color: var(--ink); }
  `,
})
export class BpmExpensesPage {
  protected readonly inputValue = inputValue;
  protected readonly detailsOpen = detailsOpen;
  readonly quickCap = input(false);
  readonly capsQuery = input<Record<string, string | null> | null>(null);
  readonly centerVolet = input<((ref: string) => Record<string, string | null>) | null>(null);

  protected readonly ctx = inject(BpmPageContext);
  readonly ctrl = inject(BpmExpensesController);

  protected centerQuery() {
    return { ...this.ctx.carry(), from: 'depenses' };
  }
}
