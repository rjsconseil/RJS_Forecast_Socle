import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CentsPipe, PercentPipe, ShortDatePipe } from '../../../core/format';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';
import { TamponContextePage } from '../../contrats/connexion';
import { BpmPageFrame, BpmState, BpmAmount, BpmRouterLink, BpmModal, BpmGoalEditor } from '../../contrats/objectifs-dates';
import { MpvObjectifsDatesController } from './mpv-objectifs-dates.controller';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'mpv-objectifs-dates',
  providers: [TamponContextePage],
  imports: [TextePipe, FigureLabelPipe, BpmAmount, FormsModule, BpmRouterLink, BpmPageFrame, CentsPipe, ShortDatePipe, PercentPipe,
    BpmGoalEditor, BpmState, BpmModal, Rjs2iamDirective],
  styleUrl: './mpv-objectifs-dates.page.scss',
  templateUrl: './mpv-objectifs-dates.page.html',
})
export class MpvObjectifsDatesPage extends MpvObjectifsDatesController {}
