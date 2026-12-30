import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmProjectPage } from '../../contrats/projet';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';
import { mpvPagePath } from '../../mpv-parcours';

@Component({
  selector: 'mpv-projet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmProjectPage, Rjs2iamDirective],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<app-bpm-project rjs2iam="60" />`,
})
export class MpvProjetPage {}
