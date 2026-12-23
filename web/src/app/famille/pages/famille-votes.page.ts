import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { BpmPageContext } from '../../platform/page-context';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleSujet } from '../composants/famille-sujet';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleFoyer, GestesDecisions, relaisVotes } from '../tampon';

/** Toutes les questions ouvertes, tous projets confondus ; celles qui attendent la personne viennent d'abord. */
@Component({
  selector: 'famille-votes-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, FamilleColonneBloc, FamilleLecture, FamilleSujet],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="v.relais.vue()" (reprendre)="v.relais.rafraichir()" />
      @if (v.vue(); as d) {
        @if (droits().contribuer && d.projets.length) { <ng-template familleColonne="principale"><button type="button" class="btn btn-primary" (click)="decisions.ouvrirVote()">{{ 'libelle.famille.geste.ouvrir-un-vote' | texte }}</button></ng-template> }
        <ng-template familleColonne="affiner"><label>{{ 'libelle.commun.projet' | texte }}<select name="projet" (change)="choisir($any($event.target).value)"><option value="">{{ 'libelle.famille.filtre.tous' | texte }}</option>@for (p of d.projets; track p.id) { <option [value]="p.id" [selected]="p.id === v.projet()">{{ p.titre }}</option> }</select></label></ng-template>
        <p class="fam-message" [attr.data-ton]="d.attendus.length ? 'attente' : 'info'">{{ (d.attendus.length ? 'libelle.famille.votes.attendus' : 'libelle.famille.votes.a-jour') | texte: { nombre: d.attendus.length } }}</p>
        @for (x of d.ouverts; track x.sujet.id) {
          <famille-sujet [sujet]="x.sujet" [lots]="x.lots" [participe]="x.participe"><a class="fam-tache-projet" [routerLink]="lien(x.sujet.projetId)" [queryParams]="{ onglet: 'votes' }"><span data-astra-icon="projets" aria-hidden="true"></span>{{ x.sujet.projet }}</a></famille-sujet>
        } @empty { <p class="fam-vide astra-card">{{ 'libelle.famille.vide.aucun-vote-ouvert' | texte }}</p> }
        @if (d.clos.length) {
          <details class="fam-repli astra-card"><summary>{{ 'libelle.famille.vote.decisions-prises' | texte }} ({{ d.clos.length }})</summary>
            <div class="fam-page">@for (x of d.clos; track x.sujet.id) { <famille-sujet [sujet]="x.sujet" [lots]="x.lots" [participe]="x.participe"><a class="fam-tache-projet" [routerLink]="lien(x.sujet.projetId)" [queryParams]="{ onglet: 'votes' }"><span data-astra-icon="projets" aria-hidden="true"></span>{{ x.sujet.projet }}</a></famille-sujet> }</div></details>
        }
      }
    </div>
  `,
})
export class FamilleVotesPage {
  protected readonly v = relaisVotes();
  protected readonly decisions = inject(GestesDecisions);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly lien = familleProjetUrl;
  private readonly ctx = inject(BpmPageContext);
  protected choisir(projet: string): void { void this.ctx.setQuery({ projet: projet || null }); }
}
