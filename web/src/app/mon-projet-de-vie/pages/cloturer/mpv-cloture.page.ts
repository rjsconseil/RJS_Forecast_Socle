import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmClosingPage } from '../../bpm/contrat-interface/composants';
import { mpvPagePath, mpvUrl } from '../../mpv-parcours';

@Component({
  selector: 'mpv-cloture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmClosingPage],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<app-bpm-closing-page titleKey="libelle.mpv.cloturer.cloture" leadKey="libelle.mpv.cloturer.cloture.aide" [capsTarget]="capsTarget" />`,
})
export class MpvCloturePage {
  protected readonly capsTarget = { path: mpvUrl('mouvements'), query: { volet: 'plafonds' } };
}
