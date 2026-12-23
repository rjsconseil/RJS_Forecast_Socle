import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, SignedCentsPipe } from '../../../core/format';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';
import { inputValue } from '../../../shared/dom-events';
import { BpmPageContext } from '../../bpm/contrat-interface/connexion';
import { BpmAmount, BpmState } from '../../bpm/contrat-interface/previsions';
import { MpvPrevisionsController } from './mpv-previsions.controller';

@Component({
  selector: 'mpv-previsions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, RouterLink, BpmState, BpmAmount, CentsPipe, SignedCentsPipe],
  providers: [BpmPageContext],
  templateUrl: './mpv-previsions.page.html',
  styleUrl: './mpv-previsions.page.scss',
})
export class MpvPrevisionsPage extends MpvPrevisionsController {
  protected readonly inputValue = inputValue;
}
