import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer, programmeDuConseil, type Conseil, type HUMEURS } from '../tampon';
import { FamilleSection } from './famille-section';
import { FamilleVisage } from './famille-visage';

/** Le conseil de famille sur l'accueil : son programme avec qui présente quoi, ce que la personne présente, et ce qu'on avait retenu. */
@Component({
  selector: 'famille-conseil-carte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ShortDatePipe, TextePipe, FamilleSection, FamilleVisage],
  template: `
    <famille-section titre="libelle.famille.page.conseil" icone="conseil" [note]="'libelle.famille.page.conseil.aide' | texte">
      <a actions class="btn btn-secondary fam-petit" [routerLink]="url('conseil')">{{ 'libelle.famille.conseil.ouvrir' | texte }}</a>
      <ol class="fam-ronde">
        @for (t of programme(); track t.id) {
          <li><span class="fam-signe" [attr.data-partie]="t.partie" aria-hidden="true">{{ t.signe }}</span><b>{{ t.titre | texte }}</b>@if (t.qui) { <famille-visage [membre]="t.qui" [nom]="true" /> }</li>
        }
      </ol>
      @if (conseil().dernier; as dernier) {
        <blockquote class="fam-rappel"><b>{{ 'libelle.famille.conseil.mois.la-derniere-fois' | texte: { date: dernier.jour | shortDate } }}</b><p>{{ dernier.note || dernier.titre }}</p></blockquote>
      }
    </famille-section>
  `,
})
export class FamilleConseilCarte {
  readonly conseil = input.required<Conseil>();
  readonly humeur = input.required<keyof typeof HUMEURS>();
  protected readonly programme = computed(() => programmeDuConseil(this.conseil(), this.humeur()));
  protected readonly url = familleUrl;
}
