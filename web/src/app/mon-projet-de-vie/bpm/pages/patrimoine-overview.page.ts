import { FigureLabelPipe } from '../../../core/figure-labels';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { cents, CentsPipe, percentText, PercentPipe, ShortDatePipe, SignedCentsPipe } from '../../../core/format';
import { BpmApi } from '../../../platform/connexion';
import { BpmPageContext, BpmState, bpmLoader } from '../ui';
import { BpmAmount } from '../ui/amount';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { PageToolbar, type PageFocus } from '../../../shared/page-toolbar.component';
import { TextePipe, texteDuSite } from '../../../core/textes';

/**
 * Patrimoine : la situation à date et ce qui la compose (départ, versements des cycles clôturés,
 * projets payés hors cycle). Le cap et la projection sont sur Objectif et projection.
 */
@Component({
  selector: 'bpm-patrimoine-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, BpmRouterLink, PageToolbar, BpmState, BpmAmount, CentsPipe, SignedCentsPipe, ShortDatePipe, PercentPipe],
  providers: [BpmPageContext],
  templateUrl: './patrimoine-overview.page.html',
})
export class BpmPatrimoineOverviewPage {
  protected readonly ctx = inject(BpmPageContext);
  private readonly api = inject(BpmApi);
  protected readonly life = bpmLoader(this.ctx.period, period => this.api.lifeManagement(period));

  /**
   * Barre de composition du patrimoine à date : le départ et les versements positifs des cycles remplissent la barre ;
   * ce que les projets ont prélevé (et les cycles négatifs) en reprend une part, hachurée, depuis la droite.
   */
  protected readonly composition = computed(() => {
    const p = this.life.data()?.patrimoine;
    if (!p || p.stockCents === null) return null;
    const opening = Math.max(0, p.openingStockCents ?? 0);
    const versements = Math.max(0, p.capitalizedCents);
    const entres = opening + versements;
    if (entres <= 0) return null;
    const sortis = Math.max(0, p.wealthChargeCents ?? 0) + Math.max(0, -p.capitalizedCents);
    return { opening: opening / entres * 100, capitalized: versements / entres * 100, withdrawn: Math.min(100, sortis / entres * 100) };
  });

  protected readonly focus = computed((): PageFocus | null => {
    const p = this.life.data()?.patrimoine;
    if (!p || p.objectiveCents === null) return null;
    return {
      title: texteDuSite('libelle.patrimoine.situation.part-du-patrimoine-vise', { part: percentText(p.progressPct ?? 0) }),
      detail: texteDuSite('libelle.patrimoine.situation.reste-a-constituer', { reste: cents(p.remainingCents, 'carte') }),
      tone: 'info',
    };
  });

  protected readonly closures = computed(() => [...(this.life.data()?.results.rows ?? [])].reverse());
  protected readonly maxResult = computed(() => Math.max(1, ...this.closures().map(r => Math.abs(r.resultCents))));
  protected readonly offCycle = computed(() => (this.life.data()?.projects.projects ?? []).filter(p => p.fundingSource === 'patrimoine'));
}
