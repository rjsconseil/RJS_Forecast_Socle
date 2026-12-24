import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { GestesProjets, type Nomme, type TacheVue } from '../tampon';
import { FamilleCoche } from './famille-coche';
import { FamilleDelai } from './famille-delai';
import { FamilleTacheReperes } from './famille-tache-reperes';
import { FamilleVisage } from './famille-visage';

/** Une tâche dans une colonne : la cocher, l'ouvrir, voir pour quand, par qui, et ce qu'elle coûte. */
@Component({
  selector: 'famille-tache-carte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, ShortDatePipe, FamilleCoche, FamilleDelai, FamilleTacheReperes, FamilleVisage],
  host: { '[class.is-faite]': "tache().statut === 'fait'" },
  template: `
    @let t = tache();
    <div class="fam-tache-tete">
      <famille-coche [tache]="t" [actif]="actif()" />
      <h4>@if (t.modifiable && actif()) { <button type="button" class="task-title-link" (click)="gestes.modifierJalon(t, lots())" [attr.aria-label]="'libelle.famille.tache.modifier' | texte: { titre: t.titre }">{{ t.titre }}</button> } @else { {{ t.titre }} }</h4>
    </div>
    @if (t.projetId) { <a class="fam-tache-projet" [routerLink]="lien(t.projetId)">{{ t.projet }}</a> }
    @if (t.note) { <p class="fam-note">{{ t.note }}</p> }
    <div class="fam-tache-pied">
      @if (t.responsableId) { <famille-visage [membre]="t.responsableId" [sinon]="t.responsable" [nom]="true" /> } @else { <span class="fam-note" data-ton="attente">{{ 'libelle.famille.tache.sans-responsable' | texte }}</span> }
      @if (t.jour) { <span class="fam-tache-quand"><time [attr.datetime]="t.jour">{{ t.jour | shortDate }}</time>@if (t.statut !== 'fait') { <famille-delai [jour]="t.jour" [jours]="t.joursRestants" /> }</span> }
    </div>
    <famille-tache-reperes [tache]="t" />
  `,
})
export class FamilleTacheCarte {
  readonly tache = input.required<TacheVue>();
  /** Les lots du projet, proposés quand on modifie la tâche. */
  readonly lots = input<readonly Nomme[]>([]);
  readonly actif = input(true);
  protected readonly gestes = inject(GestesProjets);
  protected readonly lien = familleProjetUrl;
}
