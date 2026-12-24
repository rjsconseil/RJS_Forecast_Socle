import { Directive, Injectable, TemplateRef, inject, input, signal, type OnDestroy, type OnInit } from '@angular/core';

/** Où un écran range ses commandes dans le cadre : l'action principale et le cycle en haut, son état au bout des onglets, le reste dans la colonne de droite. */
export type FamilleEmplacement = 'principale' | 'cycle' | 'etat' | 'priorite' | 'actions' | 'affiner';
type Blocs = Partial<Record<FamilleEmplacement, TemplateRef<unknown>>>;

/** Les commandes que l'écran affiché confie au cadre. */
@Injectable({ providedIn: 'root' })
export class FamilleColonne {
  readonly blocs = signal<Blocs>({});
  poser(place: FamilleEmplacement, bloc: TemplateRef<unknown>): void { this.blocs.update((b) => ({ ...b, [place]: bloc })); }
  /** Un écran qui se ferme ne retire que ses propres commandes, jamais celles de l'écran suivant. */
  retirer(place: FamilleEmplacement, bloc: TemplateRef<unknown>): void { this.blocs.update((b) => (b[place] === bloc ? { ...b, [place]: undefined } : b)); }
}

/** `<ng-template familleColonne="actions">` : ce bloc s'affiche dans le cadre, à la place dite, tant que l'écran est ouvert. */
@Directive({ selector: 'ng-template[familleColonne]' })
export class FamilleColonneBloc implements OnInit, OnDestroy {
  readonly familleColonne = input.required<FamilleEmplacement>();
  private readonly colonne = inject(FamilleColonne);
  private readonly bloc = inject<TemplateRef<unknown>>(TemplateRef);
  ngOnInit(): void { this.colonne.poser(this.familleColonne(), this.bloc); }
  ngOnDestroy(): void { this.colonne.retirer(this.familleColonne(), this.bloc); }
}
