import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleConseilDepart } from '../composants/famille-conseil-depart';
import { FamilleConseilFin } from '../composants/famille-conseil-fin';
import { FamilleConseilSeance } from '../composants/famille-conseil-seance';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleConseil } from '../tampon';

/** Le conseil de famille : une dizaine de minutes tous ensemble, un temps après l'autre, chacun présenté par une personne. */
@Component({
  selector: 'famille-conseil-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleColonneBloc, FamilleConseilDepart, FamilleConseilFin, FamilleConseilSeance, FamilleLecture],
  providers: [FamilleConseil],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="c.relais.vue()" (reprendre)="c.relais.rafraichir()" />
      @if (c.donnees()) {
        @if (c.temps(); as t) {
          <ng-template familleColonne="principale"><button type="button" class="btn btn-secondary" (click)="c.aller(null)">{{ 'libelle.famille.conseil.quitter' | texte }}</button></ng-template>
          <famille-conseil-seance [temps]="t" />
        } @else if (c.fini()) { <famille-conseil-fin /> }
        @else {
          <ng-template familleColonne="principale"><button type="button" class="btn btn-primary" (click)="c.commencer()">{{ 'libelle.famille.conseil.commencer' | texte }}</button></ng-template>
          <famille-conseil-depart />
        }
      }
    </div>
  `,
})
export class FamilleConseilPage {
  protected readonly c = inject(FamilleConseil);
}
