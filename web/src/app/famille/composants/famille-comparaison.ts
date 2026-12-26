import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CentsPipe, ShortDatePipe, SignedCentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { ModalComponent } from '../../shared/modal.component';
import { groupesDeLaComparaison, imageDeLaPhoto, nomDeLaLigne, nomDeLaPhoto, relaisComparaison, relaisPhotos, sorteDePhoto, type Photo } from '../tampon';
import { FamilleLecture } from './famille-lecture';
import { FamilleSection } from './famille-section';
import { FamilleVide } from './famille-vide';
import { FamilleVisage } from './famille-visage';

/**
 * L'album de la famille : les photos des chiffres, avec leur mot. En choisir deux ouvre la comparaison, la plus ancienne
 * d'abord : ce qui va mieux, ce qui va moins bien, puis le reste.
 */
@Component({
  selector: 'famille-comparaison',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CentsPipe, ShortDatePipe, SignedCentsPipe, TextePipe, FamilleLecture, FamilleSection, FamilleVide, FamilleVisage, ModalComponent],
  template: `
    <famille-section [titre]="'libelle.famille.photo.album'" icone="bilans" [nombre]="photos.vue().donnees?.photos?.length ?? null">
      <famille-lecture [vue]="photos.vue()" (reprendre)="photos.rafraichir()" />
      @if (photos.vue().donnees; as d) {
        @if (d.photos.length) {
          <p class="fam-note" aria-live="polite">{{ (choisie() ? 'libelle.famille.photo.encore-une' : 'libelle.famille.photo.aide') | texte: { nom: nomChoisi() } }}</p>
          <ul class="fam-album">
            @for (p of d.photos; track p.id) {
              <li><button type="button" [attr.aria-pressed]="p.id === choisie()" (click)="choisir(p, d.photos)">
                <span class="fam-embleme" data-taille="moyen" aria-hidden="true">{{ image(p) }}</span>
                <span><b>{{ nom(p) }}</b><small>{{ sorte(p) }} · {{ p.jour | shortDate }}</small></span>
                <strong [attr.data-ton]="p.resultatCents < 0 ? 'danger' : null">{{ p.resultatCents | cents: 'carte' }}</strong>
                @if (p.note) { <q>{{ p.note }}</q> }
                @if (p.auteur) { <famille-visage [membre]="p.auteurId" [sinon]="p.auteur" [nom]="true" /> }
              </button></li>
            }
          </ul>
        } @else { <famille-vide icone="bilans" [titre]="'libelle.famille.vide.aucune-photo'" [texte]="'libelle.famille.photo.aide'" /> }
      }
    </famille-section>
    @if (ouverte()) {
      <rjs-modal [open]="true" [headed]="true" [wide]="true" [title]="'libelle.famille.comparaison.titre' | texte" (closed)="fermer()">
        <div class="fam-fenetre fam-comparaison">
          <famille-lecture [vue]="comparaison.vue()" (reprendre)="comparaison.rafraichir()" />
          @if (comparaison.vue().donnees; as c) {
            <div class="fam-comparaison-tete">
              @for (p of [c.a, c.b]; track p.id) { <div><b>{{ nom(p) }}</b><small>{{ sorte(p) }} · {{ p.jour | shortDate }}</small>@if (p.note) { <p>{{ p.note }}</p> }</div> }
            </div>
            @for (g of groupes(); track g.cle) {
              <details class="fam-ecarts" [attr.data-ton]="g.ton" [open]="g.cle !== 'egal'"><summary>{{ g.titre | texte }}<span class="fam-compteur">{{ g.lignes.length }}</span></summary>
                <div class="fam-tableau"><table>
                  <thead><tr><th scope="col">{{ 'libelle.admin.metrics.chiffre' | texte }}</th><th scope="col">{{ c.a.jour | shortDate }}</th><th scope="col">{{ c.b.jour | shortDate }}</th><th scope="col">{{ 'libelle.bpm.act-simulation.ecart' | texte }}</th></tr></thead>
                  <tbody>@for (l of g.lignes; track l.bloc + l.cle) { @let n = ligne(l); <tr><th scope="row">{{ n.nom }}@if (n.famille) { <small>{{ n.famille }}</small> }</th><td>{{ l.avantCents | cents }}</td><td>{{ l.apresCents | cents }}</td><td [attr.data-ton]="g.ton">{{ l.ecartCents | signedCents }}</td></tr> }</tbody>
                </table></div></details>
            } @empty { <p class="fam-vide">{{ 'libelle.famille.comparaison.rien' | texte }}</p> }
          }
        </div>
      </rjs-modal>
    }
  `,
})
export class FamilleComparaison {
  protected readonly photos = relaisPhotos();
  protected readonly comparaison = relaisComparaison();
  private readonly ctx = inject(TamponContextePage);
  protected readonly choisie = signal<string | null>(null);
  protected readonly nomChoisi = computed(() => { const p = this.photos.vue().donnees?.photos.find((x) => x.id === this.choisie()); return p ? nomDeLaPhoto(p) : ''; });
  protected readonly ouverte = computed(() => !!this.ctx.query().get('a') && !!this.ctx.query().get('b'));
  protected readonly groupes = computed(() => groupesDeLaComparaison(this.comparaison.vue().donnees?.lignes ?? []));
  protected readonly nom = nomDeLaPhoto;
  protected readonly sorte = sorteDePhoto;
  protected readonly image = imageDeLaPhoto;
  protected readonly ligne = nomDeLaLigne;

  protected choisir(p: Photo, photos: readonly Photo[]): void {
    const autre = photos.find((x) => x.id === this.choisie());
    if (!autre || autre.id === p.id) { this.choisie.set(autre ? null : p.id); return; }
    const [a, b] = [autre, p].sort((x, y) => x.jour.localeCompare(y.jour) || x.creeLe.localeCompare(y.creeLe));
    this.choisie.set(null);
    void this.ctx.setQuery({ a: a.id, b: b.id });
  }
  protected fermer(): void { void this.ctx.setQuery({ a: null, b: null }); }
}
