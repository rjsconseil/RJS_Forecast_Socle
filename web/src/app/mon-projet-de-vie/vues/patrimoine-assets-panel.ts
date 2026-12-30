import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { CentsPipe, SignedCentsPipe, parseAmount } from '../../core/format';
import { texteDuSite, TextePipe } from '../../core/textes';
import { BpmAmount } from '../ui/amount';
import { inputValue } from '../../shared/dom-events';
import { Rjs2iamDirective } from '../../suite-cadre/rjs-2iam.directive';

export interface AssetRateOption {
  type: string;
  label: string;
  annualRatePct: number;
}

export interface VisibleAssetRow {
  label: string;
  assetType: string;
  assetTypeLabel: string;
  effectiveAnnualRatePct: number;
  annualRatePct: number | null;
  valuationMethod: 'compound' | 'linear' | null;
  effectiveValuationMethod: 'compound' | 'linear';
  residualValueCents: number;
  currentValueCents: number;
  valueDeltaCents: number;
  acquisitionDate: string;
  fundingMode: 'patrimoine' | 'budget' | 'mixed';
}

export interface VisibleAssetsDetail {
  liquiditesCents: number;
  actifsValeurActuelleCents: number;
  actifsEcartValeurCents: number;
  patrimoineTotalCents: number;
  activeAssetCount: number;
  standardRates: AssetRateOption[];
  assets: VisibleAssetRow[];
}

export interface CreateAssetDraft {
  label: string;
  assetType: string;
  acquisitionDate: string;
  acquisitionValue: number;
  fundingMode: 'patrimoine' | 'budget' | 'mixed';
  patrimoineContribution?: number;
  budgetContribution?: number;
  annualRatePct?: number | null;
  valuationMethod?: 'compound' | 'linear' | null;
  residualValue?: number;
  note?: string;
}

export interface UpdateAssetDraft {
  index: number;
  label: string;
  assetType: string;
  annualRatePct: number | null;
  valuationMethod: 'compound' | 'linear' | null;
  residualValue: number;
}

export interface RevalueAssetDraft {
  index: number;
  valuationDate: string;
  value: number;
  note?: string;
}

export interface DisposeAssetDraft {
  index: number;
  disposalDate: string;
  disposalValue: number;
  note?: string;
}

type AssetActionKind = 'revalue' | 'edit' | 'dispose';

const saisieEuros = (centimes: number) => (centimes ? String(centimes / 100).replace('.', ',') : '');

/** Panneau conditionnel « Liquidités et actifs » de Patrimoine (Évolution A) : Présentation pure. */
@Component({
  selector: 'bpm-patrimoine-assets-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, BpmAmount, CentsPipe, SignedCentsPipe, Rjs2iamDirective],
  templateUrl: './patrimoine-assets-panel.html',
  styleUrl: './patrimoine-assets-panel.scss',
})
export class BpmPatrimoineAssetsPanel {
  protected readonly inputValue = inputValue;
  readonly detail = input.required<VisibleAssetsDetail>();
  readonly defaultDate = input('');
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly notice = input<string | null>(null);

  readonly create = output<CreateAssetDraft>();
  readonly update = output<UpdateAssetDraft>();
  readonly revalue = output<RevalueAssetDraft>();
  readonly dispose = output<DisposeAssetDraft>();

  protected readonly adding = signal(false);
  protected readonly localError = signal<string | null>(null);
  protected readonly cLabel = signal('');
  protected readonly cType = signal('immobilier');
  protected readonly cDate = signal('');
  protected readonly cValue = signal('');
  protected readonly cFundingMode = signal<'patrimoine' | 'budget' | 'mixed'>('patrimoine');
  protected readonly cPatPart = signal('');
  protected readonly cBudPart = signal('');
  protected readonly cRate = signal('');
  protected readonly cMethod = signal<'' | 'compound' | 'linear'>('');
  protected readonly cResidual = signal('');

  protected readonly activeRow = signal<{ index: number; kind: AssetActionKind } | null>(null);
  protected readonly aDate = signal('');
  protected readonly aValue = signal('');
  protected readonly aNote = signal('');
  protected readonly eLabel = signal('');
  protected readonly eType = signal('immobilier');
  protected readonly eRate = signal('');
  protected readonly eMethod = signal<'' | 'compound' | 'linear'>('');
  protected readonly eResidual = signal('');

