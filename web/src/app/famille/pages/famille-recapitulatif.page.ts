import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { BpmPageContext } from '../../platform/page-context';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleComparaison } from '../composants/famille-comparaison';
import { FamilleCycles } from '../composants/famille-cycles';
import { FamilleAlertes, FamilleComptes, FamilleEquilibre } from '../composants/famille-listes';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleMouvements } from '../composants/famille-mouvements';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleFoyer, FamilleGestes, FamilleTextePipe, GestesEpargne, lectureDuRecapitulatif, relaisRecapitulatif } from '../tampon';

/** Le point à une date : cycle, postes, membres, projets, épargne et points d'attention, à garder ou à télécharger. */
@Component({
  selector: 'famille-recapitulatif-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, PercentPipe, ShortDatePipe, FamilleTextePipe, FamilleColonneBloc, FamilleAlertes, FamilleComparaison, FamilleComptes, FamilleCycles, FamilleEquilibre, FamilleLecture, FamilleMouvements],
  templateUrl: './famille-recapitulatif.page.html',
})
export class FamilleRecapitulatifPage {
  protected readonly relais = relaisRecapitulatif();
  protected readonly epargne = inject(GestesEpargne);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly ctx = inject(BpmPageContext);
  protected readonly projetUrl = familleProjetUrl;
  private readonly gestes = inject(FamilleGestes);
  protected choisir(cle: string, valeur: string): void { void this.ctx.setQuery({ [cle]: valeur }); }
  protected exporter(format: 'HTML' | 'MARKDOWN' | 'CSV'): void {
    void this.gestes.telecharger(`CHUB.FAMILLE.RECAPITULATIF.EXPORTER_${format}`, lectureDuRecapitulatif(this.ctx.query()));
  }
}
