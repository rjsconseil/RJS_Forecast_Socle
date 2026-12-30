import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { CentsPipe, SignedCentsPipe, PercentPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import type { ClosingGroup } from '../tampon';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { BpmAmount } from '../ui/amount';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmEntryFlow } from '../ui/entry-flow';
import { BpmLineDetail } from '../ui/line-detail';
import { BpmPageFrame } from '../ui/page-frame';
import { BpmState } from '../ui/state';
import { BpmClosingBoxes, BpmClosingTable } from './closing-kit';
import { BpmClosingJournal } from './closing-journal';
import { BpmClosingResolution } from './closing-resolution';
import { BpmClosingCap, BpmClosingDecision } from './closing-dialogs';
import { BpmClosingController } from './closing.controller';
import { Rjs2iamDirective } from '../../suite-cadre/rjs-2iam.directive';

const STEP_TEXT: Record<ClosingGroup, string> = {
  income: 'libelle.cycles.validation.chaque-entree-prevue-du-cycle-est',
  charges: 'libelle.cycles.validation.chaque-charge-prevue-du-cycle-est',
  projects: 'libelle.cycles.validation.les-depenses-et-les-gains-prevus',
  decisions: 'libelle.cycles.validation.les-parts-de-budget-demandees-et',
};

/**
 * Clôture du cycle : Présentation pure composée avec `BpmClosingController` (Zone Tampon).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-bpm-closing-page',
  providers: [TamponContextePage, BpmClosingController],
  imports: [
    TextePipe, BpmPageFrame, BpmState, BpmRouterLink, BpmAmount, BpmLineDetail, BpmEntryFlow,
    BpmClosingBoxes, BpmClosingTable, BpmClosingResolution, BpmClosingJournal, BpmClosingDecision, BpmClosingCap,
    CentsPipe, SignedCentsPipe, PercentPipe, Rjs2iamDirective,
  ],
  templateUrl: './closing.page.html',
  styleUrls: ['./closing.page.scss'],
})
export class BpmClosingPage {
  readonly titleKey = input('libelle.cycles.cloture.cloture-du-cycle');
  readonly leadKey = input('libelle.cycles.cloture.le-suivi-et-lhistorique-de-tout-ce-qui-a');
  readonly capsTarget = input<{ path: string; query: Record<string, string | null> } | null>(null);
  protected readonly stepText = STEP_TEXT;
  protected readonly ctrl = inject(BpmClosingController);
}
