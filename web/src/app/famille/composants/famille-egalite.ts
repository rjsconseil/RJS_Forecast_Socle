import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe, texteDuSite } from '../../core/textes';
import type { PartDeRepartition } from '../tampon';
import { FamilleRepartition } from './famille-repartition';

/**
 * « Reçu − Dépensé = Il reste » : le résultat d'un cycle ou d'une année, posé comme une addition d'école, puis la même chose
 * en une barre. Quand on a dépensé plus que reçu, la barre montre ce qu'il a fallu prendre sur l'épargne.
 */
@Component({
  selector: 'famille-egalite',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CentsPipe, TextePipe, FamilleRepartition],
  template: `
    <dl class="fam-egalite">
      <div><dt>{{ 'libelle.quotidien.indicateurs.recu' | texte }}</dt><dd>{{ recuCents() | cents }}</dd></div><span aria-hidden="true">−</span>
      <div><dt>{{ 'libelle.quotidien.indicateurs.depense' | texte }}</dt><dd>{{ depenseCents() | cents }}</dd></div><span aria-hidden="true">=</span>
      <div><dt>{{ (resteCents() < 0 ? 'libelle.famille.egalite.manque' : 'libelle.projets.suivi.il-reste') | texte }}</dt><dd [attr.data-ton]="resteCents() < 0 ? 'danger' : 'succes'">{{ resteCents() | cents }}</dd></div>
    </dl>
    @if (parts().length) { <famille-repartition [parts]="parts()" [label]="'libelle.famille.egalite.barre' | texte" /> }
  `,
})
export class FamilleEgalite {
  readonly recuCents = input.required<number>();
  readonly depenseCents = input.required<number>();
  readonly resteCents = input.required<number>();
  /** Dans les dépenses, ce que le cycle a payé pour les projets et pour la maison, quand on sait les séparer. */
  readonly projetsCents = input(0);
  readonly maisonCents = input<number | null>(null);
  protected readonly parts = computed<PartDeRepartition[]>(() => {
    if (!this.recuCents() && !this.depenseCents()) return [];
    const part = (cle: string, texte: string, montantCents: number, ton: PartDeRepartition['ton']): PartDeRepartition => ({ cle, libelle: texteDuSite(texte), montantCents, ton });
    if (this.resteCents() < 0) return [part('couvert', 'libelle.famille.egalite.couvert', this.recuCents(), 't1'), part('manque', 'libelle.famille.egalite.epargne', Math.abs(this.resteCents()), 'depasse')];
    return [
      part('maison', this.projetsCents() ? 'libelle.famille.egalite.maison' : 'libelle.quotidien.indicateurs.depense', this.maisonCents() ?? this.depenseCents(), 't1'),
      ...(this.projetsCents() ? [part('projets', 'libelle.famille.nature.projets', this.projetsCents(), 't5')] : []),
      part('reste', 'libelle.projets.suivi.il-reste', this.resteCents(), 'libre'),
    ];
  });
}
