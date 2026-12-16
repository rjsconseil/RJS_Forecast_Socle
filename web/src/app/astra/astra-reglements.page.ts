import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BpmReglementsPage } from '../bpm/projects/reglements.page';
import { BPM_CORE_LINKS, BPM_PAGE_PATH } from '../bpm/ui/bpm-page-path';
import { astraPagePath } from './astra.application';

@Component({
  selector: 'astra-reglements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmReglementsPage],
  providers: [{ provide: BPM_PAGE_PATH, useValue: astraPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<bpm-reglements-page />`,
})
export class AstraReglementsPage {}
