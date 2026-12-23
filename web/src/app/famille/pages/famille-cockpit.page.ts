import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleAlertes, FamilleComptes, FamilleEquilibre } from '../composants/famille-listes';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleMouvements } from '../composants/famille-mouvements';
import { FamilleProjetCarte } from '../composants/famille-projet-carte';
import { familleProjetUrl, familleUrl } from '../famille-parcours';
import { GestesProjets, nomDuCycle, relaisCockpit } from '../tampon';

/** L'accueil : où en est le cycle, ce qu'on attend de toi, ce qui presse. */
@Component({
  selector: 'famille-cockpit-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, ShortDatePipe, FamilleAlertes, FamilleComptes, FamilleEquilibre, FamilleLecture, FamilleMouvements, FamilleProjetCarte],
  templateUrl: './famille-cockpit.page.html',
})
export class FamilleCockpitPage {
  protected readonly relais = relaisCockpit();
  protected readonly projets = inject(GestesProjets);
  protected readonly url = familleUrl;
  protected readonly projetUrl = familleProjetUrl;
  protected readonly nom = nomDuCycle;
}
