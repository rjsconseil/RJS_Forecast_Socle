import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleCodePipe, GestesProjets, estPasse, type Jalon, type Nomme } from '../tampon';

/** Une tâche en bref : quand, par qui, et le projet dont elle vient. Son titre ouvre la fenêtre qui la modifie. */
@Component({
  selector: 'famille-tache-carte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, ShortDatePipe, FamilleCodePipe],
  template: `
    @let t = tache();
    <h4>@if (t.modifiable) { <button type="button" class="task-title-link" (click)="gestes.modifierJalon(t, lots())" [attr.aria-label]="'libelle.famille.tache.modifier' | texte: { titre: t.titre }">{{ t.titre }}</button> } @else { {{ t.titre }} }</h4>
    @if (projet(); as p) { <a class="fam-tache-projet" [routerLink]="lien(p.id)"><span data-astra-icon="projets" aria-hidden="true"></span>{{ p.titre }}</a> }
    @if (t.note) { <p class="fam-note">{{ t.note }}</p> }
    <ul class="fam-reperes-courts">
      @if (t.type !== 'tache') { <li>{{ t.type | familleCode: 'familleTypeJalon' }}</li> }
      @if (t.jour) { <li [attr.data-ton]="t.statut !== 'fait' && passe(t.jour) ? 'danger' : null"><span data-astra-icon="echeance" aria-hidden="true"></span>{{ t.jour | shortDate }}@if (t.heure) { · {{ t.heure }} }</li> }
      <li [attr.data-ton]="t.responsable ? null : 'attente'"><span data-astra-icon="profil" aria-hidden="true"></span>{{ t.responsable ?? ('libelle.famille.tache.sans-responsable' | texte) }}</li>
      @if (t.lot) { <li>{{ t.lot }}</li> }
      @if (t.optionId) { <li>{{ 'libelle.famille.programme.vote' | texte }}</li> }
    </ul>
  `,
})
export class FamilleTacheCarte {
  readonly tache = input.required<Jalon>();
  /** Les lots du projet, proposés quand on modifie la tâche. */
  readonly lots = input<readonly Nomme[]>([]);
  /** Le projet, quand la page mélange les tâches de plusieurs. */
  readonly projet = input<{ id: string; titre: string } | null>(null);
  protected readonly gestes = inject(GestesProjets);
  protected readonly lien = familleProjetUrl;
  protected readonly passe = estPasse;
}
