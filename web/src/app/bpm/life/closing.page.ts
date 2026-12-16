import { ChangeDetectionStrategy, Component } from '@angular/core';
import { textesALaLecture } from '../../core/rjsf-texte/textes';
import { CentsPipe, ShortDatePipe, SignedCentsPipe, PercentPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import type { ClosingGroup } from '../data/bpm-closing.models';
import { BpmAmount } from '../ui/amount';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmEntryFlow, BpmLineDetail, BpmPageContext, BpmPageFrame, BpmState } from '../ui';
import { BpmClosingBoxes, BpmClosingTable } from './closing-kit';
import { BpmClosingJournal } from './closing-journal';
import { BpmClosingResolution } from './closing-resolution';
import { BpmClosingCap, BpmClosingDecision } from './closing-dialogs';
import { BpmClosingController } from './closing.controller';

const STEP_TEXT: Record<ClosingGroup, string> = textesALaLecture({
  income: 'libelle.cycles.validation.chaque-entree-prevue-du-cycle-est',
  charges: 'libelle.cycles.validation.chaque-charge-prevue-du-cycle-est',
  projects: 'libelle.cycles.validation.les-depenses-et-les-gains-prevus',
  decisions: 'libelle.cycles.validation.les-parts-de-budget-demandees-et',
});

/**
 * Clôture du cycle (BPM-Astra) : délègue toute la logique au contrôleur headless `BpmClosingController`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-bpm-closing-page',
  providers: [BpmPageContext],
  imports: [
    TextePipe, BpmPageFrame, BpmState, BpmRouterLink, BpmAmount, BpmLineDetail, BpmEntryFlow,
    BpmClosingBoxes, BpmClosingTable, BpmClosingResolution, BpmClosingJournal, BpmClosingDecision, BpmClosingCap,
    CentsPipe, SignedCentsPipe, ShortDatePipe, PercentPipe,
  ],
  templateUrl: './closing.page.html',
  styleUrls: ['./closing.page.scss'],
})
export class BpmClosingPage extends BpmClosingController {
  protected readonly stepText = STEP_TEXT;
}
