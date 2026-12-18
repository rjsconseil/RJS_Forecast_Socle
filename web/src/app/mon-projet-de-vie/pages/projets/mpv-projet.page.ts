import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmProjectPage } from '../../bpm/contrat-interface/composants';
import { mpvPagePath } from '../../mpv-parcours';

@Component({
  selector: 'mpv-projet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmProjectPage],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<app-bpm-project />`,
})
export class MpvProjetPage {}
