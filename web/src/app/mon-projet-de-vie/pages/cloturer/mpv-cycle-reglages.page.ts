import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ShortDatePipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { BpmPageFrame, BpmAmount, BpmRouterLink } from '../../contrats/cycle-reglages';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';
import { MpvCycleReglagesController } from './mpv-cycle-reglages.controller';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'mpv-cycle-reglages',
  imports: [TextePipe, BpmAmount, BpmRouterLink, ShortDatePipe, BpmPageFrame, Rjs2iamDirective],
  templateUrl: './mpv-cycle-reglages.page.html',
  styles: `
    /* Compléments absents de _budget-cycle.scss (jetons source uniquement), repris des réglages de BPM. */
    :host {
      display: block;
    }
    .bc-inline {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ecart-8) var(--ecart-12);
    }
    .bc-inline > span {
      flex: 1 1 16rem;
      min-width: 0;
    }
    .bc-alert p {
      margin: 0 0 var(--ecart-6);
    }
    .bc-alert p:last-child {
      margin-bottom: 0;
    }
    .bc-hero > p {
      margin: 0;
    }
    .bc-form {
      display: grid;
      gap: var(--ecart-12);
      min-width: 0;
    }
    .bc-controls input {
      width: var(--part-100);
      min-width: 0;
      min-height: var(--dim-48);
    }
    .bc-controls em {
      color: var(--muted);
      font-style: normal;
      font-weight: var(--fw-regular, 400);
    }
    .bc-ok {
      font-weight: var(--fw-semibold);
    }
    .bc-formula {
      text-align: left;
      white-space: normal;
    }
    .bc-formula code {
      padding: var(--ecart-2) var(--ecart-8);
      border-radius: var(--rayon-6, 6px);
      background: var(--soft);
    }
    .bc-links-cell {
      text-align: left;
      white-space: normal;
    }
    .bc-links-cell a {
      display: block;
    }
    .bc-table th small {
      display: block;
      margin-top: var(--ecart-4);
      color: var(--muted);
      font-weight: var(--fw-regular, 400);
    }
  `,
})
export class MpvCycleReglagesPage extends MpvCycleReglagesController {}
