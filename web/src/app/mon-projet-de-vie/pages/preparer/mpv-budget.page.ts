import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TextePipe } from '../../../core/textes';
import { TamponContextePage } from '../../contrats/connexion';
import { BpmActBudgetType, BpmPageBanner, BpmRouterLink } from '../../contrats/budget';
import { MpvBudgetController } from './mpv-budget.controller';
import { Rjs2iamDirective } from '../../../suite-cadre/rjs-2iam.directive';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'mpv-budget',
  providers: [TamponContextePage],
  styleUrl: '../../contrats/styles/life-management-page.scss',
  imports: [TextePipe, BpmPageBanner, BpmRouterLink, BpmActBudgetType, Rjs2iamDirective],
  templateUrl: './mpv-budget.page.html',
})
export class MpvBudgetPage extends MpvBudgetController {}
