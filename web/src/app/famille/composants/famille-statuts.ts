import { CdkDrag, CdkDragHandle, CdkDropList, CdkDropListGroup, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, contentChild, input, output } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleCodePipe, type Colonne } from '../tampon';
import { Replis } from './famille-replis';
import { FamilleVise } from './famille-vise';

interface Rangeable { id: string; titre: string; statut: string }
export interface Deplacement<T> { objet: T; statut: string }

/**
 * Un tableau par statut : une colonne par statut, une carte par objet. Une carte change de colonne à la poignée, ou avec
 * le choix « Déplacer vers » (clavier, téléphone). Une colonne terminée reste repliée : on y dépose, on l'ouvre pour relire.
 * Le contenu de la carte vient de la page, comme ce qu'elle met au pied de chaque colonne (`#pied`).
 */
@Component({
  selector: 'famille-statuts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkDropListGroup, CdkDropList, CdkDrag, CdkDragHandle, NgTemplateOutlet, TextePipe, FamilleCodePipe, FamilleVise],
  template: `
    <section class="board fam-statuts" cdkDropListGroup [attr.aria-label]="titre() | texte">
      @for (c of colonnes(); track c.statut) {
        @let cachee = repliees().includes(c.statut) && c.objets.length > 0 && !replis.estOuvert(c.statut);
        <div class="board-column" [attr.data-column]="c.teinte" [class.is-empty]="cachee || (!c.objets.length && !pied())" cdkDropList cdkDropListSortingDisabled [cdkDropListData]="c.statut" [cdkDropListEnterPredicate]="accepte" (cdkDropListDropped)="deposer($event)">
          <div class="board-column-head"><div><span class="status-dot" [attr.data-status]="c.teinte"></span><h3>{{ c.statut | familleCode: liste() }}</h3></div>@if (c.objets.length) { <span class="count-badge">{{ c.objets.length }}</span> }</div>
          <div class="board-column-content">
            @if (repliees().includes(c.statut) && c.objets.length) { <button type="button" class="fam-lien" [attr.aria-expanded]="!cachee" (click)="replis.basculer(c.statut)">{{ (cachee ? 'libelle.famille.statuts.montrer' : 'libelle.cycles.cloture.v2.replier') | texte }}</button> }
            @if (!cachee) {
              @for (o of c.objets; track o.id) {
                @let cibles = possibles()(o);
                <article class="card task-card fam-carte" [familleVise]="vise() === o.id" [attr.aria-label]="o.titre" cdkDrag [cdkDragData]="o" [cdkDragDisabled]="!cibles.length" [cdkDragStartDelay]="{ touch: 300, mouse: 0 }">
                  @if (cibles.length) { <span class="grip" cdkDragHandle aria-hidden="true" [title]="'libelle.commun.glisser-pour-changer-de-statut' | texte">⠿</span> }
                  <ng-container [ngTemplateOutlet]="carte()" [ngTemplateOutletContext]="{ $implicit: o }" />
                  @if (cibles.length) {
                    <select class="fam-deplacer" [name]="'statut-' + o.id" [attr.aria-label]="'libelle.famille.statuts.deplacer' | texte: { titre: o.titre }" (change)="deplace.emit({ objet: o, statut: $any($event.target).value }); $any($event.target).selectedIndex = 0">
                      <option [value]="o.statut" selected>{{ 'libelle.calendrier.taches.deplacer-vers' | texte }}</option>
                      @for (s of cibles; track s) { <option [value]="s">{{ s | familleCode: liste() }}</option> }
                    </select>
                  }
                </article>
              } @empty { <p class="board-empty">{{ 'libelle.famille.statuts.vide' | texte }}</p> }
            }
            @if (!cachee && pied(); as bloc) { <ng-container [ngTemplateOutlet]="bloc" [ngTemplateOutletContext]="{ $implicit: c.statut }" /> }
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
  /** Les colonnes repliées au départ. */
  readonly repliees = input<readonly string[]>([]);
  /** La carte à montrer du doigt : celle d'où l'on vient. */
  readonly vise = input('');
  readonly deplace = output<Deplacement<T>>();
  protected readonly replis = new Replis(false);
  protected readonly carte = contentChild.required(TemplateRef);
  protected readonly pied = contentChild<unknown, TemplateRef<unknown>>('pied', { read: TemplateRef });
  protected readonly accepte = (carte: CdkDrag<T>, colonne: CdkDropList<string>) => this.possibles()(carte.data).includes(colonne.data);
  protected deposer(e: CdkDragDrop<string, string, T>): void {
    if (e.previousContainer !== e.container) this.deplace.emit({ objet: e.item.data, statut: e.container.data });
  }
}
