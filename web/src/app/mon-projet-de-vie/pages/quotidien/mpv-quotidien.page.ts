import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe, SignedCentsPipe } from '../../../core/format';
import { TamponContextePage } from '../../contrats/connexion';
import { BpmQuickSettle, BpmState, BpmAmount, BpmFigureTrace } from '../../contrats/quotidien';
import { PageToolbar } from '../../../shared/page-toolbar.component';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';
import { MpvQuotidienController } from './mpv-quotidien.controller';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';

@Component({
  selector: 'mpv-quotidien',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, RouterLink, PageToolbar, BpmState, BpmQuickSettle, BpmAmount, BpmFigureTrace, CentsPipe, SignedCentsPipe, ShortDatePipe, Rjs2iamDirective],
  providers: [TamponContextePage],
  templateUrl: './mpv-quotidien.page.html',
  styleUrl: './mpv-quotidien.page.scss',
})
export class MpvQuotidienPage extends MpvQuotidienController {}
