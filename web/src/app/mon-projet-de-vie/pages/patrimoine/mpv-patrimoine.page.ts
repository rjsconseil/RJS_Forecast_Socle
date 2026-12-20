import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmPatrimoineOverviewPage } from '../../bpm/contrat-interface/patrimoine';
import { mpvPagePath } from '../../mpv-parcours';

@Component({
  selector: 'mpv-patrimoine',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmPatrimoineOverviewPage],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<bpm-patrimoine-overview />`,
})
export class MpvPatrimoinePage {}
