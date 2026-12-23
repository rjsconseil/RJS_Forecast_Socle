import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleGestes } from '../tampon';

const DUREE_MS = 7000;

/** Le résultat d'un geste, en bas de l'écran ; un refus reste affiché jusqu'à ce qu'on le ferme. */
@Component({
  selector: 'famille-annonce',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    @if (gestes.annonce(); as a) {
      <div class="astra-toast" [attr.role]="a.erreur ? 'alert' : 'status'">
        <span data-astra-icon="continuer" aria-hidden="true"></span><span>{{ a.texte }}</span>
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
      const minuterie = setTimeout(() => this.gestes.annonce.set(null), DUREE_MS);
      nettoyer(() => clearTimeout(minuterie));
    });
  }
}
