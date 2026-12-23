import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { BpmPageContext } from '../../platform/page-context';
import { MetricTilesComponent } from '../../shared/metric-tiles.component';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleCycles } from '../composants/famille-cycles';
import { FamilleExplication } from '../composants/famille-explication';
import { FamilleLecture } from '../composants/famille-lecture';
import { familleUrl } from '../famille-parcours';
import { FamilleCodePipe, FamilleFoyer, FamilleTextePipe, GestesFoyer, relaisBudget, tuilesDuCycle } from '../tampon';

/** Le budget du cycle : les revenus et les charges réguliers, puis chaque poste face à son plafond. */
@Component({
  selector: 'famille-budget-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, ShortDatePipe, MetricTilesComponent, FamilleCodePipe, FamilleTextePipe, FamilleColonneBloc, FamilleCycles, FamilleExplication, FamilleLecture],
  templateUrl: './famille-budget.page.html',
})
export class FamilleBudgetPage {
  protected readonly relais = relaisBudget();
  protected readonly gestes = inject(GestesFoyer);
  protected readonly droits = inject(FamilleFoyer).droits;
  private readonly ctx = inject(BpmPageContext);
  protected readonly tuiles = tuilesDuCycle;
  protected readonly plafonds = familleUrl('plafonds');
  protected cycleOuvert() { return { cycle: this.ctx.query().get('cycle') }; }
  protected expliquer(poste: string | null): void { void this.ctx.setQuery({ poste }); }
}
