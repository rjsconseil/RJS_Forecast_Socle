import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmClosingPage } from '../../contrats/cloture';
import { mpvPagePath, mpvUrl } from '../../mpv-parcours';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';

@Component({
  selector: 'mpv-cloture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmClosingPage, Rjs2iamDirective],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<app-bpm-closing-page rjs2iam="7" titleKey="libelle.mpv.cloturer.cloture" leadKey="libelle.mpv.cloturer.cloture.aide" [capsTarget]="capsTarget" />`,
})
export class MpvCloturePage {
  protected readonly capsTarget = { path: mpvUrl('mouvements'), query: { volet: 'plafonds' } };
}
