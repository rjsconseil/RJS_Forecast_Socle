import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CentsPipe, ShortDatePipe, dateHeure } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { BpmPageContext } from '../../platform/page-context';
import { MetricTilesComponent } from '../../shared/metric-tiles.component';
import { ModalComponent } from '../../shared/modal.component';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleCycles } from '../composants/famille-cycles';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleMouvements } from '../composants/famille-mouvements';
import { FILTRES_DES_MOUVEMENTS, FamilleCodePipe, FamilleFoyer, FamilleTextePipe, GestesMouvements, relaisFiche, relaisMouvements, tuilesDuCycle } from '../tampon';

/** Le registre : tout ce qui entre et sort sur un cycle, avec la fiche de chaque mouvement. */
@Component({
  selector: 'famille-mouvements-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, ShortDatePipe, MetricTilesComponent, ModalComponent, FamilleColonneBloc, FamilleCodePipe, FamilleTextePipe, FamilleCycles, FamilleLecture, FamilleMouvements],
  templateUrl: './famille-mouvements.page.html',
})
export class FamilleMouvementsPage {
  protected readonly relais = relaisMouvements();
  protected readonly tuiles = tuilesDuCycle;
  protected readonly fiche = relaisFiche();
  protected readonly gestes = inject(GestesMouvements);
  protected readonly foyer = inject(FamilleFoyer);
  protected readonly ctx = inject(BpmPageContext);
  protected readonly etats = ['regle', 'engage', 'prevu', 'retard'];
  protected readonly quand = dateHeure;
  protected readonly filtre = computed(() => FILTRES_DES_MOUVEMENTS.some((cle) => this.ctx.query().get(cle)));
  protected filtrer(cle: string, valeur: string): void { void this.ctx.setQuery({ [cle]: valeur }, { replace: true }); }
  protected effacer(): void { void this.ctx.setQuery(Object.fromEntries(FILTRES_DES_MOUVEMENTS.map((cle) => [cle, null]))); }
  protected fermer(): void { void this.ctx.setQuery({ fiche: null }); }
}
