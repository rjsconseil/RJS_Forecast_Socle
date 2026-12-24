import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleFoyer, rangerLesVotes, type GroupeDeVotes, type VoteVu } from '../tampon';
import { FamilleSujet } from './famille-sujet';

export const TITRES_DES_VOTES: Record<GroupeDeVotes, string> = {
  a_toi: 'libelle.famille.votes.a-toi', a_decider: 'libelle.famille.votes.a-decider', en_attente: 'libelle.famille.votes.en-attente', clos: 'libelle.famille.vote.decisions-prises',
};

/** Des votes rangés par ce qu'il reste à faire : ceux qui m'attendent d'abord, les décisions prises à la fin. La page Avis et votes et la fiche d'un projet montrent la même liste. */
@Component({
  selector: 'famille-sujets',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, FamilleSujet],
  template: `
    @for (g of groupes(); track g.cle) {
      <section class="fam-votes-groupe" [attr.data-groupe]="g.cle">
        <h2>{{ titres[g.cle] | texte }} <span class="fam-compteur">{{ g.votes.length }}</span></h2>
        <div>
          @for (v of g.votes; track v.sujet.id) {
            <famille-sujet [sujet]="v.sujet" [lots]="v.lots" [participe]="v.participe" [vise]="vise() === v.sujet.id">@if (v.sujet.projet) { <a class="fam-tache-projet" [routerLink]="lien(v.sujet.projetId)" [queryParams]="{ onglet: 'votes' }"><span data-astra-icon="projets" aria-hidden="true"></span>{{ v.sujet.projet }}</a> }</famille-sujet>
          }
        </div>
      </section>
    }
  `,
})
export class FamilleSujets {
  private readonly foyer = inject(FamilleFoyer);
  readonly votes = input.required<readonly VoteVu[]>();
  /** Ne garder qu'un groupe. */
  readonly groupe = input('');
  /** Le vote d'où l'on vient. */
  readonly vise = input('');
  protected readonly titres = TITRES_DES_VOTES;
  protected readonly lien = familleProjetUrl;
  protected readonly groupes = computed(() => rangerLesVotes(this.votes(), this.foyer.droits().gerer).filter((g) => g.votes.length && (!this.groupe() || g.cle === this.groupe())));
}
