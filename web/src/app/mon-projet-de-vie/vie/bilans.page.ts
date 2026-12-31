import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FigureLabelPipe } from '../../core/figure-labels';
import { CentsPipe, PercentPipe, ShortDatePipe, SignedCentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { injectPageWorkspace } from '../../plan/page-workspace';
import type { BilanSource } from '../tampon';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { BpmPageFrame } from '../ui/page-frame';
import { localDay } from '../ui/local-day';
import { BpmState } from '../ui/state';
import { BpmAmount } from '../ui/amount';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmBilansController } from './bilans.controller';
import { Rjs2iamDirective } from '../../suite-cadre/rjs-2iam.directive';

const MPV_SOURCE_HINT: Record<BilanSource, string> = {
  enregistré: 'libelle.cycles.lecture.bilan-fige-a-la-cloture',
  recalculé: 'libelle.cycles.lecture.clos-avant-les-bilans-recalcule-avec',
  provisoire: 'libelle.cycles.lecture.bilan-provisoire-fige-a-la-cloture',
};

/** Bilans des cycles budgétaires : Présentation pure composée avec `BpmBilansController` (Zone Tampon). */
@Component({
  selector: 'bpm-bilans-page',
  providers: [TamponContextePage, BpmBilansController],
  imports: [TextePipe, FigureLabelPipe, BpmAmount, BpmPageFrame, BpmState, BpmRouterLink, CentsPipe, SignedCentsPipe, ShortDatePipe, PercentPipe, Rjs2iamDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './bilans.page.scss',
  templateUrl: './bilans.page.html',
})
export class BpmBilansPage {
  readonly titleKey = input<string | null>(null);
  readonly leadKey = input('libelle.cycles.bilans.chaque-cycle-laisse-son-bilan-son-result');
  protected readonly workspace = injectPageWorkspace();
  protected readonly jourLocal = localDay;
  protected readonly sourceHint = MPV_SOURCE_HINT;
  protected readonly ctrl = inject(BpmBilansController);
}
