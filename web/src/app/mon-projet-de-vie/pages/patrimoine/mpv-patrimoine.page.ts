import { FigureLabelPipe } from '../../../core/figure-labels';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe, SignedCentsPipe, PercentPipe } from '../../../core/format';
import { BpmApi } from '../../../bpm/contrat-interface/ecrans';
import { BpmPageContext, BpmState, bpmLoader } from '../../../bpm/contrat-interface/ecrans';
import { BpmAmount } from '../../../bpm/contrat-interface/ecrans';
import { PageToolbar } from '../../../shared/page-toolbar.component';
import { TextePipe } from '../../../core/textes';
import { mpvUrl } from '../../mpv-parcours';

/**
 * Patrimoine : la situation à date et ce qui la compose (départ, versements des cycles clôturés,
 * projets payés hors cycle). Le cap et la projection sont sur Objectif et projection.
 */
@Component({
  selector: 'mpv-patrimoine',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, RouterLink, PageToolbar, BpmState, BpmAmount, CentsPipe, SignedCentsPipe, ShortDatePipe, PercentPipe],
  providers: [BpmPageContext],
  templateUrl: './mpv-patrimoine.page.html',
})
export class MpvPatrimoinePage {
  /** Adresses de l'interface (`/mon-projet-de-vie/…`). */
  protected readonly url = mpvUrl;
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

  protected readonly closures = computed(() => [...(this.life.data()?.results.rows ?? [])].reverse());
  protected readonly maxResult = computed(() => Math.max(1, ...this.closures().map(r => Math.abs(r.resultCents))));
  protected readonly offCycle = computed(() => (this.life.data()?.projects.projects ?? []).filter(p => p.fundingSource === 'patrimoine'));
}
