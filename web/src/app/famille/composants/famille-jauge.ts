import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import type { Cycle, TotalPlafonds } from '../tampon';

/**
 * Où en est un poste par rapport à son plafond : la barre, le repère d'aujourd'hui dans le cycle, et ce qu'il reste en mots.
 * Pour plusieurs plafonds réunis, on lit le reste de l'ensemble : le dépassement d'un seul poste n'est pas celui du total.
 */
@Component({
  selector: 'famille-jauge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  host: { class: 'fam-suivi', '[attr.data-niveau]': 'suivi().niveau' },
  template: `
    @let s = suivi();
    <span class="fam-suivi-barre">
      <progress class="fam-jauge" max="100" [value]="s.partConsommee" [attr.aria-label]="(nom() ? 'libelle.famille.budget.jauge' : 'libelle.famille.champ.plafond') | texte: { poste: nom() }"></progress>
      @if (cycle(); as c) {
        @if (c.phase === 'courant') { <span class="fam-suivi-jour" [attr.title]="'libelle.famille.plafonds.repere-du-jour' | texte" aria-hidden="true"><i [style.flex-grow]="c.joursEcoules"></i><b></b><i [style.flex-grow]="c.joursRestants"></i></span> }
      }
    </span>
    <span class="fam-suivi-texte"><small>{{ (s.depassementCents > 0 && s.plafonnes === 1 ? 'libelle.famille.plafonds.de-trop-sur' : 'libelle.famille.plafonds.reste-sur') | texte: { ecart: s.depassementCents, reste: s.resteCents, plafond: s.plafondCents } }}</small><ng-content /></span>
  `,
})
export class FamilleJauge {
  readonly suivi = input.required<TotalPlafonds>();
  /** Le nom du poste, pour un lecteur d'écran. */
  readonly nom = input('');
  /** Avec le cycle, un trait montre où on en est du mois : dépenser plus vite que les jours se voit tout de suite. */
  readonly cycle = input<Cycle | null>(null);
}
