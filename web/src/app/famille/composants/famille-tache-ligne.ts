import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleCodePipe, GestesProjets, statutsDeTache, type AxeDeTaches, type ProjetDeLaTache, type TacheVue } from '../tampon';
import { FamilleCoche } from './famille-coche';
import { FamilleTacheQuand } from './famille-tache-quand';
import { FamilleTacheQui } from './famille-tache-qui';
import { FamilleTacheReperes } from './famille-tache-reperes';

/** Une tâche sur une ligne : la cocher, l'ouvrir, voir pour quand et par qui, changer son statut. Le groupe où elle est rangée ne se répète pas. */
@Component({
  selector: 'famille-tache-ligne',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, FamilleCodePipe, FamilleCoche, FamilleTacheQuand, FamilleTacheQui, FamilleTacheReperes],
  host: { class: 'fam-tache-ligne', '[class.is-faite]': "tache().statut === 'fait'" },
  template: `
    @let t = tache();
    <famille-coche [tache]="t" [actif]="actif()" />
    <div>
      @if (t.modifiable && actif()) { <button type="button" class="task-title-link" (click)="gestes.modifierJalon(t, projet().lots)">{{ t.titre }}</button> } @else { <b>{{ t.titre }}</b> }
      @if (t.projetId && axe() !== 'projet') { <a class="fam-tache-projet" [routerLink]="lien(t.projetId)">{{ t.projet }}</a> }
      <famille-tache-reperes [tache]="t" [lot]="axe() !== 'lot'" />
    </div>
    <famille-tache-quand [tache]="t" />
    @if (axe() !== 'personne' || !t.responsableId) { <famille-tache-qui [tache]="t" [projet]="projet()" [actif]="actif()" [toujours]="axe() === 'personne'" /> }
    @if (cibles().length) {
      <select class="fam-deplacer" [name]="'statut-' + t.id" [attr.aria-label]="'libelle.famille.statuts.deplacer' | texte: { titre: t.titre }" (change)="gestes.avancerJalon(t, $any($event.target).value); $any($event.target).selectedIndex = 0">
        <option [value]="t.statut" selected>{{ t.statut | familleCode: 'familleStatutJalon' }}</option>
        @for (s of cibles(); track s) { <option [value]="s">{{ s | familleCode: 'familleStatutJalon' }}</option> }
      </select>
    } @else { <span class="fam-etat">{{ t.statut | familleCode: 'familleStatutJalon' }}</span> }
  `,
})
export class FamilleTacheLigne {
  readonly tache = input.required<TacheVue>();
  readonly projet = input.required<ProjetDeLaTache>();
  readonly axe = input<AxeDeTaches>('echeance');
  readonly actif = input(true);
  protected readonly gestes = inject(GestesProjets);
  protected readonly lien = familleProjetUrl;
  protected readonly cibles = computed(() => (this.actif() ? statutsDeTache(this.tache()) : []));
}
