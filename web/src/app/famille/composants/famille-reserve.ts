import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer } from '../tampon';
import { FamilleLecture } from './famille-lecture';
import { FamilleVide } from './famille-vide';

/**
 * La lecture d'une page de comptes. Quand elle n'est pas ouverte à la personne, on le dit simplement et on lui montre ce qui
 * est à elle ; sinon, l'attente et les pannes s'affichent comme partout.
 */
@Component({
  selector: 'famille-reserve',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, FamilleLecture, FamilleVide],
  template: `
    @if (vue().reservee) {
      <famille-vide icone="epingle" [titre]="'libelle.famille.reserve.titre'" [texte]="'libelle.famille.reserve.aide'">
        <nav class="fam-portes" [attr.aria-label]="'libelle.famille.reserve.portes' | texte">
          @for (p of portes(); track p.slug) { <a [routerLink]="url(p.slug)"><span [attr.data-astra-icon]="p.icone" aria-hidden="true"></span>{{ p.label | texte }}</a> }
        </nav>
      </famille-vide>
    } @else { <famille-lecture [vue]="vue()" (reprendre)="reprendre.emit()" /> }
  `,
})
export class FamilleReserve {
  readonly vue = input.required<{ donnees: unknown; chargement: boolean; messageErreur: string | null; reservee?: boolean }>();
  readonly reprendre = output<void>();
  private readonly droits = inject(FamilleFoyer).droits;
  protected readonly url = familleUrl;
  protected readonly portes = computed(() => [
    { slug: 'projets', icone: 'projets', label: 'libelle.famille.reserve.projets' }, { slug: 'taches', icone: 'taches', label: 'libelle.famille.reserve.taches' },
    { slug: 'votes', icone: 'votes', label: 'libelle.famille.reserve.votes', membre: true }, { slug: 'calendrier', icone: 'calendrier', label: 'libelle.famille.reserve.calendrier' },
  ].filter((p) => !p.membre || this.droits().contribuer));
}
