import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ShortDatePipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { TamponContextePage } from '../../../platform/tampon/tampon-contexte';
import { BpmCompass } from '../ui/compass';
import { BpmEntryFlow } from '../ui/entry-flow';
import { BpmLineDetail } from '../ui/line-detail';
import { BpmModal } from '../ui/modal';
import { BpmProjectFlowsPanel } from '../ui/project-flows';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmTaskShareDialog } from './funding-dialogs';
import { BpmLifeProjectCockpit } from './life-project-cockpit';
import { BpmProjectAbandonPanel } from './project-abandon-panel';
import { BpmProjectChargeList } from './project-charge-list';
import { BpmProjectBanner } from './project-banner';
import { BpmProjectFundingFlows } from './project-funding-flows';
import { BpmProjectTaskBoard } from './project-task-board';
import { BpmProjectController } from './project.controller';
import { BpmProjectEditor, BpmTaskEditor } from './project-editors';
import { BpmProjectEnvelopeForm } from './project-envelope-form';
import { BpmProjectOverrunsPanel } from './project-overruns-panel';
import { PROJECT_PAGE } from './project-page-host';
import { BpmOverrunRequestComponent, BpmTaskRequestsComponent } from './project-parts';
import { BpmProjectTaskPanel } from './project-task-panel';

/** Fiche d'un projet de la vie : Présentation pure composée avec `BpmProjectController` (Zone Tampon). */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-bpm-project',
  providers: [TamponContextePage, BpmProjectController, { provide: PROJECT_PAGE, useExisting: BpmProjectController }],
  imports: [
    TextePipe, BpmProjectFlowsPanel, BpmCompass, BpmTaskShareDialog, BpmRouterLink, ShortDatePipe,
    BpmOverrunRequestComponent, BpmEntryFlow, BpmLineDetail, BpmTaskRequestsComponent, BpmLifeProjectCockpit,
    BpmProjectChargeList, BpmProjectAbandonPanel, BpmProjectEnvelopeForm, BpmProjectOverrunsPanel, BpmProjectEditor,
    BpmTaskEditor, BpmModal, BpmProjectTaskPanel, BpmProjectBanner, BpmProjectTaskBoard, BpmProjectFundingFlows,
  ],
  templateUrl: './project.page.html',
  styleUrls: ['./projects.page.scss', './project.page.scss'],
})
export class BpmProjectPage {
  readonly ctrl = inject(BpmProjectController);
}
