import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { CentsPipe, ShortDatePipe, SignedCentsPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import type { BpmRegister } from '../../../platform/connexion';
import { BpmPageContext } from '../../../platform/page-context';
import { BpmAmount } from '../ui/amount';
import { BpmExpensesController } from './expenses.controller';

/**
 * Mouvements : ce qui entre, ce qui sort et la différence, avec les lectures rapides du registre.
 * Le cadre reste dans la page : sa mise en page le vise comme bloc direct de la liste.
 */
@Component({
  selector: 'section[bpmExpenseSynthesis]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, FormsModule, BpmAmount, CentsPipe, ShortDatePipe, SignedCentsPipe],
  styleUrl: './vision-workspace.scss',
  templateUrl: './expense-synthesis.html',
})
export class BpmExpenseSynthesis {
  readonly register = input.required<BpmRegister>({ alias: 'bpmExpenseSynthesis' });
  protected readonly ctx = inject(BpmPageContext);
  protected readonly ctrl = inject(BpmExpensesController);
}
