import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmProjectsPage } from '../../bpm/contrat-interface/composants';
import { mpvPagePath } from '../../mpv-parcours';

@Component({
  selector: 'mpv-projets',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmProjectsPage],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<app-bpm-projects />`,
})
export class MpvProjetsPage {}
