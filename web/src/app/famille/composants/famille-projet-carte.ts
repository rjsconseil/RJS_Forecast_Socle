import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleCodePipe, FamilleFoyer, GestesProjets, type Projet } from '../tampon';

/** Un projet en bref : son budget, son avancement et ce qui l'attend ; on l'ouvre ou on lui ajoute une tâche d'ici. */
@Component({
  selector: 'famille-projet-carte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, PercentPipe, ShortDatePipe, FamilleCodePipe],
  template: `
    @let p = projet();
    @let c = p.chiffres;
    @let depasse = c.depassementCents > 0;
    <h4><a [routerLink]="lien(p.id)">{{ p.titre }}</a>@if (statut()) { <span class="fam-etat" data-ton="neutre">{{ p.statut | familleCode: 'familleStatutProjet' }}</span> }</h4>
    <p class="fam-note">{{ p.gabarit | familleCode: 'familleGabarit' }}@if (p.debut) { · {{ p.debut | shortDate }} }@if (p.fin) { – {{ p.fin | shortDate }} }@if (p.responsable) { · {{ p.responsable }} }</p>
    @if (c.enveloppeCents) {
      <div class="fam-budget" [attr.data-niveau]="c.niveau">
        <p><b>{{ c.enveloppeCents | cents }}</b><span class="fam-etat" [attr.data-ton]="depasse ? 'danger' : 'succes'">{{ (depasse ? 'libelle.famille.projet.en-depassement' : 'libelle.famille.projet.dans-budget') | texte }}</span></p>
        <progress class="fam-jauge" [value]="c.partConsommee" max="100" [attr.aria-label]="'libelle.famille.projet.part' | texte"></progress>
        <dl class="fam-paires">
          <div><dt>{{ 'libelle.patrimoine.situation.regle' | texte }}</dt><dd>{{ c.regleCents | cents }}</dd></div>
          <div><dt>{{ (depasse ? 'libelle.famille.chiffre.depassement' : 'libelle.bpm.funding-dialogs.disponible-a-repartir') | texte }}</dt><dd [attr.data-ton]="depasse ? 'danger' : null">{{ depasse ? (c.depassementCents | cents) : (c.disponibleCents | cents) }}</dd></div>
        </dl>
      </div>
    } @else { <p class="fam-note">{{ 'libelle.famille.projet.sans-enveloppe' | texte }}</p> }
    <ul class="fam-reperes-courts">
      @if (c.etapesTotal) { <li><span data-astra-icon="taches" aria-hidden="true"></span>{{ 'libelle.famille.projet.etapes-courtes' | texte: { faites: c.etapesFaites, total: c.etapesTotal } }} · {{ c.avancement | pct }}</li> }
      @if (c.sujetsOuverts) { <li data-ton="attente"><span data-astra-icon="membres" aria-hidden="true"></span>{{ 'libelle.famille.projet.votes-ouverts' | texte: { nombre: c.sujetsOuverts } }}</li> }
      @if (c.prochaineDate) { <li><span data-astra-icon="echeance" aria-hidden="true"></span>{{ c.prochaineDate | shortDate }} · {{ c.prochaineCents | cents }}</li> }
    </ul>
    <div class="fam-carte-gestes"><a class="btn btn-secondary fam-petit" [routerLink]="lien(p.id)">{{ 'libelle.projets.liste.ouvrir-le-projet' | texte }}</a>
      @if (droits().gerer && ajout()) { <button type="button" class="btn btn-secondary fam-petit" (click)="gestes.ajouterTache(p.id)" [attr.aria-label]="'libelle.famille.projet.ajouter-tache-a' | texte: { projet: p.titre }"><span data-astra-icon="plus" aria-hidden="true"></span>{{ 'libelle.famille.evenement.tache' | texte }}</button> }</div>
  `,
})
export class FamilleProjetCarte {
  readonly projet = input.required<Projet>();
  /** Montrer le statut : inutile dans un tableau dont la colonne le dit déjà. */
  readonly statut = input(true);
  readonly ajout = input(true);
  protected readonly gestes = inject(GestesProjets);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly lien = familleProjetUrl;
}
