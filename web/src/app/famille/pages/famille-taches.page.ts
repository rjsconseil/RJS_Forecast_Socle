import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PercentPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamillePriorite } from '../composants/famille-priorite';
import { FamilleTaches } from '../composants/famille-taches';
import { FamilleVide } from '../composants/famille-vide';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer, GestesDecisions, GestesProjets, prioritesDesTaches, relaisTaches, type AxeDeTaches, type ProjetDeLaTache, type TacheVue } from '../tampon';

const SANS_PROJET: ProjetDeLaTache = { lots: [], participantIds: [] };

/** Les tâches de tous les projets : ce qui est à faire, pour quand et par qui. On les range comme on veut, on les coche d'un geste. */
@Component({
  selector: 'famille-taches-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, PercentPipe, FamilleColonneBloc, FamilleLecture, FamillePriorite, FamilleTaches, FamilleVide],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="t.relais.vue()" (reprendre)="t.relais.rafraichir()" />
      @if (t.vue(); as d) {
        @if (d.ensemble; as e) { <ng-template familleColonne="etat"><span>{{ 'libelle.famille.taches.reste' | texte: { nombre: e.ouvertes } }}</span><b>{{ e.avancement | pct }}</b></ng-template> }
        @if (urgente(); as a) { <ng-template familleColonne="principale"><a class="btn btn-primary fam-suite" [routerLink]="a.lien" [queryParams]="a.requete" [attr.title]="a.detail"><span>{{ a.titre }}</span><i data-astra-icon="continuer" aria-hidden="true"></i></a></ng-template> }
        @else if (ajoutables().length) { <ng-template familleColonne="principale"><button type="button" class="btn btn-primary" (click)="ajouter()">{{ 'libelle.famille.geste.ajouter-une-tache' | texte }}</button></ng-template> }
        <ng-template familleColonne="priorite"><div class="fam-priorites">
          @for (a of priorites(); track a.cle) { <famille-priorite [ton]="a.ton" [titre]="a.titre" [detail]="a.detail" [lien]="a.lien" [requete]="a.requete" /> }
          @empty { <famille-priorite ton="succes" [titre]="'libelle.famille.taches.rien-ne-presse' | texte" [detail]="'libelle.famille.taches.reste' | texte: { nombre: d.ensemble?.ouvertes ?? 0 }" /> }
        </div></ng-template>
        @if (ajoutables().length) {
          <ng-template familleColonne="actions">
            @if (urgente()) { <button type="button" class="btn btn-secondary" (click)="ajouter()">{{ 'libelle.famille.geste.ajouter-une-tache' | texte }}</button> }
            <button type="button" class="btn btn-secondary" (click)="decisions.ouvrirVote()">{{ 'libelle.famille.geste.ouvrir-un-vote' | texte }}</button>
          </ng-template>
        }
        @if (d.nombre) {
          <ng-template familleColonne="affiner">
            <label>{{ 'libelle.commun.rechercher' | texte }}<input type="search" name="texte" [value]="t.texte()" (change)="filtrer('texte', $any($event.target).value)" /></label>
            <label>{{ 'libelle.commun.projet' | texte }}<select name="projet" (change)="filtrer('projet', $any($event.target).value)"><option value="">{{ 'libelle.projets.flux.tous-les-projets' | texte }}</option>@for (p of d.projets; track p.id) { <option [value]="p.id" [selected]="p.id === t.projet()">{{ p.titre }}</option> }</select></label>
            @if (t.reduite()) { <button type="button" class="fam-lien" (click)="effacer()">{{ 'libelle.commun.effacer-les-filtres' | texte }}</button> }
          </ng-template>
        }
        @if (d.projets.length) {
          <famille-taches [taches]="d.taches" [groupes]="d.groupes" [axes]="axes" [titres]="titres" [projets]="projetsMontres()" [projet]="t.projet()" [personnes]="personnes()" [projetDe]="projetDe" [ajouter]="ajoutables().length > 0" [reduite]="t.reduite()" />
        } @else {
          <famille-vide icone="projets" [titre]="'libelle.famille.vide.aucun-projet-ouvert'" [texte]="'libelle.famille.taches.sans-projet'"><a class="btn btn-primary" [routerLink]="projets">{{ 'libelle.famille.action.voir-tous-les-projets' | texte }}</a></famille-vide>
        }
      }
    </div>
  `,
})
export class FamilleTachesPage {
  protected readonly t = relaisTaches();
  protected readonly gestes = inject(GestesProjets);
  protected readonly decisions = inject(GestesDecisions);
  private readonly foyer = inject(FamilleFoyer);
  private readonly ctx = inject(TamponContextePage);
  protected readonly projets = familleUrl('projets');
  protected readonly axes: readonly AxeDeTaches[] = ['statut', 'echeance', 'personne', 'projet'];
  protected readonly titres: Record<AxeDeTaches, string> = {
    statut: 'libelle.navigation.ecrans.taches-par-statut', echeance: 'libelle.famille.taches.par-echeance', personne: 'libelle.famille.taches.par-personne', projet: 'libelle.famille.taches.par-projet', lot: 'libelle.navigation.ecrans.taches-par-statut',
  };
  /** Les projets où la personne peut noter une tâche : tous pour un parent, les siens pour les autres. */
  protected readonly ajoutables = computed(() => {
    const { gerer, contribuer } = this.foyer.droits();
    return (this.t.vue()?.projets ?? []).filter((p) => gerer || (contribuer && p.participe));
  });
  protected readonly projetsMontres = computed(() => (this.t.vue()?.projets ?? []).filter((p) => !this.t.projet() || p.id === this.t.projet()));
  protected readonly personnes = computed(() => { const presents = new Set(this.projetsMontres().flatMap((p) => p.participantIds)); return this.foyer.membres().map((m) => m.id).filter((id) => presents.has(id)); });
  protected readonly priorites = computed(() => prioritesDesTaches(this.t.vue()?.taches ?? [], this.foyer.moi()?.id, this.foyer.droits().gerer).slice(0, 3));
  /** Ce qui m'attend, moi : le bouton du titre le montre. Les tâches des autres restent dans la priorité. */
  protected readonly urgente = computed(() => this.priorites().find((a) => ['retard', 'aujourdhui'].includes(a.cle)) ?? null);
  protected readonly projetDe = (tache: TacheVue): ProjetDeLaTache => this.t.vue()?.projets.find((p) => p.id === tache.projetId) ?? SANS_PROJET;
  protected ajouter(): void { void this.gestes.ajouterTache(this.t.projet() || undefined); }
  protected filtrer(cle: string, valeur: string): void { void this.ctx.setQuery({ [cle]: valeur || null }); }
  protected effacer(): void { void this.ctx.setQuery({ projet: null, texte: null }); }
}
