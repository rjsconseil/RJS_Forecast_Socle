import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleConseil } from '../tampon';
import { FamilleSection } from './famille-section';
import { FamilleVisage } from './famille-visage';

/** Avant de commencer : qui est là, ce qu'on va voir et qui le présente, puis ce qu'on avait retenu les fois d'avant. */
@Component({
  selector: 'famille-conseil-depart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, ShortDatePipe, FamilleSection, FamilleVisage],
  templateUrl: './famille-conseil-depart.html',
  host: { class: 'fam-pile' },
})
export class FamilleConseilDepart {
  protected readonly c = inject(FamilleConseil);
  protected readonly membres = this.c.foyer.membres;
  protected readonly moi = this.c.foyer.moi;
}
