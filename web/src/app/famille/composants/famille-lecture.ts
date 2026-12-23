import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TextePipe } from '../../core/textes';

/** Une lecture en cours, réservée ou en échec. Les données déjà affichées restent en place pendant qu'elles se relisent. */
@Component({
  selector: 'famille-lecture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    @if (vue().reservee) {
      <p class="astra-card fam-note" role="status">{{ vue().messageErreur }}</p>
    } @else if (vue().messageErreur; as message) {
      <p class="fam-message" data-ton="danger" role="alert">{{ message }} <button type="button" class="fam-lien" (click)="reprendre.emit()">{{ 'libelle.commun.reessayer' | texte }}</button></p>
    } @else if (vue().chargement && !vue().donnees) {
      <p class="fam-note" role="status">{{ 'libelle.commun.chargement' | texte }}</p>
    }
  `,
})
export class FamilleLecture {
  readonly vue = input.required<{ donnees: unknown; chargement: boolean; messageErreur: string | null; reservee?: boolean }>();
  readonly reprendre = output<void>();
}
