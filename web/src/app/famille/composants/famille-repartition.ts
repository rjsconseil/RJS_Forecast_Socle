import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe } from '../../core/format';
import type { PartDeRepartition } from '../tampon';

export { TEINTES, type PartDeRepartition, type TonDeRepartition } from '../tampon';

/** Une barre empilée et sa légende : la largeur de chaque part est son montant, sans calcul à l'écran. */
@Component({
  selector: 'famille-repartition',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CentsPipe, PercentPipe],
  host: { class: 'fam-repartition' },
  template: `
    <div class="fam-repartition-barre" role="img" [attr.aria-label]="label()">
      @for (p of visibles(); track p.cle) { <span [attr.data-ton]="p.ton" [style.flex-grow]="p.montantCents" [attr.title]="p.libelle"></span> }
    </div>
    @if (legende()) {
      <ul>
        @for (p of parts(); track p.cle) {
          <li [attr.data-ton]="p.ton"><i aria-hidden="true"></i>
            @if (p.lien) { <a [routerLink]="p.lien" [queryParams]="p.requete">{{ p.libelle }}</a> } @else { <span>{{ p.libelle }}</span> }
            <strong>{{ p.montantCents | cents }}</strong>@if (p.part !== undefined && p.part !== null) { <small>{{ p.part | pct }}</small> }</li>
        }
      </ul>
    }
  `,
})
export class FamilleRepartition {
  readonly parts = input.required<readonly PartDeRepartition[]>();
  /** Ce que la barre représente, pour un lecteur d'écran. */
  readonly label = input.required<string>();
  readonly legende = input(true);
  protected readonly visibles = computed(() => this.parts().filter((p) => (p.montantCents ?? 0) > 0));
}
