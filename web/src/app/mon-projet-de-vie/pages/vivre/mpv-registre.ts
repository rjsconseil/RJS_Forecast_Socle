import { ChangeDetectionStrategy, Component, computed, linkedSignal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { cents, CentsPipe, ShortDatePipe, SignedCentsPipe } from '../../../core/format';
import { texteDuSite, TextePipe } from '../../../core/textes';
import {
  BpmAmount,
  BpmCapDialog,
  BpmCapGauge,
  BpmEntryFlow,
  BpmExpensesController,
  BpmLineDetail,
  bpmLoader,
  BpmPageContext,
  BpmPageFrame,
  BpmQuickSettle,
  BpmRouterLink,
  BpmState,
  type RegisterLine,
} from '../../../bpm/contrat-interface/ecrans';
import { vueMouvements } from './mpv-volets';

/**
 * Registre des mouvements de Mon projet de vie (REV-10) : logique partagée avec `BpmExpensesController`,
 * enrichi de la fenêtre de plafond rapide sur un poste.
 */
@Component({
  selector: 'mpv-registre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, BpmAmount, BpmQuickSettle, FormsModule, BpmRouterLink, BpmPageFrame, BpmState, BpmLineDetail, BpmEntryFlow, BpmCapGauge, BpmCapDialog, SignedCentsPipe, CentsPipe, ShortDatePipe],
  providers: [BpmPageContext],
  styleUrls: ['../../../bpm/ref-styles/bpm-pages.scss', '../../../bpm/ref-styles/bpm-money.scss', '../../../bpm/ref-styles/bpm-expenses.page.scss', '../../../bpm/pages/bpm-money-page.scss', '../../../bpm/pages/vision-workspace.scss'],
  templateUrl: './mpv-registre.html',
  styles: `
    :host { display: block; }
    .expense-direction { display: grid; gap: var(--ecart-8); align-content: start; }
    .expense-search-help { grid-column: 1 / -1; color: var(--muted); }
    .expense-active-filters { display: flex; flex-wrap: wrap; gap: var(--ecart-6); align-items: center; margin: 0; }
    .expense-active-filters .x { border: 0; background: none; padding: 0 0 0 4px; cursor: pointer; font: inherit; color: inherit; min-height: 0; }
    .expense-group h2 a { color: inherit; text-decoration: none; }
    .expense-group h2 a:hover { text-decoration: underline; }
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
export class MpvRegistre extends BpmExpensesController {
  protected readonly plafonds = vueMouvements('plafonds');
  protected override focusLineDetail(line: RegisterLine): string {
    return texteDuSite('libelle.mpv.vivre.mouvements.statut-libelle-montant-ouvrez-la', { statut: line.statusLabel, libelle: line.label, montant: cents(line.plannedCents) });
  }
  protected centerQuery(ref: string) {
    return vueMouvements('registre', ref);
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
