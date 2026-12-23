import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { CentsPipe, PercentPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleCodePipe, FamilleFoyer, GestesMouvements, GestesProjets, type ProjetVue } from '../tampon';
import { FamilleMouvements } from './famille-mouvements';

/** L'argent d'un projet : son enveloppe, ses trois soldes, ses lots, ses dépassements et ses règlements. */
@Component({
  selector: 'famille-projet-finances',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, PercentPipe, ShortDatePipe, FamilleCodePipe, FamilleMouvements],
  templateUrl: './famille-projet-finances.html',
})
export class FamilleProjetFinances {
  readonly vue = input.required<ProjetVue>();
  protected readonly gestes = inject(GestesProjets);
  protected readonly droits = inject(FamilleFoyer).droits;
  private readonly mouvements = inject(GestesMouvements);
  /** Saisir une dépense du projet ; `lotId` la range dans un lot, et la source suit l'enveloppe du projet. */
  protected depenser(lotId = ''): void {
    const { projet } = this.vue();
    void this.mouvements.saisir({ projetId: projet.id, lotId, source: projet.enveloppePatrimoineCents > projet.enveloppeCycleCents ? 'patrimoine' : 'cycle' });
  }
}
