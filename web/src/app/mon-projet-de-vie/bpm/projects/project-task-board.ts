import { CdkDrag, CdkDragHandle, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { CentsPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { BpmOverflowDirective } from '../ui/overflow';
import { PROJECT_PAGE } from './project-page-host';
import { BpmTaskMoney, BpmTaskStatusButtons, BpmTaskTime } from './project-task-parts';

/** Tableau des tâches d'un projet par statut, avec glisser-déposer. L'état et les écritures restent à la page. */
@Component({
  selector: 'bpm-project-task-board',
  imports: [TextePipe, CentsPipe, CdkDrag, CdkDragHandle, CdkDropList, CdkDropListGroup, BpmOverflowDirective, BpmTaskMoney, BpmTaskStatusButtons, BpmTaskTime],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-task-board.html',
  host: { style: 'display: contents' },
  styleUrls: ['./projects.page.scss', './project-tasks.scss'],
})
export class BpmProjectTaskBoard {
  protected readonly page = inject(PROJECT_PAGE);

  @HostListener('document:keydown.escape')
  protected onEscape() {
    this.page.commands.cancelDrag();
  }
}
