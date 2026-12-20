import { Injectable, computed, inject } from '@angular/core';
import { cents, percentText } from '../../../core/format';
import { BpmApi, bpmLoader } from '../../../platform/connexion';
import { BpmPageContext } from '../../../platform/page-context';
import type { PageFocus } from '../../../shared/page-toolbar.component';
import { texteDuSite } from '../../../core/textes';

/** Relais Zone Tampon de la page « Patrimoine ». */
@Injectable()
export class BpmPatrimoineOverviewRelais {
  readonly ctx = inject(BpmPageContext);
  private readonly api = inject(BpmApi);
  readonly life = bpmLoader(this.ctx.period, period => this.api.lifeManagement(period));

  /**
   * Barre de composition du patrimoine à date : le départ et les versements positifs des cycles remplissent la barre ;
   * ce que les projets ont prélevé (et les cycles négatifs) en reprend une part, hachurée, depuis la droite.
   */
  readonly composition = computed(() => {
    const p = this.life.data()?.patrimoine;
    if (!p || p.stockCents === null) return null;
    const opening = Math.max(0, p.openingStockCents ?? 0);
    const versements = Math.max(0, p.capitalizedCents);
    const entres = opening + versements;
    if (entres <= 0) return null;
    const sortis = Math.max(0, p.wealthChargeCents ?? 0) + Math.max(0, -p.capitalizedCents);
    return {
      opening: (opening / entres) * 100,
      capitalized: (versements / entres) * 100,
      withdrawn: Math.min(100, (sortis / entres) * 100),
    };
  });

  readonly focus = computed((): PageFocus | null => {
    const p = this.life.data()?.patrimoine;
    if (!p || p.objectiveCents === null) return null;
    return {
      title: texteDuSite('libelle.patrimoine.situation.part-du-patrimoine-vise', { part: percentText(p.progressPct ?? 0) }),
      detail: texteDuSite('libelle.patrimoine.situation.reste-a-constituer', { reste: cents(p.remainingCents, 'carte') }),
      tone: 'info',
    };
  });

  readonly closures = computed(() => [...(this.life.data()?.results.rows ?? [])].reverse());
  readonly maxResult = computed(() => Math.max(1, ...this.closures().map(r => Math.abs(r.resultCents))));
  readonly offCycle = computed(() => (this.life.data()?.projects.projects ?? []).filter(p => p.fundingSource === 'patrimoine'));
}
