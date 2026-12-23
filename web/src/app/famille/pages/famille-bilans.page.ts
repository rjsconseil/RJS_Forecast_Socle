import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleComparaison } from '../composants/famille-comparaison';
import { FamilleLecture } from '../composants/famille-lecture';
import { familleUrl } from '../famille-parcours';
import { FamilleTextePipe, nomDuCycle, relaisBilans } from '../tampon';

/** Les bilans : chaque année et ses cycles ; un cycle clos garde les chiffres de sa clôture. */
@Component({
  selector: 'famille-bilans-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, FamilleTextePipe, FamilleComparaison, FamilleLecture],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="relais.vue()" (reprendre)="relais.rafraichir()" />
      @if (relais.vue().donnees; as d) {
        @for (a of d.annees; track a.id) {
          <section class="astra-card" [attr.aria-labelledby]="'fam-annee-' + a.id">
            <h2 [id]="'fam-annee-' + a.id">{{ a.id }}</h2>
            <p class="fam-note">{{ 'libelle.famille.bilan.cycles' | texte: { clos: a.cyclesClos, total: a.cycles } }}</p>
            <div class="fam-tableau"><table>
              <thead><tr><th scope="col">{{ 'libelle.bpm.posting-impact.axe-cycle' | texte }}</th><th scope="col">{{ 'libelle.budget.parametres.revenus' | texte }}</th><th scope="col">{{ 'libelle.famille.bilan.depenses' | texte }}</th><th scope="col">{{ 'libelle.quotidien.indicateurs.dont-projets' | texte }}</th><th scope="col">{{ 'libelle.astra.etat-du-site.resultat' | texte }}</th></tr></thead>
              <tbody>
                @for (c of a.detail; track c.cle) { <tr><th scope="row"><a [routerLink]="recap" [queryParams]="{ cycle: c.cle }">{{ nom(c) }}</a><small>{{ (c.clos ? 'clos' : c.phase) | familleTexte: 'phase' }}@if (c.note) { · {{ c.note }} }</small></th><td>{{ c.revenusCents | cents }}</td><td>{{ c.depensesCents | cents }}</td><td>{{ c.projetsCents | cents }}</td><td [attr.data-ton]="c.soldeCents < 0 ? 'danger' : 'succes'">{{ c.soldeCents | cents }}</td></tr> }
              </tbody>
              <tfoot><tr><th scope="row">{{ 'libelle.famille.bilan.total' | texte }}</th><td>{{ a.revenusCents | cents }}</td><td>{{ a.depensesCents | cents }}</td><td>{{ a.projetsCents | cents }}</td><td>{{ a.soldeCents | cents }}</td></tr></tfoot>
            </table></div>
          </section>
        } @empty { <p class="fam-vide astra-card">{{ 'libelle.famille.vide.aucun-bilan' | texte }}</p> }
        <famille-comparaison />
      }
    </div>
  `,
})
export class FamilleBilansPage { protected readonly relais = relaisBilans(); protected readonly nom = nomDuCycle; protected readonly recap = familleUrl('recapitulatif'); }
