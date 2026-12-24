import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe, SignedCentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import type { LecturePatrimoine } from '../tampon';
import { FamilleAide } from './famille-vide';

/** L'épargne de la famille en quatre chiffres expliqués : tout ce qu'il y a, ce qui est libre, ce qui est rangé, ce que ce cycle ajoute. */
@Component({
  selector: 'famille-epargne-chiffres',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CentsPipe, PercentPipe, SignedCentsPipe, TextePipe, FamilleAide],
  template: `
    @let p = lecture().courant;
    @if (p) {
      <section class="astra-cap fam-coffre" [attr.aria-label]="'libelle.famille.patrimoine.quatre-chiffres' | texte">
        <div>
          <span class="astra-cap-kicker">{{ 'libelle.famille.patrimoine.stock' | texte }}</span>
          <famille-aide [texte]="'libelle.famille.patrimoine.aide.stock' | texte" />
          <strong class="astra-cap-figure">{{ p.stockCents | cents: 'carte' }}</strong>
          <p><b>{{ p.variationCents | signedCents: 'carte' }}</b> {{ 'libelle.famille.patrimoine.sur-ce-cycle' | texte }}@if (p.projetsCents) { · {{ 'libelle.famille.patrimoine.pris-par-les-projets' | texte: { montant: p.projetsCents } }} }</p>
        </div>
        <div>
          <span class="astra-cap-kicker">{{ 'libelle.quotidien.apercu.disponible' | texte }}</span>
          <famille-aide [texte]="'libelle.famille.patrimoine.aide.libre' | texte" />
          <strong class="astra-cap-figure" [attr.data-ton]="p.libreCents < 0 ? 'danger' : null">{{ p.libreCents | cents: 'carte' }}</strong>
          <p>{{ (p.libreCents < 0 ? 'libelle.famille.patrimoine.trop-promise' : 'libelle.famille.patrimoine.promise-a-rien') | texte }}</p>
        </div>
        <div>
          <span class="astra-cap-kicker">{{ 'libelle.famille.patrimoine.pour-les-objectifs' | texte }}</span>
          <famille-aide [texte]="'libelle.famille.patrimoine.aide.affecte' | texte" />
          <strong class="astra-cap-figure">{{ p.affecteCents | cents: 'carte' }}</strong>
          @if (lecture().visees; as v) {
            @if (v.enCours) {
              <progress class="fam-jauge" [value]="v.avancement ?? 0" max="100" [attr.aria-label]="'libelle.commun.avancement' | texte"></progress>
              <p><b>{{ v.avancement | pct }}</b>&ngsp;<a [routerLink]="objectifs">{{ 'libelle.famille.patrimoine.du-chemin' | texte: { nombre: v.enCours } }}</a></p>
            } @else { <p>{{ 'libelle.famille.patrimoine.sans-objectif' | texte }}</p> }
          }
        </div>
        <div>
          <span class="astra-cap-kicker">{{ 'libelle.famille.patrimoine.mise-de-cote' | texte }}</span>
          <famille-aide [texte]="'libelle.famille.patrimoine.aide.mise-de-cote' | texte" />
          <strong class="astra-cap-figure">{{ p.epargneCents | cents: 'carte' }}</strong>
          @if (lecture().effort; as e) {
            <progress class="fam-jauge" [value]="e.placeCents" [max]="e.viseeCents" [attr.data-ton]="e.tenu ? 'succes' : null" [attr.aria-label]="'libelle.famille.patrimoine.epargne-visee' | texte"></progress>
            <p>{{ (e.tenu ? 'libelle.famille.patrimoine.visee-tenue' : 'libelle.famille.patrimoine.visee-manque') | texte: { place: e.placeCents, visee: e.viseeCents, manque: e.manqueCents } }}</p>
          } @else { <p>{{ 'libelle.famille.patrimoine.aucun-effort' | texte }}</p> }
        </div>
      </section>
    }
  `,
})
export class FamilleEpargneChiffres {
  readonly lecture = input.required<LecturePatrimoine>();
  protected readonly objectifs = familleUrl('objectifs');
}
