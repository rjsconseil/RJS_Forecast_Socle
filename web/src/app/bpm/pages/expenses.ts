import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FigureLabelPipe } from '../../core/figure-labels';
import { CentsPipe, ShortDatePipe, SignedCentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { BpmAmount } from '../ui/amount';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmCapGauge, BpmEntryFlow, BpmLineDetail, BpmPageContext, BpmPageFrame, BpmQuickSettle, BpmState } from '../ui';
import { BpmExpensesController } from './expenses.controller';

/**
 * Dépenses de la période : registre sélectionné par date prévue, totaux qui suivent les filtres,
 * recherche visible, liste groupée et panneau Affiner. Tous les filtres et la ligne ouverte sont
 * dans l'URL (lien profond `?operation=…&occurrence=…`). Aucun filtre ni ouverture n'écrit.
 */
@Component({
  selector: 'bpm-page-expenses',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, BpmAmount, BpmQuickSettle, FormsModule, BpmRouterLink, BpmPageFrame, BpmState, BpmLineDetail, BpmEntryFlow, BpmCapGauge, SignedCentsPipe, CentsPipe, ShortDatePipe],
  providers: [BpmPageContext],
  styleUrls: ['../ref-styles/bpm-pages.scss', '../ref-styles/bpm-money.scss', '../ref-styles/bpm-expenses.page.scss', './bpm-money-page.scss', './vision-workspace.scss'],
  templateUrl: './expenses.html',
  styles: `
    :host { display: block; }
    .expense-direction { display: grid; gap: var(--ecart-8); align-content: start; }
    .expense-search-help { grid-column: 1 / -1; color: var(--muted); }
    .expense-active-filters { display: flex; flex-wrap: wrap; gap: var(--ecart-6); align-items: center; margin: 0; }
    .expense-active-filters .x { border: 0; background: none; padding: 0 0 0 4px; cursor: pointer; font: inherit; color: inherit; min-height: 0; }
    .expense-group h2 a { color: inherit; text-decoration: none; }
    .expense-group h2 a:hover { text-decoration: underline; }
    .expense-center-heading bpm-cap-gauge { margin-top: var(--ecart-6); }
    .expense-caps-alert { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ecart-6) var(--ecart-12); padding: var(--ecart-10) var(--ecart-16); border: 1px solid color-mix(in srgb, var(--status-danger) 40%, var(--line)); border-radius: var(--radius-sm); background: var(--status-danger-surface); color: var(--status-danger); }
    .expense-caps-alert a { margin-left: auto; font-weight: var(--fw-semibold); }
    .expense-caps-item { color: var(--ink); }
  `,
})
export class BpmExpensesPage extends BpmExpensesController {
  protected centerQuery() {
    return { ...this.ctx.carry(), from: 'depenses' };
  }
}
