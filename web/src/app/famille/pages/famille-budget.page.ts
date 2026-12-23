import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { BpmPageContext } from '../../platform/page-context';
import { ModalComponent } from '../../shared/modal.component';
import { FamilleCycles } from '../composants/famille-cycles';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleMouvements } from '../composants/famille-mouvements';
import { FamilleCodePipe, FamilleFoyer, FamilleTextePipe, GestesFoyer, relaisBudget, relaisExplication } from '../tampon';

/** Le budget du cycle : les revenus et les charges réguliers, puis chaque poste face à son plafond. */
@Component({
  selector: 'famille-budget-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, ShortDatePipe, ModalComponent, FamilleCodePipe, FamilleTextePipe, FamilleCycles, FamilleLecture, FamilleMouvements],
  templateUrl: './famille-budget.page.html',
})
export class FamilleBudgetPage {
  protected readonly relais = relaisBudget();
  protected readonly explication = relaisExplication();
  protected readonly gestes = inject(GestesFoyer);
  protected readonly droits = inject(FamilleFoyer).droits;
  private readonly ctx = inject(BpmPageContext);
  protected expliquer(poste: string | null): void { void this.ctx.setQuery({ poste }); }
}
