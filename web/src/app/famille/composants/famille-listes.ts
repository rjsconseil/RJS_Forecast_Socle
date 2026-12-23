import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleTextePipe, moisDuCycle, type AlerteVue, type CompteMembre, type Equilibre } from '../tampon';

/** Ce qui demande l'attention du foyer ; chaque point mène à la page qui le règle. */
@Component({
  selector: 'famille-alertes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, ShortDatePipe, FamilleTextePipe],
  template: `
    @if (alertes().length) {
      <ul class="fam-alertes">
        @for (a of alertes(); track a.id) {
          <li [attr.data-niveau]="a.niveau">
            <a [routerLink]="a.lien" [queryParams]="a.requete"><b>{{ a.type === 'cloture' ? mois(a.libelle) : a.libelle }}</b><small>{{ a.type | familleTexte: 'alerte' }}@if (a.date) { · {{ a.date | shortDate }} }</small></a>
            @if (a.montantCents !== null) { <strong>{{ a.montantCents | cents }}</strong> }
          </li>
        }
      </ul>
    } @else { <p class="fam-vide">{{ 'libelle.famille.vide.aucune-alerte' | texte }}</p> }
  `,
})
export class FamilleAlertes {
  readonly alertes = input.required<readonly AlerteVue[]>();
  protected readonly mois = moisDuCycle;
}

/** Qui a apporté quoi : l'attendu, l'apporté et le solde de chaque membre avec le pot commun. */
@Component({
  selector: 'famille-comptes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe],
  template: `
    @if (comptes().length) {
      <div class="fam-tableau">
        <table>
          <thead><tr>
            <th scope="col">{{ 'libelle.famille.compte.membre' | texte }}</th><th scope="col">{{ 'libelle.famille.compte.attendu' | texte }}</th><th scope="col">{{ 'libelle.famille.compte.verse' | texte }}</th>
            <th scope="col">{{ 'libelle.famille.compte.paye' | texte }}</th><th scope="col">{{ 'libelle.famille.compte.ecart' | texte }}</th><th scope="col">{{ 'libelle.famille.compte.solde' | texte }}</th>
          </tr></thead>
          <tbody>
            @for (c of comptes(); track c.id) {
              <tr><th scope="row">{{ c.nom }}</th><td>{{ c.attenduCents | cents }}</td><td>{{ c.verseCents | cents }}</td><td>{{ c.payeCents | cents }}</td><td>{{ c.ecartCents | cents }}</td>
                <td [attr.data-ton]="c.cumulCents < 0 ? 'danger' : c.cumulCents > 0 ? 'succes' : null">{{ c.cumulCents | cents }}</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (poches().length) {
        <ul class="fam-poches">
          @for (c of poches(); track c.id) { <li><span>{{ 'libelle.famille.compte.poche' | texte: { nom: c.nom } }}</span><strong>{{ c.pocheResteCents | cents }}</strong><small>{{ 'libelle.famille.compte.poche-sur' | texte: { montant: c.pocheCents ?? 0 } }}</small></li> }
        </ul>
      }
    }
  `,
})
export class FamilleComptes {
  readonly comptes = input.required<readonly CompteMembre[]>();
  protected readonly poches = computed(() => this.comptes().filter((c) => !!c.pocheCents));
}

/** « Qui doit combien à qui » : les virements qui remettent les comptes d'équerre. */
@Component({
  selector: 'famille-equilibre',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe],
  template: `
    @if (equilibre().length) {
      <ul class="fam-equilibre">
        @for (e of equilibre(); track e.id) {
          <li><span>{{ e.de ?? ('libelle.famille.vide.pot-commun' | texte) }}</span><span data-astra-icon="suivant" aria-hidden="true"></span><span class="visually-hidden">{{ 'libelle.famille.compte.doit-a' | texte }}</span><span>{{ e.vers ?? ('libelle.famille.vide.pot-commun' | texte) }}</span><strong>{{ e.montantCents | cents }}</strong></li>
        }
      </ul>
    } @else { <p class="fam-vide">{{ 'libelle.famille.vide.comptes-equilibres' | texte }}</p> }
  `,
})
export class FamilleEquilibre { readonly equilibre = input.required<readonly Equilibre[]>(); }
