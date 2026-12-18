import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CentsPipe, SignedCentsPipe, PercentPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import type { ClosingGroup } from '../../../platform/connexion';
import { BpmAmount } from '../ui/amount';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmEntryFlow, BpmLineDetail, BpmPageContext, BpmPageFrame, BpmState } from '../ui';
import { BpmClosingBoxes, BpmClosingTable } from './closing-kit';
import { BpmClosingJournal } from './closing-journal';
import { BpmClosingResolution } from './closing-resolution';
import { BpmClosingCap, BpmClosingDecision } from './closing-dialogs';
import { BpmClosingController } from './closing.controller';

const STEP_TEXT: Record<ClosingGroup, string> = {
  income: 'libelle.cycles.validation.chaque-entree-prevue-du-cycle-est',
  charges: 'libelle.cycles.validation.chaque-charge-prevue-du-cycle-est',
  projects: 'libelle.cycles.validation.les-depenses-et-les-gains-prevus',
  decisions: 'libelle.cycles.validation.les-parts-de-budget-demandees-et',
};

/**
 * Clôture du cycle : délègue toute la logique au contrôleur headless `BpmClosingController`
 * et sert aussi bien l'interface standard (BPM-Astra) que les interfaces spécifiques (Mon projet de vie).
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-bpm-closing-page',
  providers: [BpmPageContext],
  imports: [
    TextePipe, BpmPageFrame, BpmState, BpmRouterLink, BpmAmount, BpmLineDetail, BpmEntryFlow,
    BpmClosingBoxes, BpmClosingTable, BpmClosingResolution, BpmClosingJournal, BpmClosingDecision, BpmClosingCap,
    CentsPipe, SignedCentsPipe, PercentPipe,
  ],
  templateUrl: './closing.page.html',
  styleUrls: ['./closing.page.scss'],
})
export class BpmClosingPage extends BpmClosingController {
  readonly titleKey = input('libelle.cycles.cloture.cloture-du-cycle');
  readonly leadKey = input('libelle.cycles.cloture.le-suivi-et-lhistorique-de-tout-ce-qui-a');
  readonly capsTarget = input<{ path: string; query: Record<string, string | null> } | null>(null);
  protected readonly stepText = STEP_TEXT;
}
