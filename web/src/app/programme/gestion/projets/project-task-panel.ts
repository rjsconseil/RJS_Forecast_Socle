import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { CentsPipe } from '../../../core/format';
import { BpmFormDraft } from '../ui/form-draft';
import { BpmModal } from '../ui/modal';
import { BpmProjectChargeList } from './project-charge-list';
import { BpmOverrunRequestComponent, BpmTaskRequestsComponent } from './project-parts';
import { BpmProjectFundingFlows } from './project-funding-flows';
import { BpmTaskMoney, BpmTaskStatusButtons, BpmTaskTime } from './project-task-parts';
import { PROJECT_PAGE, ProjectTaskView } from './project-page-host';
import { TextePipe } from '../../../core/textes';
import { MentionPipe } from '../../../core/champs-obligatoires';

/**
 * Fenêtre d'une tâche de la fiche projet : part de budget, demande, dépenses et gains, retour au budget de vie,
 * historique. Sortie de project.page.html (rapport v4, point 3) ; l'état et les écritures restent à la page.
 */
@Component({
  selector: 'bpm-project-task-panel',
  imports: [TextePipe, MentionPipe, CentsPipe, BpmFormDraft, BpmModal, BpmProjectChargeList, BpmOverrunRequestComponent, BpmTaskRequestsComponent, BpmProjectFundingFlows, BpmTaskMoney, BpmTaskStatusButtons, BpmTaskTime],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-task-panel.html',
  // Sans boîte propre : la fenêtre se superpose à la fiche.
  host: { style: 'display: contents' },
  styleUrls: ['./project-tasks.scss', './project-task-panel.scss'],
})
export class BpmProjectTaskPanel {
  protected readonly page = inject(PROJECT_PAGE);
  readonly task = input.required<ProjectTaskView>();
}
