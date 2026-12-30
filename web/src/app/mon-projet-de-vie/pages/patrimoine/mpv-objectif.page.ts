import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmObjectifPage } from '../../contrats/objectif';
import { mpvPagePath } from '../../mpv-parcours';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';

@Component({
  selector: 'mpv-objectif',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmObjectifPage, Rjs2iamDirective],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<bpm-objectif-page rjs2iam="6" />`,
})
export class MpvObjectifPage {}
