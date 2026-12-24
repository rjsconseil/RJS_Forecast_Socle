import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TextePipe } from '../../core/textes';
import type { Mouvement, Reglements } from '../tampon';
import { FamilleMouvements } from './famille-mouvements';

type Filtre = 'tout' | 'retard' | 'recevoir';
const GARDER: Record<Filtre, (m: Mouvement) => boolean> = { tout: () => true, retard: (m) => m.retard, recevoir: (m) => m.nature === 'recette' };
const VISIBLES = 6;

/** Ce qui reste à régler ou à recevoir ce mois-ci : les retards d'abord, et le règlement en un geste. */
@Component({
  selector: 'famille-reglements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleMouvements],
  template: `
    @let r = reglements();
    <div class="astra-due-filters" role="group" [attr.aria-label]="'libelle.famille.reglements.filtrer' | texte">
      <button type="button" [attr.aria-pressed]="filtre() === 'tout'" (click)="filtre.set('tout')">{{ 'libelle.famille.reglements.tout' | texte: { nombre: r.nombre } }}</button>
      <button type="button" [attr.aria-pressed]="filtre() === 'retard'" (click)="filtre.set('retard')">{{ 'libelle.quotidien.apercu.en-retard' | texte: { nombre: r.enRetard } }}</button>
      @if (r.aRecevoir) { <button type="button" [attr.aria-pressed]="filtre() === 'recevoir'" (click)="filtre.set('recevoir')">{{ 'libelle.famille.reglements.a-recevoir' | texte: { nombre: r.aRecevoir } }}</button> }
    </div>
    <famille-mouvements [mouvements]="visibles()" [gestes]="true" [vide]="filtre() === 'retard' ? 'libelle.famille.reglements.aucun-retard' : 'libelle.famille.reglements.rien'" />
  `,
})
export class FamilleReglements {
  readonly reglements = input.required<Reglements>();
  protected readonly filtre = signal<Filtre>('tout');
  protected readonly visibles = computed(() => this.reglements().lignes.filter(GARDER[this.filtre()]).slice(0, VISIBLES));
}
