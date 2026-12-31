import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CentsPipe, SignedCentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleTextePipe, etatDuPlafond, relaisDuPoste, type Cycle, type Poste } from '../tampon';
import { FamilleImagePoste } from './famille-image-poste';
import { FamilleJauge } from './famille-jauge';
import { FamilleLecture } from './famille-lecture';
import { FamilleMouvements } from './famille-mouvements';
import { FamilleVisage } from './famille-visage';

/** Un poste face à son plafond : où il en est dans le cycle, qui l'a payé, et ses mouvements quand on ouvre la carte. */
@Component({
  selector: 'famille-poste-carte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, SignedCentsPipe, FamilleTextePipe, FamilleImagePoste, FamilleJauge, FamilleLecture, FamilleMouvements, FamilleVisage],
  host: { class: 'fam-poste', role: 'listitem', '[class.is-ouvert]': 'ouvert()', '[attr.data-ton]': 'etat().ton' },
  templateUrl: './famille-poste-carte.html',
})
export class FamillePosteCarte {
  readonly poste = input.required<Poste>();
  readonly cycle = input.required<Cycle>();
  /** Payer, corriger ou écarter une ligne. */
  readonly gestes = input(false);
  /** Changer la limite : un parent pilote seulement. */
  readonly plafonnable = input(false);
  readonly ouvert = input(false);
  readonly basculer = output<void>();
  readonly plafonner = output<void>();
  readonly expliquer = output<void>();
  protected readonly etat = computed(() => etatDuPlafond(this.poste().niveau));
  /** Les mouvements ne sont lus qu'une fois la carte ouverte. */
  protected readonly lignes = relaisDuPoste(() => (this.ouvert() ? this.poste().id : null));
}
