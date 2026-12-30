import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, SignedCentsPipe } from '../../../core/format';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';
import { inputValue } from '../../../shared/dom-events';
import { TamponContextePage } from '../../contrats/connexion';
import { BpmAmount, BpmState } from '../../contrats/previsions';
import { MpvPrevisionsController } from './mpv-previsions.controller';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';

@Component({
  selector: 'mpv-previsions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, RouterLink, BpmState, BpmAmount, CentsPipe, SignedCentsPipe, Rjs2iamDirective],
  providers: [TamponContextePage],
  templateUrl: './mpv-previsions.page.html',
  styleUrl: './mpv-previsions.page.scss',
})
export class MpvPrevisionsPage extends MpvPrevisionsController {
  protected readonly inputValue = inputValue;
}
