import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { GestesProjets, type ProjetDeLaTache, type TacheVue } from '../tampon';
import { FamilleCoche } from './famille-coche';
import { FamilleTacheQuand } from './famille-tache-quand';
import { FamilleTacheQui } from './famille-tache-qui';
import { FamilleTacheReperes } from './famille-tache-reperes';

/** Une tâche dans une colonne : la cocher, l'ouvrir, voir pour quand, par qui, et ce qu'elle coûte. */
@Component({
  selector: 'famille-tache-carte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, FamilleCoche, FamilleTacheQuand, FamilleTacheQui, FamilleTacheReperes],
  host: { '[class.is-faite]': "tache().statut === 'fait'" },
  template: `
    @let t = tache();
    <div class="fam-tache-tete">
      <famille-coche [tache]="t" [actif]="actif()" />
      <h4>@if (t.modifiable && actif()) { <button type="button" class="task-title-link" (click)="gestes.modifierJalon(t, projet().lots)" [attr.aria-label]="'libelle.famille.tache.modifier' | texte: { titre: t.titre }">{{ t.titre }}</button> } @else { {{ t.titre }} }</h4>
    </div>
    @if (t.projetId) { <a class="fam-tache-projet" [routerLink]="lien(t.projetId)">{{ t.projet }}</a> }
    @if (t.note) { <p class="fam-note">{{ t.note }}</p> }
    <div class="fam-tache-pied">
      <famille-tache-qui [tache]="t" [projet]="projet()" [actif]="actif()" />
      @if (t.jour) { <famille-tache-quand [tache]="t" /> }
    </div>
    <famille-tache-reperes [tache]="t" />
  `,
})
export class FamilleTacheCarte {
  readonly tache = input.required<TacheVue>();
  /** Son projet : ses lots et son équipe, proposés quand on la modifie ou qu'on la confie. */
  readonly projet = input.required<ProjetDeLaTache>();
  readonly actif = input(true);
  protected readonly gestes = inject(GestesProjets);
  protected readonly lien = familleProjetUrl;
}
