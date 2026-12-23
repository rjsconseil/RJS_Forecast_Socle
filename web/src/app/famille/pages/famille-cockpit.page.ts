import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleAlertes, FamilleEquilibre } from '../composants/famille-listes';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleMouvements } from '../composants/famille-mouvements';
import { familleProjetUrl, familleUrl } from '../famille-parcours';
import { FamilleAccueil, FamilleCodePipe, GestesProjets, nomDuCycle } from '../tampon';

/** L'accueil : où en est le cycle, ce qu'on attend de toi, ce qui presse. */
@Component({
  selector: 'famille-cockpit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, PercentPipe, ShortDatePipe, FamilleCodePipe, FamilleColonneBloc, FamilleAlertes, FamilleEquilibre, FamilleLecture, FamilleMouvements],
  templateUrl: './famille-cockpit.page.html',
})
export class FamilleCockpitPage {
  protected readonly relais = inject(FamilleAccueil).relais;
  protected readonly projets = inject(GestesProjets);
  protected readonly url = familleUrl;
  protected readonly projetUrl = familleProjetUrl;
  protected readonly nom = nomDuCycle;
}
