import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleCodePipe, GestesFoyer, type Cycle, type Poste, joursAvant, type Serie } from '../tampon';
import { FamilleDelai } from './famille-delai';
import { FamilleImagePoste } from './famille-image-poste';
import { FamilleMenu } from './famille-menu';
import { FamilleVisage } from './famille-visage';

const BIENTOT = 3;

/** Ce qui rentre ou ce qui sort régulièrement : une ligne par échéance, ce qu'elle pèse par mois, qui, et le total de la base au pied. */
@Component({
  selector: 'famille-regulier',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, ShortDatePipe, FamilleCodePipe, FamilleDelai, FamilleImagePoste, FamilleMenu, FamilleVisage],
  host: { class: 'fam-regulier', '[class.is-finie]': 'finies()' },
  templateUrl: './famille-regulier.html',
})
export class FamilleRegulier {
  readonly series = input.required<readonly Serie[]>();
  readonly postes = input.required<readonly Poste[]>();
  readonly cycle = input.required<Cycle>();
  /** Le nom du tableau, pour un lecteur d'écran. */
  readonly legende = input.required<string>();
  /** La moyenne par mois de toutes les lignes, donnée par la base. */
  readonly total = input<number | null>(null);
  readonly gestes = input(false);
  /** Des échéances finies : on dit quand elles se sont arrêtées, pas quand elles reviennent. */
  readonly finies = input(false);
  protected readonly actions = inject(GestesFoyer);
  /** La date suffit tant que l'échéance est loin ; en retard ou toute proche, elle se signale. */
  protected presse(s: Serie): boolean { const jours = joursAvant(s.prochaine); return jours !== null && jours <= BIENTOT; }
}
