import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmBilansPage } from '../../contrats/bilans';
import { mpvPagePath } from '../../mpv-parcours';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';

@Component({
  selector: 'mpv-bilans',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmBilansPage, Rjs2iamDirective],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<bpm-bilans-page rjs2iam="9" titleKey="libelle.mpv.cloturer.bilans" leadKey="libelle.mpv.cloturer.bilans.aide" />`,
})
export class MpvBilansPage {}
