import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe, ShortDatePipe, PercentPipe } from '../../../core/format';
import { TamponContextePage } from '../../../platform/tampon/tampon-contexte';
import { BpmState } from '../ui/state';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { PageToolbar } from '../../../shared/page-toolbar.component';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe, texteDuSite } from '../../../core/textes';
import { inputValue } from '../../../shared/dom-events';
import { BpmObjectifRelais, OBJECTIF_CHART_DIM, type ObjectifDraft } from './objectif.relais';
import { Rjs2iamDirective } from '../../../suite-cadre';

/**
 * Objectif et projection : Présentation pure. Toutes les lectures, calculs de projection et écritures
 * transitent par `BpmObjectifRelais` (Zone Tampon).
 */
@Component({
  selector: 'bpm-objectif-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, BpmRouterLink, PageToolbar, BpmState, CentsPipe, ShortDatePipe, PercentPipe, Rjs2iamDirective],
  providers: [TamponContextePage, BpmObjectifRelais],
  templateUrl: './objectif.page.html',
})
export class BpmObjectifPage {
  protected readonly abs = Math.abs;
  protected readonly inputValue = inputValue;
  protected readonly ctx = inject(TamponContextePage);
  private readonly relais = inject(BpmObjectifRelais);

  protected readonly W = OBJECTIF_CHART_DIM.W;
  protected readonly H = OBJECTIF_CHART_DIM.H;
  protected readonly L = OBJECTIF_CHART_DIM.L;
  protected readonly B = OBJECTIF_CHART_DIM.B;

  protected readonly profile = this.relais.profile;
  protected readonly projection = this.relais.projection;
  protected readonly draft = this.relais.draft;
  protected readonly dirty = this.relais.dirty;
  protected readonly busy = this.relais.busy;
  protected readonly message = this.relais.message;
  protected readonly error = this.relais.error;
  protected readonly parsed = this.relais.parsed;
  protected readonly arrivee = this.relais.arrivee;
  protected readonly reached = this.relais.reached;
  protected readonly year = this.relais.year;
  protected readonly cursor = this.relais.cursor;
  protected readonly chart = this.relais.chart;
  protected readonly focus = this.relais.focus;

  protected createGoal(): void { this.relais.createGoal(); }
  protected set(field: keyof ObjectifDraft, value: string): void { this.relais.set(field, value); }
  protected pickYear(value: string): void { this.relais.pickYear(value); }
  protected reset(): void { this.relais.reset(); }
  protected save(): Promise<void> { return this.relais.save(); }

  protected coverageLabel(status: string): string {
    const cle = {
      funded: 'libelle.patrimoine.projection.couvert',
      partial: 'libelle.patrimoine.projection.en-partie-couvert',
      unfunded: 'libelle.patrimoine.projection.non-couvert',
      outOfHorizon: 'libelle.patrimoine.projection.au-dela-de-lhorizon',
      unknown: 'libelle.patrimoine.projection.a-estimer',
    }[status];
    return cle ? texteDuSite(cle) : status;
  }
}
