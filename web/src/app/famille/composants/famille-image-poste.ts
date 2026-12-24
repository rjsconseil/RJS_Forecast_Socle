import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { imageDuPoste } from '../tampon';

/** L'image d'un poste : on le reconnaît avant de l'avoir lu. */
@Component({
  selector: 'famille-image-poste',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fam-embleme', 'aria-hidden': 'true', '[attr.data-taille]': 'taille()' },
  template: `{{ image() }}`,
})
export class FamilleImagePoste {
  readonly nom = input.required<string | null | undefined>();
  readonly groupe = input<string | null | undefined>(null);
  readonly taille = input<'petit' | 'moyen' | 'grand'>('moyen');
  protected readonly image = computed(() => imageDuPoste(this.nom(), this.groupe()));
}
