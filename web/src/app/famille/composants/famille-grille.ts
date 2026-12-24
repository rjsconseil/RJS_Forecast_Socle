import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { dateEnClair, signedCents } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import type { JourDuCalendrier, VueDuCalendrier } from '../tampon';

const SEMAINE = [
  'libelle.famille.jour.lundi', 'libelle.famille.jour.mardi', 'libelle.famille.jour.mercredi', 'libelle.famille.jour.jeudi', 'libelle.famille.jour.vendredi', 'libelle.famille.jour.samedi', 'libelle.famille.jour.dimanche',
];

/** La grille d'une semaine ou d'un mois : un bouton par jour, ce qu'il contient et ce que l'argent du foyer y gagne ou y perd. */
@Component({
  selector: 'famille-grille',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    <ol class="fam-semaine" aria-hidden="true">@for (jour of semaine; track jour) { <li>{{ jour | texte }}</li> }</ol>
    <ol class="fam-calendrier" [attr.data-vue]="vue()">
      @for (j of jours(); track j.jour) {
        <li>
          <button type="button" class="fam-jour" [class.is-hors]="j.horsMois" [class.is-aujourdhui]="j.aujourdhui" [class.is-vide]="!j.evenements.length" [class.is-aere]="j.evenements.length < 3" [attr.aria-pressed]="j.choisi" [attr.aria-label]="nomDe(j)" (click)="choisir.emit(j.jour)">
            <span class="fam-jour-tete"><b>{{ j.numero }}</b>@if (j.total; as t) { <small [attr.data-ton]="t.soldeCents < 0 ? 'danger' : 'succes'">{{ solde(t.soldeCents) }}</small> }</span>
            @for (e of j.evenements.slice(0, visibles()); track e.id) { <span class="fam-jalon" [attr.data-genre]="e.genre" [class.is-fait]="e.fait" [class.is-retard]="e.etat === 'retard'">{{ e.nom }}</span> }
            @let autres = j.evenements.slice(visibles());
            @if (autres.length) { <small class="fam-jour-plus">{{ 'libelle.famille.calendrier.et-autres' | texte: { nombre: autres.length } }}</small> }
          </button>
        </li>
      }
    </ol>
  `,
})
export class FamilleGrille {
  readonly jours = input.required<readonly JourDuCalendrier[]>();
  readonly vue = input.required<VueDuCalendrier>();
  readonly choisir = output<string>();
  protected readonly semaine = SEMAINE;
  /** Un mois montre l'essentiel de chaque jour ; une semaine a la place de tout montrer. */
  protected readonly visibles = computed(() => (this.vue() === 'semaine' ? 12 : 3));
  protected readonly solde = (montant: number): string => signedCents(montant, 'carte');
  protected nomDe(j: JourDuCalendrier): string {
    const jour = dateEnClair(j.jour, 'complete', { majuscule: true });
    return j.evenements.length ? texteDuSite('libelle.famille.calendrier.jour-et-nombre', { jour, nombre: j.evenements.length }) : jour;
  }
}
