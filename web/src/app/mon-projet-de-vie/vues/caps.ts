import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { MetricTilesComponent } from '../../shared/metric-tiles.component';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { BpmPageFrame } from '../ui/page-frame';
import { BpmState } from '../ui/state';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmCapDialog } from '../ui/cap-dialog';
import { TextePipe } from '../../core/textes';
import { BpmCapsController } from './caps.controller';
import { Rjs2iamDirective } from '../../suite-cadre/rjs-2iam.directive';

/** Plafonds : Présentation pure composée avec `BpmCapsController` (Zone Tampon). */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-bpm-caps-page',
  providers: [TamponContextePage, BpmCapsController],
  imports: [TextePipe, BpmPageFrame, BpmState, BpmRouterLink, MetricTilesComponent, BpmCapDialog, CentsPipe, Rjs2iamDirective],
  styleUrls: ['./caps.scss'],
  templateUrl: './caps.html',
})
export class BpmCapsPage {
  readonly leadKey = input('libelle.budget.plafonds.vos-postes-de-depenses-et-leur-plafond-p');
  readonly postesQuery = input<Record<string, string | null> | null>(null);
  readonly posteVolet = input<((ref: string) => Record<string, string | null>) | null>(null);
  readonly clickableGauge = input(false);

  protected readonly ctx = inject(TamponContextePage);
  protected readonly ctrl = inject(BpmCapsController);

  protected readonly read = this.ctrl.read;
  protected readonly d = this.ctrl.d;
  protected readonly centers = this.ctrl.centers;
  protected readonly periodLabel = this.ctrl.periodLabel;
  protected readonly groups = this.ctrl.groups;
  protected readonly tiles = this.ctrl.tiles;
  protected readonly focus = this.ctrl.focus;
  protected readonly result = this.ctrl.result;
  protected readonly dialog = this.ctrl.dialog;
  protected readonly chooserCenters = this.ctrl.chooserCenters;
  protected readonly primaryLabel = this.ctrl.primaryLabel;
  protected readonly legend = this.ctrl.legend;

  protected open = (ref: string) => this.ctrl.open(ref);
  protected openChooser = () => this.ctrl.openChooser();
  protected saved = (msg: string) => this.ctrl.saved(msg);
  protected stateText = (c: Parameters<BpmCapsController['stateText']>[0]) => this.ctrl.stateText(c);
  protected fill = (c: Parameters<BpmCapsController['fill']>[0]) => this.ctrl.fill(c);
  protected usedText = (c: Parameters<BpmCapsController['usedText']>[0]) => this.ctrl.usedText(c);
  protected spendText = (c: Parameters<BpmCapsController['spendText']>[0]) => this.ctrl.spendText(c);

  protected detailLink(ref: string) {
    return '/argent/postes/' + ref.replace(/^std:/, '');
  }
  protected readonly detailQuery = computed(() => ({ ...this.ctx.carry(), from: 'plafonds' }));
}
