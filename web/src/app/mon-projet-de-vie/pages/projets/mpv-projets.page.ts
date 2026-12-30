import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BPM_CORE_LINKS, BPM_PAGE_PATH, BpmProjectsPage } from '../../contrats/projets';
import { mpvPagePath } from '../../mpv-parcours';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';

@Component({
  selector: 'mpv-projets',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmProjectsPage, Rjs2iamDirective],
  providers: [{ provide: BPM_PAGE_PATH, useValue: mpvPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<app-bpm-projects rjs2iam="8" />`,
})
export class MpvProjetsPage {}
