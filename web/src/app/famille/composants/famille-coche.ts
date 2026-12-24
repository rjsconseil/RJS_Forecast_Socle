import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { texteDuSite } from '../../core/textes';
import { FamilleGestes, GestesProjets, type TacheVue } from '../tampon';

/** La case d'une tâche : un geste dit « c'est fait », un autre la rouvre. L'annonce propose aussitôt d'annuler. */
@Component({
  selector: 'famille-coche',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" class="fam-coche" role="checkbox" [attr.aria-checked]="faite()" [disabled]="!possible() || enCours()" [attr.aria-label]="annonce()" (click)="gestes.avancerJalon(tache(), faite() ? 'a_faire' : 'fait')"></button>`,
})
export class FamilleCoche {
  readonly tache = input.required<TacheVue>();
  /** Le projet est ouvert : une tâche d'un projet fini se relit, elle ne bouge plus. */
  readonly actif = input(true);
  protected readonly gestes = inject(GestesProjets);
  protected readonly enCours = inject(FamilleGestes).enCours;
  protected readonly faite = computed(() => this.tache().statut === 'fait');
  protected readonly annonce = computed(() => texteDuSite(this.faite() ? 'libelle.famille.tache.rouvrir' : 'libelle.famille.tache.terminer', { titre: this.tache().titre }));
  protected readonly possible = computed(() => this.actif() && this.tache().modifiable);
}
