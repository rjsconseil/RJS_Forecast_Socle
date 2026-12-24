import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CentsPipe, dateEnClair } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleTextePipe, type BilanCycle, type LectureBilans } from '../tampon';

/** Tous les cycles, année par année : ce qu'il en est resté, et s'il porte un mot de la famille. */
@Component({
  selector: 'famille-bilan-liste',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CentsPipe, TextePipe, FamilleTextePipe],
  template: `
    <nav class="astra-card fam-bilan-liste" [attr.aria-label]="'libelle.famille.bilan.liste' | texte">
      @for (a of annees(); track a.id) {
        <h2>{{ a.id }}</h2>
        <ul>
          @for (c of a.cycles; track c.cle) {
            <li><button type="button" [attr.aria-current]="c.cle === choisi() ? 'true' : null" (click)="choisir.emit(c.cle)">
              <b>{{ mois(c) }}</b><strong [attr.data-ton]="c.soldeCents < 0 ? 'danger' : null">{{ c.soldeCents | cents: 'carte' }}</strong>
              <small>{{ (c.clos ? 'clos' : c.phase) | familleTexte: 'phase' }}@if (c.suivi?.meilleur) { · {{ 'libelle.famille.bilan.meilleur' | texte }} }</small>
              @if (c.note) { <small class="fam-bilan-mot"><span data-astra-icon="bilans" aria-hidden="true"></span>{{ 'libelle.famille.bilan.a-un-mot' | texte }}</small> }
            </button></li>
          }
        </ul>
      }
    </nav>
  `,
})
export class FamilleBilanListe {
  readonly lecture = input.required<LectureBilans>();
  readonly choisi = input.required<string>();
  readonly choisir = output<string>();
  protected readonly annees = computed(() => this.lecture().annees.map((a) => ({ id: a.id, cycles: this.lecture().cycles.filter((c) => c.annee === a.id) })));
  protected readonly mois = (c: BilanCycle) => dateEnClair(c.debut, 'mois', { majuscule: true });
}
