import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { signedCents } from '../../core/format';
import { TextePipe } from '../../core/textes';
import type { EvenementVue, MoisDuCalendrier } from '../tampon';

/** Les temps forts d'un mois : tout sauf l'argent, dont le mois donne déjà le total. */
const fort = (e: EvenementVue): boolean => e.genre !== 'argent' && e.type !== 'fin_cycle';

/** L'année d'un coup d'œil : ce qui reste chaque mois et ses temps forts. Un mois s'ouvre d'un clic. */
@Component({
  selector: 'famille-annee',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    <ol class="fam-annee">
      @for (m of mois(); track m.mois) {
        <li><button type="button" class="fam-mois-carte" [class.is-courant]="m.courant" [class.is-avant]="m.avant" (click)="ouvrir.emit(m.mois + '-01')">
          <span class="fam-jour-tete"><b>{{ m.nom }}</b>@if (m.total; as t) { <small [attr.data-ton]="t.soldeCents < 0 ? 'danger' : 'succes'">{{ solde(t.soldeCents) }}</small> }</span>
          @let forts = tempsForts(m);
          @for (e of forts.slice(0, 3); track e.id) { <span class="fam-jalon" [attr.data-genre]="e.genre" [class.is-fait]="e.fait">{{ e.nom }}</span> }
          @let autres = forts.slice(3);
          @if (autres.length) { <small class="fam-jour-plus">{{ 'libelle.famille.calendrier.et-autres' | texte: { nombre: autres.length } }}</small> }
          @if (!forts.length) { <small class="fam-jour-plus">{{ (m.avant ? 'libelle.famille.calendrier.avant-le-suivi' : m.total ? 'libelle.famille.calendrier.pas-de-temps-fort' : 'libelle.famille.calendrier.rien-de-prevu') | texte }}</small> }
        </button></li>
      }
    </ol>
  `,
})
export class FamilleAnnee {
  readonly mois = input.required<readonly MoisDuCalendrier[]>();
  readonly ouvrir = output<string>();
  protected readonly solde = (montant: number): string => signedCents(montant, 'carte');
  protected tempsForts(m: MoisDuCalendrier): EvenementVue[] { return m.evenements.filter(fort); }
}
