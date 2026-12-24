import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleGestes } from '../tampon';

const DUREE_MS = 7000;
/** Le temps de se rendre compte qu'on s'est trompé. */
const DUREE_ANNULABLE_MS = 12000;

/** Le résultat d'un geste, en bas de l'écran ; un refus reste affiché jusqu'à ce qu'on le ferme. */
@Component({
  selector: 'famille-annonce',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    @if (gestes.annonce(); as a) {
      <div class="astra-toast" [attr.role]="a.erreur ? 'alert' : 'status'">
        <span data-astra-icon="continuer" aria-hidden="true"></span><span>{{ a.texte }}</span>
        @if (a.annuler) { <button type="button" class="fam-annuler" (click)="revenir(a.annuler)">{{ 'libelle.commun.annuler' | texte }}</button> }
        <button type="button" [attr.aria-label]="'libelle.navigation.cadre.fermer-le-message' | texte" (click)="gestes.annonce.set(null)">{{ 'libelle.commun.x' | texte }}</button>
      </div>
    }
  `,
})
export class FamilleAnnonce {
  protected readonly gestes = inject(FamilleGestes);
  constructor() {
    effect((nettoyer) => {
      const a = this.gestes.annonce();
      if (!a || a.erreur) return;
      const minuterie = setTimeout(() => this.gestes.annonce.set(null), a.annuler ? DUREE_ANNULABLE_MS : DUREE_MS);
      nettoyer(() => clearTimeout(minuterie));
    });
  }
  protected revenir(annuler: () => void): void {
    this.gestes.annonce.set(null);
    annuler();
  }
}
