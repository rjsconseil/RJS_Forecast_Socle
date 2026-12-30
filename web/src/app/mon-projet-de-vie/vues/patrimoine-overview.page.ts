import { FigureLabelPipe } from '../../core/figure-labels';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe, PercentPipe, ShortDatePipe, SignedCentsPipe } from '../../core/format';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { BpmState } from '../ui/state';
import { BpmAmount } from '../ui/amount';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { PageToolbar } from '../../shared/page-toolbar.component';
import { TextePipe } from '../../core/textes';
import { BpmPatrimoineOverviewRelais } from './patrimoine-overview.relais';
import { BpmPatrimoineAssetsPanel, type CreateAssetDraft, type DisposeAssetDraft, type RevalueAssetDraft, type UpdateAssetDraft } from './patrimoine-assets-panel';
import { Rjs2iamDirective } from '../../suite-cadre/rjs-2iam.directive';

/**
 * Patrimoine : Présentation pure. Toutes les lectures et projections transitent par
 * `BpmPatrimoineOverviewRelais` (Zone Tampon).
 */
@Component({
  selector: 'bpm-patrimoine-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, BpmRouterLink, PageToolbar, BpmState, BpmAmount, BpmPatrimoineAssetsPanel, CentsPipe, SignedCentsPipe, ShortDatePipe, PercentPipe, Rjs2iamDirective],
  providers: [TamponContextePage, BpmPatrimoineOverviewRelais],
  templateUrl: './patrimoine-overview.page.html',
})
export class BpmPatrimoineOverviewPage {
  protected readonly ctx = inject(TamponContextePage);
  private readonly relais = inject(BpmPatrimoineOverviewRelais);

  protected readonly life = this.relais.life;
  protected readonly composition = this.relais.composition;
  protected readonly focus = this.relais.focus;
  protected readonly closures = this.relais.closures;
  protected readonly maxResult = this.relais.maxResult;
  protected readonly offCycle = this.relais.offCycle;
  protected readonly assetBusy = this.relais.assetBusy;
  protected readonly assetError = this.relais.assetError;
  protected readonly assetNotice = this.relais.assetNotice;

  protected createAsset(draft: CreateAssetDraft) { return this.relais.createAsset(draft); }
  protected updateAsset(draft: UpdateAssetDraft) { return this.relais.updateAsset(draft); }
  protected revalueAsset(draft: RevalueAssetDraft) { return this.relais.revalueAsset(draft); }
  protected disposeAsset(draft: DisposeAssetDraft) { return this.relais.disposeAsset(draft); }
}
