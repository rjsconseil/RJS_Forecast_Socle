import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TextePipe } from '../../core/textes';

/** Une page ou une liste encore vide : à quoi elle sert, et le premier geste à faire (le bouton se place dedans). */
@Component({
  selector: 'famille-vide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  host: { class: 'fam-rien' },
  template: `
    <span class="fam-rien-signe" [attr.data-astra-icon]="icone()" aria-hidden="true"></span>
    <b>{{ titre() | texte }}</b>
    @if (texte()) { <p>{{ texte() | texte }}</p> }
    <ng-content />
  `,
})
export class FamilleVide {
  readonly icone = input('famille');
  readonly titre = input.required<string>();
  readonly texte = input('');
}

/** « ? » : d'où vient un chiffre, en une ou deux phrases simples, à côté de lui. */
@Component({
  selector: 'famille-aide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  host: { class: 'fam-aide' },
  template: `<details><summary [attr.aria-label]="'libelle.famille.aide.expliquer' | texte"><span aria-hidden="true">?</span></summary><p>{{ texte() }}</p></details>`,
})
export class FamilleAide {
  /** L'explication, déjà traduite. */
  readonly texte = input.required<string>();
}
