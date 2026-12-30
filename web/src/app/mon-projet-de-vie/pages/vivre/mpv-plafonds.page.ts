import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmCapsPage } from '../../contrats/vivre';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';
import { mpvPagePath } from '../../mpv-parcours';
import { vueMouvements } from './mpv-volets';

@Component({
  selector: 'mpv-plafonds',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmCapsPage, Rjs2iamDirective],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<app-bpm-caps-page rjs2iam="53" leadKey="libelle.mpv.preparer.plafonds.aide" [postesQuery]="postes" [posteVolet]="poste" [clickableGauge]="true" />`,
})
export class MpvPlafondsPage {
  protected readonly postes = vueMouvements('postes');
  protected readonly poste = (ref: string) => vueMouvements('plafonds', ref);
}
