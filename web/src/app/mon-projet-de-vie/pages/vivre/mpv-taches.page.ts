import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmTasksPage } from '../../contrats/taches';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';
import { mpvPagePath } from '../../mpv-parcours';

@Component({
  selector: 'mpv-taches',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmTasksPage, Rjs2iamDirective],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<app-bpm-tasks rjs2iam="57" />`,
})
export class MpvTachesPage {}
