import { Injectable, computed, inject } from '@angular/core';
import { cents, percentText } from '../../../core/format';
import { BpmApi } from '../../../platform/connexion';
import { champsVisibles, creerRelaisEcran } from '../../../platform/tampon';
import { BpmPageContext } from '../../../platform/page-context';
import type { PageFocus } from '../../../shared/page-toolbar.component';
import { texteDuSite } from '../../../core/textes';

/** Relais Zone Tampon de la page « Patrimoine ». */
@Injectable()
export class BpmPatrimoineOverviewRelais {
  readonly ctx = inject(BpmPageContext);
  private readonly api = inject(BpmApi);
  readonly life = creerRelaisEcran({
    cle: this.ctx.period,
    charger: period => this.api.lifeManagement(period),
    projeter: ({ patrimoine, cycle, results, projects }) => ({
      donnees: {
        patrimoine: {
          ...champsVisibles(patrimoine, 'stockCents', 'stockReason', 'openingStockCents', 'openingDate',
            'capitalizationCount', 'capitalizedCents', 'wealthChargeCents', 'expectedAfterCents',
            'objectiveCents', 'progressPct', 'remainingCents'),
          detailActifs: patrimoine.detailActifs
            ? {
                ...champsVisibles(patrimoine.detailActifs, 'liquiditesCents', 'actifsValeurActuelleCents',
                  'actifsEcartValeurCents', 'patrimoineTotalCents', 'activeAssetCount'),
                assets: patrimoine.detailActifs.assets.filter(a => a.status === 'active').map(a =>
                  champsVisibles(a, 'label', 'assetTypeLabel', 'effectiveAnnualRatePct', 'currentValueCents', 'valueDeltaCents')),
              }
            : null,
        },
        cycle: {
          reading: cycle.reading,
          period: cycle.period && champsVisibles(cycle.period, 'label'),
          flows: cycle.flows && champsVisibles(cycle.flows, 'expectedCents'),
        },
        results: {
          ...champsVisibles(results, 'count', 'metCount', 'averageCents', 'totalCents', 'savingsTargetCents'),
          best: results.best && champsVisibles(results.best, 'periodLabel', 'resultCents'),
          rows: results.rows.map(r => ({
            ...champsVisibles(r, 'periodKey', 'periodLabel', 'resultCents', 'closedAt', 'targetCents', 'meetsTarget'),
            repere: r.idCycle,
          })),
        },
        projetsPatrimoine: projects.projects.filter(p => p.fundingSource === 'patrimoine').map(p => ({
          ...champsVisibles(p, 'name', 'paidCents', 'remainingCents'),
          destination: ['/app/gestion-projet', p.coreProjectId],
        })),
      },
    }),
  }).lecture;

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
  readonly offCycle = computed(() => this.life.data()?.projetsPatrimoine ?? []);
}
