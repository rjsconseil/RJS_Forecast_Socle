import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmReglementsPage } from '../../bpm/contrat-interface/reglements';
import { mpvPagePath } from '../../mpv-parcours';

@Component({
  selector: 'mpv-reglements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmReglementsPage],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<bpm-reglements-page />`,
})
export class MpvReglementsPage {}
