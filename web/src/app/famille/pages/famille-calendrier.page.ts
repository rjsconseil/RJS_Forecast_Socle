import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleAnnee } from '../composants/famille-annee';
import { FamilleGrille } from '../composants/famille-grille';
import { FamilleJour } from '../composants/famille-jour';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleVoirPour } from '../composants/famille-visage';
import { FamilleFoyer, FamilleTextePipe, GENRES, relaisCalendrier } from '../tampon';

/** Le calendrier du foyer : l'argent, les tâches, les votes et les grandes dates sur une même grille, avec de quoi agir sur chaque jour. */
@Component({
  selector: 'famille-calendrier-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, FamilleTextePipe, FamilleColonneBloc, FamilleAnnee, FamilleGrille, FamilleJour, FamilleLecture, FamilleVoirPour],
  templateUrl: './famille-calendrier.page.html',
})
export class FamilleCalendrierPage {
  protected readonly c = relaisCalendrier();
  protected readonly foyer = inject(FamilleFoyer);
  protected readonly genres = GENRES;
  protected aller(evenement: Event): void { const { value } = evenement.target as HTMLInputElement; if (value) void this.c.choisir(value); }
}
