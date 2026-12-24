import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamillePortraits, teinteDe, type CompteMembre } from '../tampon';
import { FamilleRepartition, type PartDeRepartition } from './famille-repartition';

/** Ce que chacun devait apporter au pot commun, et ce qu'il a apporté : deux barres aux couleurs de la famille. */
@Component({
  selector: 'famille-apports',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleRepartition],
  host: { class: 'fam-apports' },
  template: `
    <div><h3>{{ 'libelle.famille.apports.attendu' | texte }}</h3><famille-repartition [parts]="attendus()" [label]="'libelle.famille.apports.attendu' | texte" /></div>
    <div><h3>{{ 'libelle.famille.apports.apporte' | texte }}</h3><famille-repartition [parts]="apportes()" [label]="'libelle.famille.apports.apporte' | texte" /></div>
  `,
})
export class FamilleApports {
  private readonly portraits = inject(FamillePortraits);
  readonly comptes = input.required<readonly CompteMembre[]>();
  private readonly parts = (montant: (c: CompteMembre) => number): PartDeRepartition[] =>
    this.comptes().filter((c) => c.attenduCents || c.apporteCents).map((c) => ({ cle: c.membreId, libelle: c.nom, montantCents: montant(c), ton: teinteDe(this.portraits.de(c.membreId).couleur) }));
  protected readonly attendus = computed(() => this.parts((c) => c.attenduCents));
  protected readonly apportes = computed(() => this.parts((c) => c.apporteCents));
}
