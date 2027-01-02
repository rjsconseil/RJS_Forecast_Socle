import { ChangeDetectionStrategy, Component, inject, type OnInit } from '@angular/core';
import { CentsPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { TamponContextePage } from '../../../platform/tampon/tampon-contexte';
import { BpmAmount } from '../ui/amount';
import { BpmCompass } from '../ui/compass';
import { BpmModal } from '../ui/modal';
import { BpmPageBanner } from '../ui/page-banner';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmEnvelopeDialog } from './funding-dialogs';
import { BpmProjectEditor, BpmTaskEditor } from './project-editors';
import { BpmProjectOverviewSummaryComponent } from './project-overview-summary';
import { BpmBudgetMeterComponent, BpmOverrunRequestComponent } from './project-parts';
import { BpmProjectsController } from './projects.controller';
import { inputValue } from '../../../shared/dom-events';

/** Projets de la vie : Présentation pure composée avec `BpmProjectsController` (Zone Tampon). */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-bpm-projects',
  providers: [TamponContextePage, BpmProjectsController],
  imports: [
    TextePipe, BpmAmount, BpmCompass,
    BpmProjectEditor, BpmTaskEditor, BpmPageBanner,
    BpmProjectOverviewSummaryComponent, BpmRouterLink, CentsPipe,
    BpmModal, BpmBudgetMeterComponent, BpmEnvelopeDialog, BpmOverrunRequestComponent,
  ],
  styleUrls: ['./projects.page.scss', './projects-cockpit.scss', './tableau-par-statut.scss'],
  templateUrl: './projects.page.html',
})
export class BpmProjectsPage implements OnInit {
  protected readonly inputValue = inputValue;
  readonly ctrl = inject(BpmProjectsController);

  ngOnInit() {
    this.ctrl.init();
  }
}
