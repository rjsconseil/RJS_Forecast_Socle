import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { signedCents } from '../../core/format';
import { TextePipe } from '../../core/textes';

/** Une dépense à côté de celle du cycle d'avant : combien de plus ou de moins. Rien à dire pour le premier cycle. */
@Component({
  selector: 'famille-ecart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  host: { class: 'fam-delai', '[attr.data-ton]': 'ton()', '[hidden]': 'cents() === null' },
  template: `{{ cents() ? montant() : ('libelle.famille.ecart.pareil' | texte) }}<span class="visually-hidden"> {{ 'libelle.famille.ecart.explique' | texte }}</span>`,
})
export class FamilleEcart {
  readonly cents = input.required<number | null>();
  protected readonly montant = computed(() => signedCents(this.cents(), 'carte'));
  protected readonly ton = computed(() => { const c = this.cents() ?? 0; return c > 0 ? 'attente' : c < 0 ? 'succes' : null; });
}
