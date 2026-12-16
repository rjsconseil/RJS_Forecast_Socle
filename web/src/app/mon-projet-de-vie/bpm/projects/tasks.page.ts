import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CdkDrag, CdkDragHandle, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { CentsPipe } from '../../../core/format';
import { ItemSummaryComponent } from '../../../projects/workspace-parts';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';
import { BpmAmount } from '../ui/amount';
import { BpmCompass } from '../ui/compass';
import { BpmPageBanner, BpmPageContext } from '../ui';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmTaskEditor } from './project-editors';
import { BpmTasksController } from './tasks.controller';
import { inputValue } from '../../../shared/dom-events';

/**
 * Tâches des projets de la vie (BPM-Astra) : délègue toute la logique au contrôleur headless `BpmTasksController`.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-bpm-tasks',
  providers: [BpmPageContext],
  imports: [
    TextePipe, FigureLabelPipe, BpmAmount, BpmCompass,
    BpmPageBanner, BpmTaskEditor, BpmRouterLink, CentsPipe,
    CdkDropListGroup, CdkDropList, CdkDrag, CdkDragHandle, ItemSummaryComponent,
  ],
  styleUrl: './projects.page.scss',
  templateUrl: './tasks.page.html',
})
export class BpmTasksPage extends BpmTasksController {
  protected readonly inputValue = inputValue;}
