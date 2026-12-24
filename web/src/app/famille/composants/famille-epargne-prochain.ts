import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PercentPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { effetDeLEssai, essaisUtiles, imageDeLObjectif, objectifQuiPresse, prochainObjectif, raisonDeLObjectif, tonDeLObjectif, type LecturePatrimoine } from '../tampon';
import { FamilleDelai } from './famille-delai';
import { FamilleSection } from './famille-section';

/** L'objectif que la famille atteindra d'abord : son dessin, le chemin fait et les jours qui restent. Il mène à sa carte. */
@Component({
  selector: 'famille-epargne-prochain',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PercentPipe, TextePipe, FamilleDelai, FamilleSection],
  template: `
    @if (objectif(); as o) {
      <famille-section [titre]="'libelle.famille.patrimoine.prochain.titre'" icone="objectifs">
        <a class="fam-prochain" [routerLink]="objectifs" [queryParams]="{ objectif: o.id }">
          <span class="fam-embleme" data-taille="grand" aria-hidden="true">{{ image(o) }}</span>
          <span><b>{{ o.nom }}</b><small>{{ 'libelle.famille.patrimoine.prochain.montants' | texte: { place: o.chiffres.placeCents, vise: o.cibleCents } }}</small></span>
          <span class="fam-prochain-part"><strong>{{ o.chiffres.avancement | pct }}</strong>@if (o.suivi.atteintLe) { <famille-delai [jour]="o.suivi.atteintLe" [informatif]="true" /> }</span>
          <progress class="fam-jauge" [value]="o.chiffres.placeCents" [max]="o.cibleCents" [attr.data-ton]="ton(o.suivi.etat)" [attr.aria-label]="'libelle.commun.avancement' | texte"></progress>
        </a>
        <p>{{ raison(o) }}</p>
        @if (essai(); as e) { <p class="fam-note">{{ effet(o, e) }}</p> }
      </famille-section>
    }
  `,
})
export class FamilleEpargneProchain {
  readonly lecture = input.required<LecturePatrimoine>();
  protected readonly objectif = computed(() => prochainObjectif(this.lecture()) ?? objectifQuiPresse(this.lecture().objectifs));
  /** Ce que quelques euros de plus changeraient ; la carte de l'objectif propose d'autres montants. */
  protected readonly essai = computed(() => { const o = this.objectif(); return o ? essaisUtiles(o).find((e) => e.plusCents >= 5000 && !e.juste) ?? null : null; });
  protected readonly effet = effetDeLEssai;
  protected readonly objectifs = familleUrl('objectifs');
  protected readonly image = imageDeLObjectif;
  protected readonly raison = raisonDeLObjectif;
  protected readonly ton = tonDeLObjectif;
}
