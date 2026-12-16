import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { CentsPipe, ShortDatePipe, SignedCentsPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { BpmAmount } from '../ui/amount';
import { BpmCapDialog } from '../ui/cap-dialog';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmCapGauge, BpmEntryFlow, BpmLineDetail, bpmLoader, BpmPageContext, BpmPageFrame, BpmQuickSettle, BpmState } from '../ui';
import { BpmExpensesController } from './expenses.controller';
import { inputValue, detailsOpen } from '../../../shared/dom-events';

/**
 * Dépenses de la période : registre sélectionné par date prévue, totaux qui suivent les filtres,
 * recherche visible, liste groupée et panneau Affiner. Tous les filtres et la ligne ouverte sont
 * dans l'URL (lien profond `?operation=…&occurrence=…`). Aucun filtre ni ouverture n'écrit.
 */
@Component({
  selector: 'bpm-page-expenses',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, BpmAmount, BpmQuickSettle, FormsModule, BpmRouterLink, BpmPageFrame, BpmState, BpmLineDetail, BpmEntryFlow, BpmCapGauge, BpmCapDialog, SignedCentsPipe, CentsPipe, ShortDatePipe],
  providers: [BpmPageContext],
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
export class BpmExpensesPage extends BpmExpensesController {
  protected readonly inputValue = inputValue;
  protected readonly detailsOpen = detailsOpen;
  /** Ouvre la fenêtre de plafond rapide au clic sur la jauge d'un poste (interfaces à volets). */
  readonly quickCap = input(false);
  /** Paramètres de requête pour ouvrir le volet Plafonds dans la même page (sinon lien vers `/plafonds`). */
  readonly capsQuery = input<Record<string, string | null> | null>(null);
  /** Paramètres de requête pour ouvrir le volet d'un poste dans la même page (sinon lien vers `/argent/postes/:ref`). */
  readonly centerVolet = input<((ref: string) => Record<string, string | null>) | null>(null);

  protected centerQuery() {
    return { ...this.ctx.carry(), from: 'depenses' };
  }

  /** Le registre expose des mesures abrégées. À l'ouverture seulement, lire les montants
   * du cycle entier et sa révision pour éviter de sauvegarder un montant filtré ou périmé. */
  protected readonly capRef = linkedSignal(() => {
    this.ctx.userId();
    this.ctx.period();
    return null as string | null;
  });
  protected readonly caps = bpmLoader(
    () => (this.capRef() ? { period: this.ctx.period() } : null),
    (key) => (key ? this.bpm.spendingCaps(key.period) : Promise.resolve(null)),
  );
  protected readonly capRow = computed(() => this.caps.data()?.centers.find((row) => row.ref === this.capRef()));
  protected openCap(event: Event, ref: string) {
    event.preventDefault();
    event.stopPropagation();
    this.message.set(null);
    this.capRef.set(ref);
  }
  protected capSaved(message: string) {
    this.capRef.set(null);
    this.message.set(message);
    this.ctx.refresh.bump();
  }
}
