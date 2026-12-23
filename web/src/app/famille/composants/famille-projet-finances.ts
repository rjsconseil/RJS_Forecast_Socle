import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleCodePipe, FamilleFoyer, GestesProjets, type ProjetVue } from '../tampon';
import { FamilleMouvements } from './famille-mouvements';

/** L'argent d'un projet : d'où il vient, ses lots, ses dépassements et ses règlements. */
@Component({
  selector: 'famille-projet-finances',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, FamilleCodePipe, FamilleMouvements],
  templateUrl: './famille-projet-finances.html',
})
export class FamilleProjetFinances {
  readonly vue = input.required<ProjetVue>();
  /** Une dépense à saisir, rangée dans ce lot. */
  readonly depense = output<string>();
  protected readonly gestes = inject(GestesProjets);
  protected readonly droits = inject(FamilleFoyer).droits;
}
