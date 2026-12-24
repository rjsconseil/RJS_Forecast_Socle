import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { BpmPageContext } from '../../platform/page-context';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleStatuts } from '../composants/famille-statuts';
import { FamilleTacheCarte } from '../composants/famille-tache-carte';
import { FamilleTacheRapide } from '../composants/famille-tache-rapide';
import { FamilleFoyer, GestesProjets, relaisTaches, statutsDeTache, type JalonDeProjet } from '../tampon';

/** Les tâches de tous les projets, par statut : on voit ce qu'il reste à faire et qui s'en charge. */
@Component({
  selector: 'famille-taches-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleColonneBloc, FamilleLecture, FamilleStatuts, FamilleTacheCarte, FamilleTacheRapide],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="t.relais.vue()" (reprendre)="t.relais.rafraichir()" />
      @if (t.vue(); as d) {
        @if (ajoutables().length) { <ng-template familleColonne="principale"><button type="button" class="btn btn-primary" (click)="gestes.ajouterTache(t.projet() || undefined)">{{ 'libelle.famille.geste.ajouter-une-tache' | texte }}</button></ng-template> }
        <ng-template familleColonne="affiner">
          <label>{{ 'libelle.commun.rechercher' | texte }}<input type="search" name="texte" [value]="t.texte()" (change)="filtrer('texte', $any($event.target).value)" /></label>
          <label>{{ 'libelle.commun.projet' | texte }}<select name="projet" (change)="filtrer('projet', $any($event.target).value)"><option value="">{{ 'libelle.famille.filtre.tous' | texte }}</option>@for (p of d.projets; track p.id) { <option [value]="p.id" [selected]="p.id === t.projet()">{{ p.titre }}</option> }</select></label>
          <label>{{ 'libelle.famille.champ.responsable' | texte }}<select name="membre" (change)="filtrer('membre', $any($event.target).value)"><option value="">{{ 'libelle.famille.filtre.tous' | texte }}</option>@for (m of foyer.membres(); track m.id) { <option [value]="m.id" [selected]="m.id === t.membre()">{{ m.nom }}</option> }</select></label>
          @if (t.projet() || t.membre() || t.texte()) { <button type="button" class="fam-lien" (click)="effacer()">{{ 'libelle.commun.effacer-les-filtres' | texte }}</button> }
        </ng-template>
        <section class="astra-card" aria-labelledby="fam-taches-titre">
          <div class="astra-card-head"><div><h2 id="fam-taches-titre">{{ 'libelle.navigation.ecrans.taches-par-statut' | texte }}</h2>
            <p class="fam-note">{{ 'libelle.famille.taches.reste' | texte: { nombre: d.restantes.length } }}@if (d.sansResponsable.length) { · {{ 'libelle.famille.taches.sans-responsable' | texte: { nombre: d.sansResponsable.length } }} }</p></div></div>
          @if (ajoutables().length) { <famille-tache-rapide [projets]="ajoutables()" [choisi]="t.projet()" /> }
          <famille-statuts titre="libelle.navigation.ecrans.taches-par-statut" liste="familleStatutJalon" [colonnes]="d.colonnes" [possibles]="possibles" (deplace)="gestes.avancerJalon($event.objet, $event.statut)">
            <ng-template let-x><famille-tache-carte [tache]="x" [projet]="{ id: x.projetId, titre: x.projet }" [lots]="lotsDe(x)" /></ng-template>
          </famille-statuts>
        </section>
      }
    </div>
  `,
})
export class FamilleTachesPage {
  protected readonly t = relaisTaches();
  protected readonly gestes = inject(GestesProjets);
  protected readonly foyer = inject(FamilleFoyer);
  private readonly ctx = inject(BpmPageContext);
  protected readonly possibles = statutsDeTache;
  /** Les projets où la personne peut noter une tâche : tous pour un parent, les siens pour les autres. */
  protected readonly ajoutables = computed(() => {
    const { gerer, contribuer } = this.foyer.droits();
    return (this.t.vue()?.projets ?? []).filter((p) => gerer || (contribuer && p.participe));
  });
  protected lotsDe(tache: JalonDeProjet) { return this.t.vue()?.projets.find((p) => p.id === tache.projetId)?.lots ?? []; }
  protected filtrer(cle: string, valeur: string): void { void this.ctx.setQuery({ [cle]: valeur || null }); }
  protected effacer(): void { void this.ctx.setQuery({ projet: null, membre: null, texte: null }); }
}
