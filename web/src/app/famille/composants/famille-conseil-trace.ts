import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleConseil } from '../tampon';
import { FamilleVisages } from './famille-visage';

/** Le dernier temps : le compte rendu, écrit ensemble. Les décisions et la prochaine tâche de chacun s'ajoutent d'un geste. */
@Component({
  selector: 'famille-conseil-trace',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleVisages],
  template: `
    @if (c.propositions().length) {
      <div class="fam-puces" role="group" [attr.aria-label]="'libelle.famille.conseil.trace.ajouter' | texte">
        @for (p of c.propositions(); track p.cle) { <button type="button" class="fam-puce" (click)="c.ajouter(p.lignes)"><span data-astra-icon="plus" aria-hidden="true"></span>{{ p.titre | texte }} <small>{{ p.lignes.length }}</small></button> }
      </div>
    }
    <textarea class="fam-feuille" rows="8" maxlength="1800" [value]="c.notes()" (input)="c.noter($any($event.target).value)" [attr.aria-label]="'libelle.famille.conseil.nos-notes' | texte" [placeholder]="'libelle.famille.conseil.trace.exemple' | texte"></textarea>
    <p class="fam-autour"><famille-visages [membres]="ids()" taille="moyen" [max]="8" /> {{ 'libelle.famille.conseil.trace.la' | texte }}</p>
    @if (!c.foyer.droits().gerer) { <p class="fam-note">{{ 'libelle.famille.conseil.trace.parents' | texte }}</p> }
  `,
})
export class FamilleConseilTrace {
  protected readonly c = inject(FamilleConseil);
  protected readonly ids = () => this.c.presents().map((m) => m.id);
}
