import { inputValue } from '../../../shared/dom-events';
import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CdkDrag, CdkDragHandle, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { CentsPipe, PercentPipe, ShortDatePipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { BpmPageContext } from '../../../platform/page-context';
import { BpmAmount } from '../ui/amount';
import { BpmCompass } from '../ui/compass';
import { BpmEntryFlow } from '../ui/entry-flow';
import { BpmLineDetail } from '../ui/line-detail';
import { BpmModal } from '../ui/modal';
import { BpmOverflowDirective } from '../ui/overflow';
import { BpmPageBanner } from '../ui/page-banner';
import { BpmProjectFlowsPanel } from '../ui/project-flows';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmTaskShareDialog } from './funding-dialogs';
import { BpmLifeProjectCockpit } from './life-project-cockpit';
import { BpmProjectAbandonPanel } from './project-abandon-panel';
import { BpmProjectChargeList } from './project-charge-list';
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
  providers: [BpmPageContext, BpmProjectController, { provide: PROJECT_PAGE, useExisting: BpmProjectController }],
  imports: [
    TextePipe, BpmAmount, BpmProjectFlowsPanel, BpmCompass, BpmTaskShareDialog,
    BpmPageBanner, NgTemplateOutlet, CdkDrag, CdkDragHandle, CdkDropList, CdkDropListGroup,
    BpmRouterLink, CentsPipe, ShortDatePipe, BpmOverrunRequestComponent, BpmEntryFlow,
    BpmLineDetail, BpmTaskRequestsComponent, BpmLifeProjectCockpit, BpmProjectChargeList,
    BpmProjectAbandonPanel, BpmProjectEnvelopeForm, BpmProjectOverrunsPanel,
    BpmProjectEditor, BpmTaskEditor, BpmOverflowDirective, BpmModal, BpmProjectTaskPanel, PercentPipe,
  ],
  templateUrl: './project.page.html',
  styleUrls: ['./projects.page.scss', './project.page.scss', './project-task-status.scss'],
})
export class BpmProjectPage {
  protected readonly inputValue = inputValue;
  readonly ctrl = inject(BpmProjectController);

  @HostListener('document:keydown.escape')
  protected onEscape() {
    this.ctrl.cancelDrag();
  }
}
