import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { dateEnClair } from '../../core/format';
import type { TacheVue } from '../tampon';
import { FamilleDelai } from './famille-delai';

/** Au-delà, l'année ne va plus de soi : elle s'écrit. */
const JOURS_SANS_ANNEE = 300;

/** Pour quand est une tâche : sa date, puis le temps qui reste tant qu'elle n'est pas faite. */
@Component({
  selector: 'famille-tache-quand',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FamilleDelai],
  host: { class: 'fam-tache-quand' },
  template: `
    @let t = tache();
    @if (t.jour) { <time [attr.datetime]="t.jour">{{ date() }}</time> }
    @if (t.statut !== 'fait') { <famille-delai [jour]="t.jour" [jours]="t.joursRestants" /> }
  `,
})
export class FamilleTacheQuand {
  readonly tache = input.required<TacheVue>();
  protected readonly date = computed(() => {
    const { jour, joursRestants } = this.tache();
    return jour ? dateEnClair(jour, Math.abs(joursRestants ?? 0) < JOURS_SANS_ANNEE ? 'jourMois' : 'jourMoisAnnee') : '';
  });
}
