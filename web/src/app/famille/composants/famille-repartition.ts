import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink, type Params } from '@angular/router';
import { CentsPipe, PercentPipe } from '../../core/format';

/** Une part d'un tout : son nom, son montant venu de la base et sa teinte. `part` (en %) ne s'affiche que si la base la donne. */
export interface PartDeRepartition {
  cle: string; libelle: string; montantCents: number | null; ton: TonDeRepartition; part?: number | null; lien?: string; requete?: Params;
}
export type TonDeRepartition = 'regle' | 'engage' | 'reserve' | 'libre' | 'depasse' | 't1' | 't2' | 't3' | 't4' | 't5' | 't6' | 't7' | 't8';
/** Les teintes d'une liste dont les parts n'ont pas de sens propre (postes, personnes, projets), dans l'ordre. */
export const TEINTES: readonly TonDeRepartition[] = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'];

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
