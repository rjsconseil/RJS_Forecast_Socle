import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { BpmPageContext } from '../../platform/page-context';
import { FamilleCodePipe, FamilleTextePipe, moisDuCycle, relaisComparaison, relaisPhotos, type Photo } from '../tampon';
import { FamilleLecture } from './famille-lecture';

/** Les photos gardées, et deux d'entre elles face à face. */
@Component({
  selector: 'famille-comparaison',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, ShortDatePipe, FamilleCodePipe, FamilleTextePipe, FamilleLecture],
  template: `
    <section class="astra-card" aria-labelledby="fam-photos-titre">
      <h2 id="fam-photos-titre">{{ 'libelle.famille.photo.titre' | texte }}</h2>
      <p class="fam-note">{{ 'libelle.famille.photo.aide' | texte }}</p>
      <famille-lecture [vue]="photos.vue()" (reprendre)="photos.rafraichir()" />
      @if (photos.vue().donnees; as d) {
        @if (d.photos.length > 1) {
          <div class="fam-barre">
            @for (cote of ['a', 'b']; track cote) {
              <label>{{ (cote === 'a' ? 'libelle.famille.photo.avant' : 'libelle.famille.photo.apres') | texte }}
                <select [name]="cote" (change)="choisir(cote, $any($event.target).value)"><option value="">{{ 'libelle.famille.dialogue.choisir' | texte }}</option>
                  @for (p of d.photos; track p.id) { <option [value]="p.id" [selected]="ctx.query().get(cote) === p.id">{{ titre(p) }} · {{ p.jour | shortDate }}</option> }</select></label>
            }
          </div>
          <famille-lecture [vue]="comparaison.vue()" (reprendre)="comparaison.rafraichir()" />
          @if (comparaison.vue().donnees; as c) {
            <div class="fam-tableau"><table>
              <thead><tr><th scope="col">{{ 'libelle.admin.metrics.chiffre' | texte }}</th><th scope="col">{{ c.a.jour | shortDate }}</th><th scope="col">{{ c.b.jour | shortDate }}</th></tr></thead>
              <tbody>@for (l of c.lignes; track l.bloc + l.cle) { <tr [attr.data-tendance]="l.tendance"><th scope="row">{{ l.bloc | familleTexte: 'bloc' }}@if (l.libelle) { · {{ l.libelle }} }</th><td>{{ l.avantCents | cents }}</td><td>{{ l.apresCents | cents }}</td></tr> }</tbody>
            </table></div>
          }
        }
        <ul class="fam-series">@for (p of d.photos; track p.id) { <li><div><b>{{ titre(p) }}</b><small>{{ p.type | familleCode: 'familleTypePhoto' }} · {{ p.jour | shortDate }}@if (p.auteur) { · {{ p.auteur }} }</small></div><strong>{{ p.resultatCents | cents }}</strong></li> }
          @empty { <li class="fam-vide">{{ 'libelle.famille.vide.aucune-photo' | texte }}</li> }</ul>
      }
    </section>
  `,
})
export class FamilleComparaison {
  protected readonly photos = relaisPhotos();
  protected readonly comparaison = relaisComparaison();
  protected readonly ctx = inject(BpmPageContext);
  /** La photo d'une clôture porte le nom de son cycle. */
  protected titre(p: Photo): string { return p.titre === p.cycleCle ? moisDuCycle(p.cycleCle) : p.titre; }
  protected choisir(cote: string, photo: string): void { void this.ctx.setQuery({ [cote]: photo }); }
}
