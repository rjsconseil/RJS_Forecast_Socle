import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CentsPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { BpmAmount } from '../ui/amount';
import { BpmCompass } from '../ui/compass';
import { BpmModal } from '../ui/modal';
import { BpmPageBanner, BpmPageContext } from '../ui';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmEnvelopeDialog } from './funding-dialogs';
import { BpmProjectEditor, BpmTaskEditor } from './project-editors';
import { BpmProjectOverviewSummaryComponent } from './project-overview-summary';
import { BpmBudgetMeterComponent, BpmOverrunRequestComponent } from './project-parts';
import { BpmProjectsController } from './projects.controller';
import { inputValue } from '../../../shared/dom-events';

/**
 * Projets de la vie (BPM-Astra) : délègue toute la logique au contrôleur headless `BpmProjectsController`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-bpm-projects',
  providers: [BpmPageContext],
  imports: [
    TextePipe, BpmAmount, BpmCompass,
    BpmProjectEditor, BpmTaskEditor, BpmPageBanner,
    BpmProjectOverviewSummaryComponent, BpmRouterLink, CentsPipe,
    BpmModal, BpmBudgetMeterComponent, BpmEnvelopeDialog, BpmOverrunRequestComponent,
  ],
  styleUrls: ['./projects.page.scss', './projects-cockpit.scss'],
  templateUrl: './projects.page.html',
})
export class BpmProjectsPage extends BpmProjectsController {
  protected readonly inputValue = inputValue;}
