import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmObjectifPage } from '../../bpm/contrat-interface/composants';
import { mpvPagePath } from '../../mpv-parcours';

@Component({
  selector: 'mpv-objectif',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmObjectifPage],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<bpm-objectif-page />`,
})
export class MpvObjectifPage {}
