import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import type { Mouvement } from '../tampon';
import { FamilleLigne } from './famille-ligne';

/** Une liste de mouvements, partout la même ; ailleurs que dans le registre, chaque ligne ouvre la fiche du mouvement. */
@Component({
  selector: 'famille-mouvements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleLigne],
  template: `
    @if (mouvements().length) {
      <ul class="fam-lignes" [class.a-gestes]="gestes()">@for (m of mouvements(); track m.id) { <li><famille-ligne [m]="m" [gestes]="gestes()" [liens]="liens()" [surPlace]="surPlace()" [sans]="sans()" /></li> }</ul>
    } @else { <p class="fam-vide">{{ vide() | texte }}</p> }
  `,
})
export class FamilleMouvements {
  readonly mouvements = input.required<readonly Mouvement[]>();
  readonly gestes = input(false);
  readonly liens = input(true);
  readonly surPlace = input(false);
  readonly sans = input<string | null>(null);
  readonly vide = input('libelle.famille.vide.aucun-mouvement');
}
