import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TextePipe } from '../../../core/textes';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';
import { BpmPageFrame, BpmRouterLink } from '../../contrats/vivre';
import { MpvPostesController } from './mpv-postes.controller';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'mpv-postes',
  imports: [TextePipe, BpmRouterLink, BpmPageFrame, Rjs2iamDirective],
  templateUrl: './mpv-postes.page.html',
  styles: `
    :host { display: block; }
    .bc-inline { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ecart-8) var(--ecart-12); }
    .bc-inline > span { flex: 1 1 16rem; min-width: 0; }
    .bc-form { display: grid; gap: var(--ecart-12); min-width: 0; }
    .bc-controls input { width: var(--part-100); min-width: 0; min-height: var(--dim-48); }
    .bc-table th a { color: inherit; text-decoration: underline dotted var(--muted); text-underline-offset: .2em; }
    .bc-table th a:hover, .bc-table th a:focus-visible { color: var(--astra-iris, var(--app-accent)); text-decoration-style: solid; }
    .bc-centers { display: grid; min-width: 0; grid-template-columns: minmax(0, 1fr); gap: var(--ecart-16); padding: var(--ecart-28); }
    @media (max-width: 640px) {
      .bc-centers { padding: var(--ecart-16); }
      .bc-centers .bc-controls { display: grid; grid-template-columns: minmax(0, 1fr); }
      .bc-table th a { overflow-wrap: anywhere; }
    }
  `,
})
export class MpvPostesPage extends MpvPostesController {}
