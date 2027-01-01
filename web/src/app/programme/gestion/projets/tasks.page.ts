import { ChangeDetectionStrategy, Component, HostListener, inject, type OnInit } from '@angular/core';
import { CdkDrag, CdkDragHandle, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { CentsPipe } from '../../../core/format';
import { ItemSummaryComponent } from '../../../projects/workspace-parts';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';
import { TamponContextePage } from '../../../platform/tampon/tampon-contexte';
import { BpmAmount } from '../ui/amount';
import { BpmCompass } from '../ui/compass';
import { BpmPageBanner } from '../ui/page-banner';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmTaskEditor } from './project-editors';
import { BpmTasksController } from './tasks.controller';
import { inputValue } from '../../../shared/dom-events';

/** Tâches des projets de la vie : Présentation pure composée avec `BpmTasksController` (Zone Tampon). */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-bpm-tasks',
  providers: [TamponContextePage, BpmTasksController],
  imports: [
    TextePipe, FigureLabelPipe, BpmAmount, BpmCompass,
    BpmPageBanner, BpmTaskEditor, BpmRouterLink, CentsPipe,
    CdkDropListGroup, CdkDropList, CdkDrag, CdkDragHandle, ItemSummaryComponent,
  ],
  styleUrls: ['./projects.page.scss', './tableau-par-statut.scss'],
  templateUrl: './tasks.page.html',
})
export class BpmTasksPage implements OnInit {
  protected readonly inputValue = inputValue;
  readonly ctrl = inject(BpmTasksController);

  ngOnInit() {
    this.ctrl.init();
  }

  @HostListener('document:keydown.escape')
  protected onEscape() {
    this.ctrl.cancelDrag();
  }
}
