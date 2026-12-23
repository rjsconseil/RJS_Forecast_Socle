import { CdkDrag, CdkDragHandle, CdkDropList, CdkDropListGroup, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, contentChild, input, output } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleCodePipe, type Colonne } from '../tampon';

interface Rangeable { id: string; titre: string; statut: string }
export interface Deplacement<T> { objet: T; statut: string }

/**
 * Un tableau par statut : une colonne par statut, une carte par objet. Une carte change de colonne à la poignée, ou avec
 * le choix « Déplacer vers » (clavier, téléphone). Le contenu de la carte vient de la page. Copie de l'idée du tableau des
 * tâches de « Mon projet de vie » (mon-projet-de-vie/bpm/projects/project-task-board.html), sans lien entre les deux.
 */
@Component({
  selector: 'famille-statuts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkDropListGroup, CdkDropList, CdkDrag, CdkDragHandle, NgTemplateOutlet, TextePipe, FamilleCodePipe],
  template: `
    <section class="board fam-statuts" cdkDropListGroup [attr.aria-label]="titre() | texte">
      @for (c of colonnes(); track c.statut) {
        <div class="board-column" [attr.data-column]="c.teinte" [class.is-empty]="!c.objets.length" cdkDropList cdkDropListSortingDisabled [cdkDropListData]="c.statut" [cdkDropListEnterPredicate]="accepte" (cdkDropListDropped)="deposer($event)">
          <div class="board-column-head"><div><span class="status-dot" [attr.data-status]="c.teinte"></span><h3>{{ c.statut | familleCode: liste() }}</h3></div><span class="count-badge">{{ c.objets.length }}</span></div>
          <div class="board-column-content">
            @for (o of c.objets; track o.id) {
              @let cibles = possibles()(o);
              <article class="card task-card fam-carte" [attr.aria-label]="o.titre" cdkDrag [cdkDragData]="o" [cdkDragDisabled]="!cibles.length" [cdkDragStartDelay]="{ touch: 300, mouse: 0 }">
                @if (cibles.length) { <span class="grip" cdkDragHandle aria-hidden="true" [title]="'libelle.commun.glisser-pour-changer-de-statut' | texte">⠿</span> }
                <ng-container [ngTemplateOutlet]="carte()" [ngTemplateOutletContext]="{ $implicit: o }" />
                @if (cibles.length) {
                  <label class="fam-deplacer"><span>{{ 'libelle.calendrier.taches.deplacer-vers' | texte }}</span>
                    <select [name]="'statut-' + o.id" [attr.aria-label]="'libelle.famille.programme.avancement-de' | texte: { titre: o.titre }" (change)="deplace.emit({ objet: o, statut: $any($event.target).value })">
                      <option [value]="o.statut" selected>{{ o.statut | familleCode: liste() }}</option>
                      @for (s of cibles; track s) { <option [value]="s">{{ s | familleCode: liste() }}</option> }
                    </select></label>
                }
              </article>
            } @empty { <p class="board-empty">{{ 'libelle.famille.statuts.vide' | texte }}</p> }
          </div>
        </div>
      }
    </section>
  `,
})
export class FamilleStatuts<T extends Rangeable> {
  /** Clé du nom du tableau, pour les lecteurs d'écran. */
  readonly titre = input.required<string>();
  readonly colonnes = input.required<readonly Colonne<T>[]>();
  /** Liste du serveur qui nomme les statuts. */
  readonly liste = input.required<string>();
  /** Les statuts où l'objet peut aller ; aucun : la carte ne bouge pas. */
  readonly possibles = input.required<(objet: T) => readonly string[]>();
  readonly deplace = output<Deplacement<T>>();
  protected readonly carte = contentChild.required(TemplateRef);
  protected readonly accepte = (carte: CdkDrag<T>, colonne: CdkDropList<string>) => this.possibles()(carte.data).includes(colonne.data);
  protected deposer(e: CdkDragDrop<string, string, T>): void {
    if (e.previousContainer !== e.container) this.deplace.emit({ objet: e.item.data, statut: e.container.data });
  }
}
