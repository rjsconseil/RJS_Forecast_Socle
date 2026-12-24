import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleCodePipe, FamilleFoyer, type Option, type Sujet } from '../tampon';
import { FamilleVisages } from './famille-visage';

/** Une décision prise : ce qui a été retenu, par combien de voix, et ce que cela a créé dans le projet. */
@Component({
  selector: 'famille-decision',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CentsPipe, ShortDatePipe, TextePipe, FamilleCodePipe, FamilleVisages],
  template: `
    @let s = sujet();
    @for (o of retenues(); track o.id) {
      <div class="fam-retenue">
        <p><b>{{ o.titre }}</b>@if (o.coutCents !== null) { <strong>{{ o.coutCents | cents: 'carte' }}</strong> }</p>
        @if (o.votes.length) { <p class="fam-voix-prises"><famille-visages [membres]="votants(o)" [max]="8" />{{ 'libelle.famille.vote.voix-sur' | texte: { voix: o.votes.length, total: s.votants } }}</p> }
      </div>
    }
    @if (s.conclusion) { <blockquote class="fam-parole">{{ s.conclusion }}</blockquote> }
    @if (s.resultat; as r) {
      @if (r.taches.length || (s.lot && r.coutCents)) {
        <ul class="fam-cree">
          <li>{{ 'libelle.famille.vote.a-cree' | texte }}</li>
          @for (t of r.taches; track t.id) { <li><span data-astra-icon="taches" aria-hidden="true"></span><a class="fam-lien" [routerLink]="lien(s.projetId)" [queryParams]="{ tache: t.id }">{{ t.titre }}</a><small>{{ t.statut | familleCode: 'familleStatutJalon' }}@if (t.jour) { · {{ t.jour | shortDate }} }</small></li> }
          @if (s.lot && r.coutCents) { <li><span data-astra-icon="budget" aria-hidden="true"></span><a class="fam-lien" [routerLink]="lien(s.projetId)" [queryParams]="{ onglet: 'finances' }">{{ s.lot }}</a><small>{{ r.coutCents | cents: 'carte' }}</small></li> }
        </ul>
      }
    }
    @if (autres().length) {
      <details class="fam-repli"><summary>{{ 'libelle.famille.vote.autres-propositions' | texte: { nombre: autres().length } }}</summary>
        <ul class="fam-cree">@for (o of autres(); track o.id) { <li>{{ o.titre }}@if (o.votes.length) { <famille-visages [membres]="votants(o)" [max]="8" /> }@if (o.coutCents !== null) { <small>{{ o.coutCents | cents: 'carte' }}</small> }</li> }</ul></details>
    }
  `,
})
export class FamilleDecision {
  protected readonly foyer = inject(FamilleFoyer);
  protected readonly lien = familleProjetUrl;
  readonly sujet = input.required<Sujet>();
  protected readonly retenues = computed(() => this.sujet().options.filter((o) => o.statut === 'retenue'));
  protected readonly autres = computed(() => this.sujet().options.filter((o) => o.statut !== 'retenue'));
  protected votants(o: Option): string[] { return o.votes.map((v) => v.membreId); }
}
