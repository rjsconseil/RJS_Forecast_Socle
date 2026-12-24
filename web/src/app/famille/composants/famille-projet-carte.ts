import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleCodePipe, FamilleFoyer, GestesProjets, actionDuProjet, type Projet } from '../tampon';
import { FamilleProgres } from './famille-progres';
import { FamilleProjetAction } from './famille-projet-action';
import { FamilleProjetEnveloppe } from './famille-projet-enveloppe';
import { FamilleProjetMoment } from './famille-projet-moment';
import { FamilleEmbleme, FamilleVisages } from './famille-visage';

/** Un projet en bref : son image, quand il a lieu, qui en est, son argent, son avancement, et la prochaine chose à faire. */
@Component({
  selector: 'famille-projet-carte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, ShortDatePipe, FamilleCodePipe, FamilleProgres, FamilleProjetAction, FamilleProjetEnveloppe, FamilleProjetMoment, FamilleEmbleme, FamilleVisages],
  template: `
    @let p = projet();
    @let c = p.chiffres;
    <div class="fam-projet-tete">
      <famille-embleme [gabarit]="p.gabarit" />
      <h4><a [routerLink]="lien(p.id)">{{ p.titre }}</a></h4>
      @if (statut()) { <span class="fam-etat">{{ p.statut | familleCode: 'familleStatutProjet' }}</span> }
    </div>
    <famille-projet-moment [projet]="p" />
    <famille-visages [membres]="p.participantIds" [max]="6" />
    @if (droits().voirBudget) {
      @if (c.enveloppeCents) { <famille-projet-enveloppe [chiffres]="c" /> } @else { <p class="fam-note">{{ 'libelle.famille.projet.sans-enveloppe' | texte }}</p> }
    }
    @if (p.suivi; as s) { <famille-progres [suivi]="s" /> } @else { <p class="fam-note">{{ 'libelle.famille.projet.sans-tache' | texte }}</p> }
    @if (c.sujetsOuverts || (droits().voirBudget && c.prochaineDate)) {
      <ul class="fam-reperes-courts">
        @if (c.sujetsOuverts) { <li><span data-astra-icon="votes" aria-hidden="true"></span>{{ 'libelle.famille.projet.votes-ouverts' | texte: { nombre: c.sujetsOuverts } }}</li> }
        @if (droits().voirBudget && c.prochaineDate) { <li><span data-astra-icon="echeance" aria-hidden="true"></span>{{ c.prochaineCents | cents }} · {{ c.prochaineDate | shortDate }}</li> }
      </ul>
    }
    @if (suite(); as a) { <famille-projet-action [projet]="p" [action]="a" /> }
    <div class="fam-carte-gestes">
      @if (ajout() && (droits().gerer || droits().contribuer)) { <button type="button" class="fam-lien" (click)="gestes.ajouterTache(p.id)" [attr.aria-label]="'libelle.famille.projet.ajouter-tache-a' | texte: { projet: p.titre }"><span data-astra-icon="plus" aria-hidden="true"></span>{{ 'libelle.famille.evenement.tache' | texte }}</button> }
      <a class="fam-lien" [routerLink]="lien(p.id)" [queryParams]="droits().voirBudget ? { onglet: 'finances' } : {}">{{ (droits().voirBudget ? 'libelle.famille.projet.son-budget' : 'libelle.projets.liste.ouvrir-le-projet') | texte }}</a>
    </div>
  `,
})
export class FamilleProjetCarte {
  readonly projet = input.required<Projet>();
  /** Dire le statut : inutile dans une colonne qui le porte déjà. */
  readonly statut = input(true);
  protected readonly gestes = inject(GestesProjets);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly lien = familleProjetUrl;
  protected readonly suite = computed(() => actionDuProjet(this.projet()));
  protected readonly ajout = computed(() => !['termine', 'abandonne'].includes(this.projet().statut));
}
