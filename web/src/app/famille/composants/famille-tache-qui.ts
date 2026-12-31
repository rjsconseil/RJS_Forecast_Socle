import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleFoyer, GestesProjets, type ProjetDeLaTache, type TacheVue } from '../tampon';
import { FamilleVisage } from './famille-visage';

/**
 * Qui s'occupe d'une tâche : son visage, ou, tant que personne ne la prend, le choix de quelqu'un dans l'équipe du projet.
 * Une étape ou une activité se fait souvent tous ensemble : sans personne, elle n'alerte pas.
 */
@Component({
  selector: 'famille-tache-qui',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleVisage],
  template: `
    @let t = tache();
    @let ton = t.type === 'tache' ? 'attente' : null;
    @if (t.responsableId) { <famille-visage [membre]="t.responsableId" [sinon]="t.responsable" [nom]="true" /> }
    @else if (t.modifiable && actif() && (ton || toujours())) {
      <select class="fam-deplacer" [attr.data-ton]="ton" [name]="'qui-' + t.id" [attr.aria-label]="'libelle.famille.tache.confier' | texte: { titre: t.titre }" (change)="gestes.confier(t, $any($event.target).value); $any($event.target).selectedIndex = 0">
        <option value="" selected>{{ 'libelle.famille.tache.qui' | texte }}</option>
        @for (m of equipe(); track m.id) { <option [value]="m.id">{{ m.nom }}</option> }
      </select>
    } @else if (ton) { <span class="fam-note" [attr.data-ton]="ton">{{ 'libelle.famille.tache.sans-responsable' | texte }}</span> }
  `,
})
export class FamilleTacheQui {
  readonly tache = input.required<TacheVue>();
  readonly projet = input.required<ProjetDeLaTache>();
  readonly actif = input(true);
  /** Proposer quelqu'un même pour une étape ou une activité : quand la liste est rangée par personne. */
  readonly toujours = input(false);
  protected readonly gestes = inject(GestesProjets);
  private readonly foyer = inject(FamilleFoyer);
  protected readonly equipe = computed(() => this.foyer.membres().filter((m) => this.projet().participantIds.includes(m.id)));
}
