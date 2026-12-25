import { Injectable, computed, inject, signal } from '@angular/core';
import { toApiError } from '../../../core/api.service';
import { cents, percentText } from '../../../core/format';
import { BpmApi, newRequestKey, type WealthAsset } from '../../../platform/connexion';
import { champsVisibles, creerRelaisEcran } from '../../../platform/tampon';
import { BpmPageContext } from '../../../platform/page-context';
import type { PageFocus } from '../../../shared/page-toolbar.component';
import { texteDuSite } from '../../../core/textes';
import type { CreateAssetDraft, DisposeAssetDraft, RevalueAssetDraft, UpdateAssetDraft } from './patrimoine-assets-panel';

/** Relais Zone Tampon de la page « Patrimoine ». */
@Injectable()
export class BpmPatrimoineOverviewRelais {
  readonly ctx = inject(BpmPageContext);
  private readonly api = inject(BpmApi);
  private activeAssets: WealthAsset[] = [];

  readonly assetBusy = signal(false);
  readonly assetError = signal<string | null>(null);
  readonly assetNotice = signal<string | null>(null);

  readonly life = creerRelaisEcran({
    cle: this.ctx.period,
    charger: async (period) => {
      const res = await this.api.lifeManagement(period);
      this.activeAssets = res.patrimoine.detailActifs
        ? res.patrimoine.detailActifs.assets.filter(a => a.status === 'active')
        : [];
      return res;
    },
    projeter: ({ context, patrimoine, cycle, results, projects }) => ({
      donnees: {
        calculationDate: context?.calculationDate ?? '',
        patrimoine: {
          ...champsVisibles(patrimoine, 'stockCents', 'stockReason', 'openingStockCents', 'openingDate',
            'capitalizationCount', 'capitalizedCents', 'wealthChargeCents', 'expectedAfterCents',
            'objectiveCents', 'progressPct', 'remainingCents'),
          detailActifs: patrimoine.detailActifs
            ? {
                ...champsVisibles(patrimoine.detailActifs, 'liquiditesCents', 'actifsValeurActuelleCents',
                  'actifsEcartValeurCents', 'patrimoineTotalCents', 'activeAssetCount'),
                standardRates: Object.values(patrimoine.detailActifs.standardRates ?? {}).map(r => ({
                  type: r.type, label: r.label, annualRatePct: r.annualRatePct,
                })),
                assets: patrimoine.detailActifs.assets.filter(a => a.status === 'active').map(a =>
                  champsVisibles(a, 'label', 'assetType', 'assetTypeLabel', 'effectiveAnnualRatePct',
                    'annualRatePct', 'valuationMethod', 'effectiveValuationMethod', 'residualValueCents',
                    'currentValueCents', 'valueDeltaCents', 'acquisitionDate', 'fundingMode')),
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

  /** Exécute une mutation sur un actif patrimonial via CHUB puis recharge la vue Patrimoine. */
  private async runAssetAction(action: () => Promise<unknown>, noticeKey: string) {
    if (this.assetBusy()) return;
    this.assetBusy.set(true);
    this.assetError.set(null);
    this.assetNotice.set(null);
    try {
      await action();
      this.life.reload();
      this.assetNotice.set(texteDuSite(noticeKey));
    } catch (err) {
      this.assetError.set(toApiError(err).message);
    } finally {
      this.assetBusy.set(false);
    }
  }

  createAsset(draft: CreateAssetDraft) {
    const contributions = draft.fundingMode === 'patrimoine'
      ? { patrimoineContribution: draft.acquisitionValue, budgetContribution: 0 }
      : draft.fundingMode === 'budget'
        ? { patrimoineContribution: 0, budgetContribution: draft.acquisitionValue }
        : { patrimoineContribution: draft.patrimoineContribution, budgetContribution: draft.budgetContribution };
    return this.runAssetAction(() => this.api.createAsset({
      requestKey: newRequestKey('asset'),
      label: draft.label,
      assetType: draft.assetType,
      acquisitionDate: draft.acquisitionDate,
      acquisitionValue: draft.acquisitionValue,
      ...contributions,
      ...(draft.annualRatePct != null ? { annualRatePct: draft.annualRatePct } : {}),
      ...(draft.valuationMethod ? { valuationMethod: draft.valuationMethod } : {}),
      ...(draft.residualValue ? { residualValue: draft.residualValue } : {}),
    }), 'libelle.patrimoine.actifs.cree');
  }

  updateAsset(draft: UpdateAssetDraft) {
    const target = this.activeAssets[draft.index];
    if (!target) return Promise.resolve();
    return this.runAssetAction(() => this.api.updateAsset(target.id, {
      expectedRevision: target.revision,
      label: draft.label,
      assetType: draft.assetType,
      annualRatePct: draft.annualRatePct,
      valuationMethod: draft.valuationMethod,
      residualValue: draft.residualValue,
    }), 'libelle.patrimoine.actifs.modifie');
  }

  revalueAsset(draft: RevalueAssetDraft) {
    const target = this.activeAssets[draft.index];
    if (!target) return Promise.resolve();
    return this.runAssetAction(() => this.api.revalueAsset(target.id, {
      expectedRevision: target.revision,
      valuationDate: draft.valuationDate,
      value: draft.value,
      ...(draft.note ? { note: draft.note } : {}),
    }), 'libelle.patrimoine.actifs.reevalue');
  }

  disposeAsset(draft: DisposeAssetDraft) {
    const target = this.activeAssets[draft.index];
    if (!target) return Promise.resolve();
    return this.runAssetAction(() => this.api.disposeAsset(target.id, {
      expectedRevision: target.revision,
      disposalDate: draft.disposalDate,
      disposalValue: draft.disposalValue,
      ...(draft.note ? { note: draft.note } : {}),
    }), 'libelle.patrimoine.actifs.cede');
  }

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
