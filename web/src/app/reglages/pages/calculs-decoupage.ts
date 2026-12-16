import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { REGLAGES_PAGES, reglagesUrl, type PageReglagesSlug } from '../../platform/reglage-du-site';
import { TextePipe } from '../../core/textes';

/** Les parties de la notion « Calculs » : les pages de l'onglet Calculs, dans leur ordre. */
export const PARTIES_DES_CALCULS = REGLAGES_PAGES.filter((p) => p.onglet === 'calculs');

/**
 * En tête de chaque page de l'onglet Calculs : la même notion, découpée en parties numérotées, la partie ouverte
 * marquée. Elle dit qu'on ne change pas de sujet en changeant de page, on regarde les calculs sous un autre angle.
 */
@Component({
  selector: 'astra-calculs-decoupage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe],
  template: `
    <nav class="astra-calculs-decoupage" [attr.aria-label]="'libelle.astra.calculs-decoupage.titre' | texte">
      <p class="astra-calculs-decoupage-titre">{{ 'libelle.astra.calculs-decoupage.titre' | texte: { nombre: parties.length } }}</p>
      <ol>
        @for (p of parties; track p.slug; let i = $index) {
          <li [class.is-current]="p.slug === courante()">
            <a [routerLink]="url(p.slug)" [attr.aria-current]="p.slug === courante() ? 'page' : null"><span class="astra-calculs-decoupage-num">{{ i + 1 }}</span>{{ p.label }}</a>
            <small>
              @switch (p.slug) {
                @case ('calculs') { {{ 'libelle.astra.calculs-decoupage.partie-formules' | texte }} }
                @case ('calculs-champs') { {{ 'libelle.astra.calculs-decoupage.partie-champs-calcules' | texte }} }
                @case ('calculs-saisis') { {{ 'libelle.astra.calculs-decoupage.partie-champs-saisis' | texte }} }
                @case ('calculs-ecrans') { {{ 'libelle.astra.calculs-decoupage.partie-controle' | texte }} }
              }
            </small>
          </li>
        }
      </ol>
    </nav>
  `,
})
export class CalculsDecoupage {
  readonly courante = input.required<PageReglagesSlug>();
  protected readonly parties = PARTIES_DES_CALCULS;
  protected readonly url = reglagesUrl;
}
