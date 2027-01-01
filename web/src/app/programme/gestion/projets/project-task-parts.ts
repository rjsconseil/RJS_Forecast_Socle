// Morceaux d'une tâche communs à sa carte et à sa fenêtre : montants, temps, boutons de statut.
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { CentsPipe, PercentPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { BpmAmount } from '../ui/amount';
import { PROJECT_PAGE, type ProjectTaskView } from './project-page-host';

/** Part, reste (ou coût au temps passé), engagé et réglé d'une tâche. */
@Component({
  selector: 'bpm-task-money',
  imports: [TextePipe, CentsPipe, BpmAmount],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-task-money.html',
  host: { style: 'display: contents' },
  styleUrl: './project-tasks.scss',
})
export class BpmTaskMoney {
  protected readonly page = inject(PROJECT_PAGE);
  readonly task = input.required<ProjectTaskView>();
}

/** Temps consommé d'une tâche, rapporté à son temps prévu. */
@Component({
  selector: 'bpm-task-time',
  imports: [TextePipe, PercentPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-task-time.html',
  host: { style: 'display: contents' },
  styleUrl: './project-tasks.scss',
})
export class BpmTaskTime {
  protected readonly page = inject(PROJECT_PAGE);
  readonly task = input.required<ProjectTaskView>();
}

/** Changement de statut d'une tâche en un clic. */
@Component({
  selector: 'bpm-task-status-buttons',
  imports: [TextePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-task-status-buttons.html',
  host: { style: 'display: contents' },
  styleUrl: './project-task-status.scss',
})
export class BpmTaskStatusButtons {
  protected readonly page = inject(PROJECT_PAGE);
  readonly task = input.required<ProjectTaskView>();
}
