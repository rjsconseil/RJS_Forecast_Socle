import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleCodePipe, actionDuProjet, estPasse, type Projet } from '../tampon';
import { FamilleEmbleme, FamilleVisages } from './famille-visage';

/** Les projets de la famille, comme les enfants les attendent : combien de dodos, où en sont les préparatifs, et la suite. */
@Component({
  selector: 'famille-dodos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ShortDatePipe, TextePipe, FamilleCodePipe, FamilleEmbleme, FamilleVisages],
  template: `
    <ul class="fam-dodos">
      @for (p of projets(); track p.id) {
        @let dodos = p.chiffres.joursAvantDepart;
        <li>
          <a class="fam-dodos-tete" [routerLink]="lien(p.id)"><famille-embleme [gabarit]="p.gabarit" taille="grand" />
            <span><b>{{ p.titre }}</b><small>{{ p.statut | familleCode: 'familleStatutProjet' }}@if (p.debut) { · {{ 'libelle.famille.dodos.des-le' | texte: { date: p.debut | shortDate } }} }</small></span></a>
          @if (dodos !== null && dodos > 0) { <p class="fam-dodos-compte"><span aria-hidden="true">🌙</span><strong>{{ dodos }}</strong> {{ 'libelle.famille.dodos.dodos' | texte: { nombre: dodos } }}</p> }
          @else if (dodos === 0) { <p class="fam-dodos-compte"><span aria-hidden="true">🎒</span><b>{{ 'libelle.famille.dodos.c-est-le-jour' | texte }}</b></p> }
          @else if (dodos !== null && !passe(p.fin)) { <p class="fam-dodos-compte"><span aria-hidden="true">☀️</span><b>{{ 'libelle.famille.dodos.en-ce-moment' | texte }}</b></p> }
          @else if (dodos !== null) { <p class="fam-dodos-compte"><span aria-hidden="true">🏁</span><b>{{ 'libelle.famille.dodos.c-est-passe' | texte }}</b></p> }
          @else { <p class="fam-dodos-compte"><span aria-hidden="true">🗓️</span>{{ 'libelle.famille.dodos.sans-date' | texte }}</p> }
          @if (p.chiffres.etapesTotal) {
            <div class="fam-dodos-pas"><progress class="fam-jauge" [value]="p.chiffres.etapesFaites" [max]="p.chiffres.etapesTotal" aria-hidden="true"></progress><small>{{ 'libelle.famille.dodos.preparatifs' | texte: { faites: p.chiffres.etapesFaites, total: p.chiffres.etapesTotal } }}</small></div>
          }
          <div class="fam-dodos-pied"><famille-visages [membres]="p.participantIds" />
            @if (action(p); as a) { <a class="fam-dodos-suite" [attr.data-ton]="a.ton" [routerLink]="a.lien" [queryParams]="a.requete">{{ a.titre }} <span data-astra-icon="continuer" aria-hidden="true"></span></a> }</div>
        </li>
      }
    </ul>
  `,
})
export class FamilleDodos {
  readonly projets = input.required<readonly Projet[]>();
  protected readonly action = actionDuProjet;
  protected readonly lien = familleProjetUrl;
  protected readonly passe = estPasse;
}
