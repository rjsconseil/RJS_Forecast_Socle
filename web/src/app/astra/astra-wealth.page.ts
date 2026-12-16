import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BpmPatrimoineOverviewPage } from '../bpm/pages/patrimoine-overview.page';
import { BPM_CORE_LINKS, BPM_PAGE_PATH } from '../bpm/ui/bpm-page-path';
import { astraPagePath } from './astra.application';

@Component({
  selector: 'astra-wealth',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BpmPatrimoineOverviewPage],
  providers: [{ provide: BPM_PAGE_PATH, useValue: astraPagePath }, { provide: BPM_CORE_LINKS, useValue: false }],
  template: `<bpm-patrimoine-overview />`,
})
export class AstraWealthPage {}
