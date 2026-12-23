import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TextePipe } from '../../core/textes';
import { MetricTilesComponent } from '../../shared/metric-tiles.component';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleProjetCarte } from '../composants/famille-projet-carte';
import { FamilleStatuts } from '../composants/famille-statuts';
import { familleProjetUrl } from '../famille-parcours';
import { FamilleFoyer, GestesDecisions, GestesProjets, relaisProjets, tuilesDesProjets, type Projet } from '../tampon';

/** Les projets du foyer, rangés par statut : on les glisse d'une colonne à l'autre à mesure qu'ils avancent. */
@Component({
  selector: 'famille-projets-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, MetricTilesComponent, FamilleColonneBloc, FamilleLecture, FamilleProjetCarte, FamilleStatuts],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="relais.vue()" (reprendre)="relais.rafraichir()" />
      @if (relais.vue().donnees; as d) {
        @if (droits().gerer) { <ng-template familleColonne="principale"><button type="button" class="btn btn-primary" (click)="creer()">{{ 'libelle.famille.geste.creer-un-projet' | texte }}</button></ng-template> }
        @if (d.nombre && droits().contribuer) {
          <ng-template familleColonne="actions">
            <button type="button" class="btn btn-secondary" (click)="gestes.ajouterTache()">{{ 'libelle.famille.geste.ajouter-une-tache' | texte }}</button>
            <button type="button" class="btn btn-secondary" (click)="decisions.ouvrirVote()">{{ 'libelle.famille.geste.ouvrir-un-vote' | texte }}</button>
          </ng-template>
        }
        @if (d.nombre) {
          @if (d.synthese; as s) { <rjs-metric-tiles [label]="'libelle.famille.projets.synthese' | texte" [tiles]="tuiles(s)" /> }
          <section class="astra-card" aria-labelledby="fam-projets-titre">
            <div class="astra-card-head"><div><h2 id="fam-projets-titre">{{ 'libelle.projets.liste.projets-par-statut' | texte }}</h2>
              @if (droits().gerer) { <p class="fam-note">{{ 'libelle.famille.projets.aide' | texte }}</p> }</div></div>
            <famille-statuts titre="libelle.projets.liste.projets-par-statut" liste="familleStatutProjet" [colonnes]="d.colonnes" [possibles]="possibles" (deplace)="gestes.deplacer($event.objet, $event.statut)">
              <ng-template let-p><famille-projet-carte [projet]="p" [statut]="false" [ajout]="p.statut !== 'termine'" /></ng-template>
            </famille-statuts>
            @if (d.abandonnes.length) {
              <details class="fam-repli"><summary>{{ 'libelle.famille.projets.abandonnes' | texte: { nombre: d.abandonnes.length } }}</summary>
                <div class="fam-cartes">@for (p of d.abandonnes; track p.id) { <article class="card fam-carte"><famille-projet-carte [projet]="p" [ajout]="false" /></article> }</div></details>
            }
          </section>
        } @else {
          <section class="astra-card"><h2>{{ 'libelle.famille.projets.premier' | texte }}</h2><p class="fam-vide">{{ 'libelle.famille.vide.aucun-projet-ouvert' | texte }}</p>
            @if (droits().gerer) { <button type="button" class="btn btn-primary" (click)="creer()">{{ 'libelle.famille.geste.creer-un-projet' | texte }}</button> }</section>
        }
      }
    </div>
  `,
})
export class FamilleProjetsPage {
  protected readonly relais = relaisProjets();
  protected readonly gestes = inject(GestesProjets);
  protected readonly decisions = inject(GestesDecisions);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly tuiles = tuilesDesProjets;
  private readonly routeur = inject(Router);
  /** Le serveur dit où un projet peut aller ; seuls les parents le déplacent. */
  protected readonly possibles = (p: Projet): readonly string[] => (this.droits().gerer ? p.statutsPossibles : []);
  protected creer(): void { this.gestes.creer((id) => void this.routeur.navigateByUrl(familleProjetUrl(id))); }
}
