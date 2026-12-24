import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleCodePipe, GestesProjets, statutsDeTache, type AxeDeTaches, type Nomme, type TacheVue } from '../tampon';
import { FamilleCoche } from './famille-coche';
import { FamilleDelai } from './famille-delai';
import { FamilleTacheReperes } from './famille-tache-reperes';
import { FamilleVisage } from './famille-visage';

/** Une tâche sur une ligne : la cocher, l'ouvrir, voir pour quand et par qui, changer son statut. Le groupe où elle est rangée ne se répète pas. */
@Component({
  selector: 'famille-tache-ligne',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, ShortDatePipe, FamilleCodePipe, FamilleCoche, FamilleDelai, FamilleTacheReperes, FamilleVisage],
  host: { class: 'fam-tache-ligne', '[class.is-faite]': "tache().statut === 'fait'" },
  template: `
    @let t = tache();
    <famille-coche [tache]="t" [actif]="actif()" />
    <div>
      @if (t.modifiable && actif()) { <button type="button" class="task-title-link" (click)="gestes.modifierJalon(t, lots())">{{ t.titre }}</button> } @else { <b>{{ t.titre }}</b> }
      @if (t.projetId && axe() !== 'projet') { <a class="fam-tache-projet" [routerLink]="lien(t.projetId)">{{ t.projet }}</a> }
      <famille-tache-reperes [tache]="t" [lot]="axe() !== 'lot'" />
    </div>
    <span class="fam-tache-quand">@if (t.jour) { <time [attr.datetime]="t.jour">{{ t.jour | shortDate }}</time> }@if (t.statut !== 'fait') { <famille-delai [jour]="t.jour" [jours]="t.joursRestants" /> }</span>
    @if (axe() !== 'personne') {
      @if (t.responsableId) { <famille-visage [membre]="t.responsableId" [sinon]="t.responsable" [nom]="true" /> } @else { <span class="fam-note" data-ton="attente">{{ 'libelle.famille.tache.sans-responsable' | texte }}</span> }
    }
    @if (cibles().length) {
      <select class="fam-deplacer" [name]="'statut-' + t.id" [attr.aria-label]="'libelle.famille.statuts.deplacer' | texte: { titre: t.titre }" (change)="gestes.avancerJalon(t, $any($event.target).value)">
        <option [value]="t.statut" selected>{{ t.statut | familleCode: 'familleStatutJalon' }}</option>
        @for (s of cibles(); track s) { <option [value]="s">{{ s | familleCode: 'familleStatutJalon' }}</option> }
      </select>
    } @else { <span class="fam-etat">{{ t.statut | familleCode: 'familleStatutJalon' }}</span> }
  `,
})
export class FamilleTacheLigne {
  readonly tache = input.required<TacheVue>();
  readonly lots = input<readonly Nomme[]>([]);
  readonly axe = input<AxeDeTaches>('echeance');
  readonly actif = input(true);
  protected readonly gestes = inject(GestesProjets);
  protected readonly lien = familleProjetUrl;
  protected readonly cibles = computed(() => (this.actif() ? statutsDeTache(this.tache()) : []));
}
