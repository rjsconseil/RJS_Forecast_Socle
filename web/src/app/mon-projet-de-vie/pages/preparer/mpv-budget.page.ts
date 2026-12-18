import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TextePipe } from '../../../core/textes';
import { BpmPageContext } from '../../bpm/contrat-interface/connexion';
import { BpmActBudgetType, BpmPageBanner, BpmRouterLink } from '../../bpm/contrat-interface/composants';
import { MpvBudgetController } from './mpv-budget.controller';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'mpv-budget',
  providers: [BpmPageContext],
  styleUrl: '../../bpm/contrat-interface/styles/life-management-page.scss',
  imports: [TextePipe, BpmPageBanner, BpmRouterLink, BpmActBudgetType],
  templateUrl: './mpv-budget.page.html',
})
export class MpvBudgetPage extends MpvBudgetController {}
