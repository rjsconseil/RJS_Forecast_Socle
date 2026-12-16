import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BpmObjectifPage } from '../bpm/pages/objectif.page';
import { BPM_CORE_LINKS, BPM_PAGE_PATH } from '../bpm/ui/bpm-page-path';
import { astraPagePath } from './astra.application';

@Component({
  selector: 'astra-goal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmObjectifPage],
  providers: [{ provide: BPM_PAGE_PATH, useValue: astraPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<bpm-objectif-page />`,
})
export class AstraGoalPage {}
