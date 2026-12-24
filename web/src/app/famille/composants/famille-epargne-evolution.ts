import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CentsPipe, SignedCentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { moisDuCycle, moisSeul, type EtapePatrimoine } from '../tampon';
import { FamilleSection } from './famille-section';

const CYCLES_MONTRES = 12;

/**
 * L'épargne à la fin de chaque cycle : une barre par cycle, son montant écrit dessus, et ce que le cycle a changé. Sur un
 * téléphone, les barres se couchent. Un lecteur d'écran lit le même contenu dans un tableau. La hauteur vient de la base.
 */
@Component({
  selector: 'famille-epargne-evolution',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CentsPipe, SignedCentsPipe, TextePipe, FamilleSection],
  template: `
    <famille-section [titre]="'libelle.famille.patrimoine.evolution.titre'" icone="bilans" [note]="'libelle.famille.patrimoine.evolution.aide' | texte">
      <ol class="fam-barres" aria-hidden="true">
        @for (h of montres(); track h.id) {
          <li [class.is-ouvert]="!h.clos" [class.is-courant]="h.courant" [style.--barre]="h.hauteur">
            <span class="fam-barres-fut"><strong>{{ h.stockCents | cents: 'carte' }}</strong><i></i></span>
            <b>{{ mois(h.id) }}</b>
            <span [attr.data-ton]="h.variationCents < 0 ? 'danger' : h.variationCents > 0 ? 'succes' : null">{{ h.variationCents | signedCents: 'carte' }}</span>
            @if (h.courant) { <small>{{ 'libelle.projets.reglements.etat-en-cours' | texte }}</small> } @else if (h.meilleur) { <small data-ton="succes">{{ 'libelle.famille.patrimoine.evolution.meilleur' | texte }}</small> }
          </li>
        }
      </ol>
      <div class="visually-hidden"><table>
        <caption>{{ 'libelle.famille.patrimoine.evolution.titre' | texte }}</caption>
        <thead><tr><th scope="col">{{ 'libelle.bpm.posting-impact.axe-cycle' | texte }}</th><th scope="col">{{ 'libelle.famille.patrimoine.stock' | texte }}</th><th scope="col">{{ 'libelle.famille.patrimoine.variation' | texte }}</th></tr></thead>
        <tbody>@for (h of montres(); track h.id) { <tr><th scope="row">{{ nom(h.id) }}</th><td>{{ h.stockCents | cents }}</td><td>{{ h.variationCents | signedCents }}</td></tr> }</tbody>
      </table></div>
    </famille-section>
  `,
})
export class FamilleEpargneEvolution {
  readonly etapes = input.required<readonly EtapePatrimoine[]>();
  protected readonly montres = computed(() => this.etapes().slice(-CYCLES_MONTRES));
  protected readonly mois = moisSeul;
  protected readonly nom = moisDuCycle;
}
