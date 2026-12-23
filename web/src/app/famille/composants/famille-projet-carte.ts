import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleCodePipe, type Projet } from '../tampon';

/** Un projet en bref : son statut, son enveloppe et ce qu'il en reste. */
@Component({
  selector: 'famille-projet-carte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, PercentPipe, ShortDatePipe, FamilleCodePipe],
  template: `
    @let p = projet();
    <a class="fam-carte-projet" [routerLink]="lien(p.id)">
      <span class="fam-carte-tete"><b>{{ p.titre }}</b><span class="fam-etat" data-ton="neutre">{{ p.statut | familleCode: 'familleStatutProjet' }}</span></span>
      <small>{{ p.gabarit | familleCode: 'familleGabarit' }}@if (p.debut) { · {{ p.debut | shortDate }} }@if (p.chiffres.sujetsOuverts) { · {{ 'libelle.famille.projet.votes-ouverts' | texte: { nombre: p.chiffres.sujetsOuverts } }} }</small>
      <progress class="fam-jauge" [value]="p.chiffres.regleCents" [max]="p.chiffres.enveloppeCents || 1" [attr.aria-label]="'libelle.bpm.project-funding.regle-sur-lenveloppe' | texte"></progress>
      <dl class="fam-paires">
        <div><dt>{{ 'libelle.famille.projet.enveloppe' | texte }}</dt><dd>{{ p.chiffres.enveloppeCents | cents }}</dd></div>
        <div><dt>{{ 'libelle.bpm.funding-dialogs.disponible-a-repartir' | texte }}</dt><dd [attr.data-ton]="p.chiffres.disponibleCents < 0 ? 'danger' : null">{{ p.chiffres.disponibleCents | cents }}</dd></div>
        <div><dt>{{ 'libelle.patrimoine.situation.regle' | texte }}</dt><dd>{{ p.chiffres.regleCents | cents }}</dd></div>
        @if (p.chiffres.avancement !== null) { <div><dt>{{ 'libelle.commun.avancement' | texte }}</dt><dd>{{ p.chiffres.avancement | pct }}</dd></div> }
      </dl>
    </a>
  `,
})
export class FamilleProjetCarte { readonly projet = input.required<Projet>(); protected readonly lien = familleProjetUrl; }
