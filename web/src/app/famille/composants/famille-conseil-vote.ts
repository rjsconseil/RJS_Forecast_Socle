import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleFoyer, FamilleGestes, GestesDecisions, type Option, type SujetDeProjet } from '../tampon';
import { FamilleVisages } from './famille-visage';

/** Une question posée au conseil : les propositions côte à côte, qui a choisi quoi, et un seul bouton par proposition. */
@Component({
  selector: 'famille-conseil-vote',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CentsPipe, ShortDatePipe, TextePipe, FamilleVisages],
  template: `
    @let s = sujet();
    <header class="fam-urne-tete"><h3>{{ s.titre }}</h3><a class="astra-text-link" [routerLink]="lien(s.projetId)">{{ s.projet }} <span data-astra-icon="ouvrir" aria-hidden="true"></span></a>@if (s.description) { <p>{{ s.description }}</p> }</header>
    <ul class="fam-urne">
      @for (o of propositions(); track o.id) {
        <li [class.is-choisie]="estAMoi(o)" [class.is-gagnant]="!s.cache && !s.exAequo && o.id === s.gagnantId">
          <b>{{ o.titre }}</b>
          @if (o.coutCents !== null) { <p class="fam-urne-prix"><strong>{{ o.coutCents | cents: 'carte' }}</strong><small>{{ 'libelle.famille.vote.soit-par-personne' | texte: { montant: o.parPersonneCents ?? 0 } }}</small></p> }
          @if (o.jour) { <small>{{ o.jour | shortDate }}@if (o.heure) { · {{ o.heure }} }</small> }
          @if (o.avantages) { <p class="fam-plus">{{ o.avantages }}</p> }
          @if (o.inconvenients) { <p class="fam-moins">{{ o.inconvenients }}</p> }
          @if (o.depassementLotCents) { <p class="fam-urne-alerte">{{ 'libelle.famille.conseil.vote.trop-cher' | texte: { montant: o.depassementLotCents } }}</p> }
          <div class="fam-urne-voix">
            @if (o.votes.length) { <famille-visages [membres]="votants(o)" [max]="8" taille="moyen" /> }
            @else if (o.voix !== null) { <small>{{ 'libelle.famille.conseil.vote.personne' | texte }}</small> }
          </div>
          @if (participe()) {
            <button type="button" class="btn" [class.btn-primary]="!estAMoi(o)" [class.btn-secondary]="estAMoi(o)" [attr.aria-pressed]="estAMoi(o)" [disabled]="enCours() || seulChoix(o)" (click)="choisir(o)">{{ (estAMoi(o) ? 'libelle.famille.conseil.vote.ton-choix' : 'libelle.famille.vote.je-choisis') | texte }}</button>
          }
        </li>
      } @empty { <li class="fam-vide">{{ 'libelle.famille.vide.aucune-option' | texte }}</li> }
    </ul>
    <footer class="fam-urne-pied">
      @if (s.sansVote.length) { <p class="fam-autour"><span>{{ 'libelle.famille.conseil.vote.on-attend' | texte }}</span><famille-visages [membres]="attendus()" [max]="8" /></p> }
      @else if (s.votants) { <p class="fam-autour"><span aria-hidden="true">✅</span>{{ 'libelle.famille.conseil.vote.tout-le-monde' | texte }}@if (s.exAequo) { <b>{{ 'libelle.famille.conseil.vote.egalite' | texte }}</b> }</p> }
      <div class="fam-geste-actions">
        @if (participe() || foyer.droits().gerer) { <button type="button" class="btn btn-secondary" (click)="gestes.proposer(s)">{{ 'libelle.famille.geste.proposer-une-option' | texte }}</button> }
        @if (foyer.droits().gerer && propositions().length) { <button type="button" class="btn btn-secondary" (click)="gestes.clore(s)">{{ 'libelle.famille.geste.prendre-la-decision' | texte }}</button> }
      </div>
    </footer>
  `,
})
export class FamilleConseilVote {
  protected readonly foyer = inject(FamilleFoyer);
  protected readonly gestes = inject(GestesDecisions);
  protected readonly enCours = inject(FamilleGestes).enCours;
  readonly sujet = input.required<SujetDeProjet>();
  readonly participe = input.required<boolean>();
  protected readonly lien = familleProjetUrl;
  protected readonly propositions = computed(() => this.sujet().options.filter((o) => o.statut !== 'ecartee'));
  protected readonly attendus = computed(() => this.sujet().sansVote.map((m) => m.id));
  private readonly miens = computed(() => this.sujet().monBulletin.map((c) => c.optionId));

  protected votants(o: Option): string[] { return o.votes.map((v) => v.membreId); }
  protected estAMoi(o: Option): boolean { return this.miens().includes(o.id); }
  /** Un vote exprimé garde au moins un choix : le dernier ne se retire pas, il se remplace. */
  protected seulChoix(o: Option): boolean { return this.miens().length === 1 && this.estAMoi(o); }
  /** Un seul choix remplace le précédent ; quand on peut en approuver plusieurs, chaque bouton ajoute ou retire le sien. */
  protected choisir(o: Option): void {
    const autres = this.sujet().mode === 'approbation' ? this.miens().filter((id) => id !== o.id) : [];
    void this.gestes.voter(this.sujet(), [...autres, ...(this.estAMoi(o) ? [] : [o.id])].map((optionId) => ({ optionId, valeur: 1 })));
  }
}
