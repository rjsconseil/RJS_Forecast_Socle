import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { argentDuProjet, partsDeLEnveloppe, type ChiffresProjet } from '../tampon';
import { FamilleRepartition } from './famille-repartition';

/** L'argent d'un projet en grand : l'enveloppe en une barre, puis chaque part avec son montant et ce qu'il veut dire. */
@Component({
  selector: 'famille-projet-argent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, FamilleRepartition],
  host: { class: 'fam-argent' },
  template: `
    <famille-repartition [parts]="barre()" [label]="'libelle.famille.projet.barre' | texte" [legende]="false" />
    <dl class="fam-chiffres">
      @for (x of lignes(); track x.cle) { <div [attr.data-part]="x.cle"><dt>@if (x.cle !== 'enveloppe') { <i aria-hidden="true"></i> }{{ x.libelle }}</dt><dd [attr.data-ton]="x.ton">{{ x.montantCents | cents }}</dd><small>{{ x.note }}</small></div> }
    </dl>
  `,
})
export class FamilleProjetArgent {
  readonly chiffres = input.required<ChiffresProjet>();
  protected readonly barre = computed(() => partsDeLEnveloppe(this.chiffres()));
  protected readonly lignes = computed(() => argentDuProjet(this.chiffres()));
}
