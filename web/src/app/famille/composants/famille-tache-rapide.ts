import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, signal } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleGestes, GestesProjets } from '../tampon';

/** Ajouter une tâche d'une ligne : un titre, le projet s'il y en a plusieurs, et c'est noté dans « À faire ». */
@Component({
  selector: 'famille-tache-rapide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    <form class="fam-rapide" novalidate (submit)="$event.preventDefault(); ajouter()">
      <input name="tache" autocomplete="off" [value]="titre()" (input)="titre.set($any($event.target).value)" [placeholder]="'libelle.famille.tache.rapide' | texte" [attr.aria-label]="'libelle.famille.tache.rapide-titre' | texte" />
      @if (projets().length > 1) {
        <select name="projet" (change)="projetId.set($any($event.target).value)" [attr.aria-label]="'libelle.commun.projet' | texte">@for (p of projets(); track p.id) { <option [value]="p.id" [selected]="p.id === projetId()">{{ p.titre }}</option> }</select>
      }
      <button type="submit" class="btn btn-primary" [disabled]="enCours() || !titre().trim()"><span data-astra-icon="plus" aria-hidden="true"></span>{{ 'libelle.astra.listes-standard.ajouter' | texte }}</button>
    </form>
  `,
})
export class FamilleTacheRapide {
  readonly projets = input.required<readonly { id: string; titre: string }[]>();
  /** Projet choisi d'avance : celui du filtre de la page. */
  readonly choisi = input('');
  protected readonly titre = signal('');
  protected readonly projetId = linkedSignal(() => this.projets().find((p) => p.id === this.choisi())?.id ?? this.projets()[0]?.id ?? '');
  protected readonly enCours = inject(FamilleGestes).enCours;
  private readonly gestes = inject(GestesProjets);
  protected async ajouter(): Promise<void> {
    const titre = this.titre().trim();
    if (titre && (await this.gestes.noterTache(this.projetId(), titre))) this.titre.set('');
  }
}
