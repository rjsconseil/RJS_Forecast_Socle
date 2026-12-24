import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { plageDeDates, shortDate } from '../../core/format';
import { FamilleDelai } from './famille-delai';
import type { Projet } from '../tampon';

/** Quand a lieu un projet : ses dates, le compte à rebours avant le départ, puis le jour où on en est pendant. */
@Component({
  selector: 'famille-projet-moment',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleDelai],
  host: { class: 'fam-moment' },
  template: `
    @let c = projet().chiffres;
    @if (dates()) { <span>{{ dates() }}</span> } @else { <span class="fam-note">{{ 'libelle.famille.projet.sans-dates' | texte }}</span> }
    @if (actif()) {
      @if (avant()) { <famille-delai [jour]="projet().debut" [jours]="c.joursAvantDepart" [informatif]="true" [court]="court()" /> }
      @else if (c.joursTotal !== null && c.joursEcoules !== null) { <span class="fam-delai">{{ 'libelle.famille.projet.jour-sur' | texte: { jour: c.joursEcoules, total: c.joursTotal } }}</span> }
    }
  `,
})
export class FamilleProjetMoment {
  readonly projet = input.required<Projet>();
  readonly court = input(true);
  protected readonly actif = computed(() => !['termine', 'abandonne'].includes(this.projet().statut));
  protected readonly avant = computed(() => (this.projet().chiffres.joursAvantDepart ?? -1) >= 0);
  protected readonly dates = computed(() => {
    const { debut, fin } = this.projet();
    if (debut && fin) return plageDeDates(debut, fin, 'jourMoisAnnee');
    return debut || fin ? shortDate(debut ?? fin) : '';
  });
}
