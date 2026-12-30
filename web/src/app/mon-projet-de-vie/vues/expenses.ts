import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FigureLabelPipe } from '../../core/figure-labels';
import { CentsPipe, ShortDatePipe, SignedCentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { BpmAmount } from '../ui/amount';
import { BpmBankImportDialog } from '../ui/bank-import-dialog';
import { BpmCapDialog } from '../ui/cap-dialog';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmCapGauge } from '../ui/caps';
import { BpmEntryFlow } from '../ui/entry-flow';
import { BpmLineDetail } from '../ui/line-detail';
import { BpmPageFrame } from '../ui/page-frame';
import { BpmQuickSettle } from '../ui/quick-settle';
import { BpmState } from '../ui/state';
import { BpmExpenseFilters } from './expense-filters';
import { BpmExpenseSynthesis } from './expense-synthesis';
import { BpmExpensesController } from './expenses.controller';
import { Rjs2iamDirective } from '../../suite-cadre/rjs-2iam.directive';

/**
 * Dépenses / Mouvements de la période : Présentation pure composée avec `BpmExpensesController` (Zone Tampon).
 */
@Component({
  selector: 'bpm-page-expenses',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, BpmAmount, BpmBankImportDialog, BpmQuickSettle, FormsModule, BpmRouterLink, BpmPageFrame, BpmState, BpmLineDetail, BpmEntryFlow, BpmCapGauge, BpmCapDialog, BpmExpenseFilters, BpmExpenseSynthesis, SignedCentsPipe, CentsPipe, ShortDatePipe, Rjs2iamDirective],
  providers: [TamponContextePage, BpmExpensesController],
  styleUrls: ['../ref-styles/bpm-pages.scss', '../ref-styles/bpm-money.scss', '../ref-styles/bpm-expenses.page.scss', '../ref-styles/bpm-expenses-list.scss', './bpm-money-page.scss', './vision-workspace.scss'],
  templateUrl: './expenses.html',
  styles: `
    :host { display: block; }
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
  readonly quickCap = input(false);
  readonly capsQuery = input<Record<string, string | null> | null>(null);
  readonly centerVolet = input<((ref: string) => Record<string, string | null>) | null>(null);

  protected readonly ctx = inject(TamponContextePage);
  readonly ctrl = inject(BpmExpensesController);

  protected centerQuery() {
    return { ...this.ctx.carry(), from: 'depenses' };
  }
}
