import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TextePipe } from '../../core/textes';

let rang = 0;

/**
 * Une carte de page : son pictogramme, son titre, son nombre, ses boutons (`<div actions>`), et de quoi la replier.
 * Le repli appartient à la page (`famille-replis`), pour que « Tout déplier » agisse sur toutes ses cartes.
 */
@Component({
  selector: 'famille-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  host: { class: 'astra-card fam-section', role: 'region', '[class.is-repliee]': 'repliable() && !ouverte()', '[attr.aria-labelledby]': 'id' },
  template: `
    <div class="astra-card-head">
      <div class="astra-card-title">
        @if (icone()) { <span class="astra-tile-icon" [attr.data-astra-icon]="icone()" aria-hidden="true"></span> }
        <h2 [id]="id">
          @if (repliable()) { <button type="button" class="fam-section-bascule" [attr.aria-expanded]="ouverte()" (click)="basculer.emit()">{{ intitule() ?? (titre() | texte) }}<span data-astra-icon="suivant" aria-hidden="true"></span></button> }
          @else { {{ intitule() ?? (titre() | texte) }} }
        </h2>
        @if (nombre() !== null) { <span class="fam-compteur">{{ nombre() }}</span> }
      </div>
      <ng-content select="[actions]" />
    </div>
    @if (!repliable() || ouverte()) {
      @if (note()) { <p class="fam-note">{{ note() }}</p> }
      <ng-content />
    } @else if (resume()) { <p class="fam-note">{{ resume() }}</p> }
  `,
})
export class FamilleSection {
  protected readonly id = `fam-section-${rang++}`;
  /** Clé du titre ; `intitule` le remplace quand il nomme un objet. */
  readonly titre = input('');
  readonly intitule = input<string | null | undefined>(null);
  readonly icone = input<string | null>(null);
  readonly nombre = input<number | string | null>(null);
  readonly note = input<string | null | undefined>(null);
  readonly repliable = input(false);
  readonly ouverte = input(true);
  /** Ce qu'on lit quand la carte est repliée. */
  readonly resume = input<string | null | undefined>(null);
  readonly basculer = output<void>();
}
