import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleGestes, GestesProjets, type Saisie } from '../tampon';

/** Noter une tâche d'une ligne : un titre, Entrée, et la suivante. Elle prend le statut, la personne ou le lot du groupe où on l'écrit. */
@Component({
  selector: 'famille-tache-rapide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    <form class="fam-rapide" novalidate (submit)="$event.preventDefault(); ajouter()">
      <input #champ name="tache" autocomplete="off" [value]="titre()" (input)="titre.set($any($event.target).value)" [placeholder]="'libelle.famille.geste.ajouter-une-tache' | texte" [attr.aria-label]="'libelle.famille.tache.rapide-dans' | texte: { groupe: groupe() }" />
      <button type="submit" class="btn btn-secondary" [attr.aria-label]="'libelle.astra.listes-standard.ajouter' | texte" [disabled]="enCours() || !titre().trim()"><span data-astra-icon="plus" aria-hidden="true"></span></button>
      @if (projets().length > 1 && titre()) {
        <select name="projet" (change)="projetId.set($any($event.target).value)" [attr.aria-label]="'libelle.commun.projet' | texte">@for (p of projets(); track p.id) { <option [value]="p.id" [selected]="p.id === projetId()">{{ p.titre }}</option> }</select>
      }
    </form>
  `,
})
export class FamilleTacheRapide {
  readonly projets = input.required<readonly { id: string; titre: string }[]>();
  /** Projet choisi d'avance : celui du filtre ou du groupe. */
  readonly choisi = input('');
  /** Où la tâche arrive, en mots : « À faire », « Bruno », « Hébergement ». */
  readonly groupe = input.required<string>();
  /** Ce que le groupe donne déjà à la tâche : son statut, son responsable, son lot ou son jour. */
  readonly valeurs = input<Saisie>({});
  /** La ligne vient de s'ouvrir à la demande : on y écrit tout de suite. */
  readonly prete = input(false);
  protected readonly titre = signal('');
  protected readonly projetId = linkedSignal(() => this.projets().find((p) => p.id === this.choisi())?.id ?? this.projets()[0]?.id ?? '');
  protected readonly enCours = inject(FamilleGestes).enCours;
  private readonly gestes = inject(GestesProjets);
  private readonly champ = viewChild.required<ElementRef<HTMLInputElement>>('champ');
  constructor() { afterNextRender(() => { if (this.prete()) this.champ().nativeElement.focus(); }); }
  protected async ajouter(): Promise<void> {
    const titre = this.titre().trim();
    if (titre && (await this.gestes.noterTache(this.projetId(), titre, this.valeurs())) && this.titre().trim() === titre) this.titre.set('');
  }
}
