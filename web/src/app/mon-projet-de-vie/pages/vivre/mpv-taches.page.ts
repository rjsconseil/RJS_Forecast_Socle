import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmTasksPage } from '../../bpm/contrat-interface/composants';
import { mpvPagePath } from '../../mpv-parcours';

@Component({
  selector: 'mpv-taches',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmTasksPage],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<app-bpm-tasks />`,
})
export class MpvTachesPage {}