  protected openAdd() {
    const firstType = this.detail().standardRates[0]?.type ?? 'immobilier';
    this.cLabel.set('');
    this.cType.set(firstType);
    this.cDate.set(this.defaultDate());
    this.cValue.set('');
    this.cFundingMode.set('patrimoine');
    this.cPatPart.set('');
    this.cBudPart.set('');
    this.cRate.set('');
    this.cMethod.set('');
    this.cResidual.set('');
    this.localError.set(null);
    this.activeRow.set(null);
    this.adding.set(true);
  }

  protected closeForms() {
    this.adding.set(false);
    this.activeRow.set(null);
    this.localError.set(null);
  }

  protected openAction(index: number, kind: AssetActionKind, asset: VisibleAssetRow) {
    this.adding.set(false);
    this.localError.set(null);
    this.activeRow.set({ index, kind });
    if (kind === 'edit') {
      this.eLabel.set(asset.label);
      this.eType.set(asset.assetType);
      this.eRate.set(asset.annualRatePct == null ? '' : String(asset.annualRatePct));
      this.eMethod.set(asset.valuationMethod ?? '');
      this.eResidual.set(saisieEuros(asset.residualValueCents));
    } else {
      this.aDate.set(this.defaultDate() || asset.acquisitionDate);
      this.aValue.set(saisieEuros(asset.currentValueCents));
      this.aNote.set('');
    }
  }

  protected submitCreate() {
    this.localError.set(null);
    const amount = parseAmount(this.cValue());
    if (amount === null || amount === 'invalid' || amount <= 0) {
      this.localError.set(texteDuSite('libelle.patrimoine.actifs.montant-invalide'));
      return;
    }
    const mode = this.cFundingMode();
    let patPart: number | undefined;
    let budPart: number | undefined;
    if (mode === 'mixed') {
      const p = parseAmount(this.cPatPart());
      const b = parseAmount(this.cBudPart());
      if (p === null || p === 'invalid' || b === null || b === 'invalid') {
        this.localError.set(texteDuSite('libelle.patrimoine.actifs.montant-invalide'));
        return;
      }
      patPart = p;
      budPart = b;
    }
    const rawRate = this.cRate().trim().replace(',', '.');
    const rate = rawRate === '' ? null : Number(rawRate);
    const rawRes = this.cResidual().trim();
    const res = rawRes === '' ? 0 : parseAmount(rawRes);
    if (res === 'invalid' || res === null) {
      this.localError.set(texteDuSite('libelle.patrimoine.actifs.montant-invalide'));
      return;
    }
    this.create.emit({
      label: this.cLabel().trim(),
      assetType: this.cType(),
      acquisitionDate: this.cDate(),
      acquisitionValue: amount,
      fundingMode: mode,
      ...(mode === 'mixed' ? { patrimoineContribution: patPart, budgetContribution: budPart } : {}),
      annualRatePct: rate !== null && Number.isFinite(rate) ? rate : null,
      valuationMethod: this.cMethod() || null,
      residualValue: res,
    });
    this.adding.set(false);
  }

  protected submitEdit(index: number) {
    this.localError.set(null);
    const rawRate = this.eRate().trim().replace(',', '.');
    const rate = rawRate === '' ? null : Number(rawRate);
    const rawRes = this.eResidual().trim();
    const res = rawRes === '' ? 0 : parseAmount(rawRes);
    if (res === 'invalid' || res === null) {
      this.localError.set(texteDuSite('libelle.patrimoine.actifs.montant-invalide'));
      return;
    }
    this.update.emit({
      index,
      label: this.eLabel().trim(),
      assetType: this.eType(),
      annualRatePct: rate !== null && Number.isFinite(rate) ? rate : null,
      valuationMethod: this.eMethod() || null,
      residualValue: res,
    });
    this.activeRow.set(null);
  }

  protected submitRevalue(index: number) {
    this.localError.set(null);
    const val = parseAmount(this.aValue());
    if (val === null || val === 'invalid' || val < 0) {
      this.localError.set(texteDuSite('libelle.patrimoine.actifs.montant-invalide'));
      return;
    }
    this.revalue.emit({
      index,
      valuationDate: this.aDate(),
      value: val,
      ...(this.aNote().trim() ? { note: this.aNote().trim() } : {}),
    });
    this.activeRow.set(null);
  }

  protected submitDispose(index: number) {
    this.localError.set(null);
    const val = parseAmount(this.aValue());
    if (val === null || val === 'invalid' || val < 0) {
      this.localError.set(texteDuSite('libelle.patrimoine.actifs.montant-invalide'));
      return;
    }
    this.dispose.emit({
      index,
      disposalDate: this.aDate(),
      disposalValue: val,
      ...(this.aNote().trim() ? { note: this.aNote().trim() } : {}),
    });
    this.activeRow.set(null);
  }
}
