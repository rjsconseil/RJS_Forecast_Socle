import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmExpensesPage } from '../../bpm/contrat-interface/composants';
import { mpvPagePath } from '../../mpv-parcours';
import { vueMouvements } from './mpv-volets';

@Component({
  selector: 'mpv-registre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmExpensesPage],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<bpm-page-expenses [quickCap]="true" [capsQuery]="plafonds" [centerVolet]="centerQuery" />`,
})
export class MpvRegistre {
  protected readonly plafonds = vueMouvements('plafonds');
  protected readonly centerQuery = (ref: string) => vueMouvements('registre', ref);
}
