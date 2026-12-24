import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { partsDeLEnveloppe, type ChiffresProjet } from '../tampon';
import { FamilleRepartition } from './famille-repartition';

/** L'enveloppe d'un projet en une barre : ce qui est réglé, engagé, réservé par un lot, et ce qui reste libre. */
@Component({
  selector: 'famille-projet-enveloppe',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, FamilleRepartition],
  host: { class: 'fam-budget' },
  template: `
    @let c = chiffres();
    @let depasse = (c.depassementCents ?? 0) > 0;
    <p><span>{{ 'libelle.famille.projet.enveloppe' | texte }}</span><b>{{ c.enveloppeCents | cents }}</b><span class="fam-etat" [attr.data-ton]="depasse ? 'danger' : 'succes'">{{ (depasse ? 'libelle.famille.projet.en-depassement' : 'libelle.famille.projet.dans-budget') | texte }}</span></p>
    <famille-repartition [parts]="parts()" [label]="'libelle.famille.projet.barre' | texte" />
    @if (depasse) { <p class="fam-depasse"><span>{{ 'libelle.famille.projet.depasse' | texte }}</span><b>{{ c.depassementCents | cents }}</b></p> }
  `,
})
export class FamilleProjetEnveloppe {
  readonly chiffres = input.required<ChiffresProjet>();
  protected readonly parts = computed(() => partsDeLEnveloppe(this.chiffres()).filter((p) => p.montantCents || p.cle === 'libre'));
}
