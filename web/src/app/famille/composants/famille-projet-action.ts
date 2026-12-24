import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GestesProjets, type ActionVue, type Projet } from '../tampon';

/**
 * Le bouton de la prochaine chose à faire dans un projet. Il mène là où elle se fait ; ajouter la première tâche, fixer
 * l'enveloppe et terminer le projet ouvrent leur fenêtre tout de suite.
 */
@Component({
  selector: 'famille-projet-action',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    @let a = action();
    @if (geste(); as faire) { <button type="button" class="btn fam-suite" [class]="aspect()" [attr.title]="a.detail" (click)="faire()"><span>{{ a.titre }}</span><i data-astra-icon="continuer" aria-hidden="true"></i></button> }
    @else { <a class="btn fam-suite" [class]="aspect()" [routerLink]="a.lien" [queryParams]="a.requete" [attr.title]="a.detail"><span>{{ a.titre }}</span><i data-astra-icon="continuer" aria-hidden="true"></i></a> }
  `,
})
export class FamilleProjetAction {
  readonly projet = input.required<Projet>();
  readonly action = input.required<ActionVue>();
  private readonly gestes = inject(GestesProjets);
  /** Une tâche simplement à venir n'est pas une urgence : son bouton reste discret. */
  protected readonly aspect = computed(() => (this.action().cle === 'tache' ? 'btn-secondary' : 'btn-primary'));
  protected readonly geste = computed(() => {
    const p = this.projet();
    switch (this.action().cle) {
      case 'premiere_tache': return () => void this.gestes.ajouterTache(p.id);
      case 'enveloppe': return () => this.gestes.fixerEnveloppe(p);
      case 'terminer': return () => this.gestes.deplacer(p, 'termine');
      default: return null;
    }
  });
}
