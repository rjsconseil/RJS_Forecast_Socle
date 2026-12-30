import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmReglementsPage } from '../../contrats/reglements';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';
import { mpvPagePath } from '../../mpv-parcours';

@Component({
  selector: 'mpv-reglements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmReglementsPage, Rjs2iamDirective],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<bpm-reglements-page rjs2iam="59" />`,
})
export class MpvReglementsPage {}
