import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { PROJECT_PAGE } from './project-page-host';
import { BpmOverrunRequestComponent } from './project-parts';

/** Écriture refusée faute de budget : part à accorder ou dépassement à autoriser, sur la fiche ou dans la fenêtre d'une tâche. */
@Component({
  selector: 'bpm-project-funding-flows',
  imports: [TextePipe, CentsPipe, BpmOverrunRequestComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-funding-flows.html',
  host: { style: 'display: contents' },
})
export class BpmProjectFundingFlows {
  protected readonly page = inject(PROJECT_PAGE);
}
