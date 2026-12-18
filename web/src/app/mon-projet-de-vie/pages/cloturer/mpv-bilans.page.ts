import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmBilansPage } from '../../bpm/contrat-interface/composants';
import { mpvPagePath } from '../../mpv-parcours';

@Component({
  selector: 'mpv-bilans',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmBilansPage],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<bpm-bilans-page titleKey="libelle.mpv.cloturer.bilans" leadKey="libelle.mpv.cloturer.bilans.aide" />`,
})
export class MpvBilansPage {}
