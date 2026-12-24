import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FamilleTextePipe, imageDeLObjectif, moisDuJour, tonDeLObjectif, type Objectif } from '../tampon';
import { FamilleDelai } from './famille-delai';
import { FamilleSection } from './famille-section';

const MONTRES = 7;

/** Ce que la famille prépare, dans l'ordre des dates : chaque objectif avec son dessin et les jours qui restent. On touche une étape pour voir sa carte. */
@Component({
  selector: 'famille-objectifs-frise',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FamilleTextePipe, FamilleDelai, FamilleSection],
  template: `
    <famille-section [titre]="'libelle.famille.objectifs.frise.titre'" icone="calendrier">
      <ol class="fam-frise">
        @for (o of etapes(); track o.id) {
          <li [attr.data-ton]="ton(o.suivi.etat)">
            <button type="button" (click)="choisir.emit(o.id)">
              <span class="fam-embleme" data-taille="moyen" aria-hidden="true">{{ image(o) }}</span>
              <small>{{ mois(o.echeance!) }}</small><b>{{ o.nom }}</b>
              <famille-delai [jours]="o.suivi.joursRestants" [proche]="31" /><span class="visually-hidden">{{ o.suivi.etat | familleTexte: 'etatObjectif' }}</span>
            </button>
          </li>
        }
      </ol>
    </famille-section>
  `,
})
export class FamilleObjectifsFrise {
  /** Les objectifs datés, du plus proche au plus lointain. */
  readonly objectifs = input.required<readonly Objectif[]>();
  readonly choisir = output<string>();
  protected readonly etapes = computed(() => this.objectifs().slice(0, MONTRES));
  protected readonly image = imageDeLObjectif;
  protected readonly mois = moisDuJour;
  protected readonly ton = tonDeLObjectif;
}
