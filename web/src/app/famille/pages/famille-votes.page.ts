import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleCompteurs } from '../composants/famille-compteurs';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamillePriorite } from '../composants/famille-priorite';
import { FamilleSujets, TITRES_DES_VOTES } from '../composants/famille-sujets';
import { FamilleVide } from '../composants/famille-vide';
import { FamilleFoyer, GestesDecisions, relaisVotes } from '../tampon';

/** Toutes les questions posées à la famille, tous projets confondus : celles qui m'attendent, celles à décider, et ce qu'on a déjà décidé. */
@Component({
  selector: 'famille-votes-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleColonneBloc, FamilleCompteurs, FamilleLecture, FamillePriorite, FamilleSujets, FamilleVide],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="v.relais.vue()" (reprendre)="v.relais.rafraichir()" />
      @if (v.vue(); as d) {
        @let suite = prochain();
        @if (suite) { <ng-template familleColonne="etat"><span>{{ 'libelle.famille.votes.attendus' | texte: { nombre: attendus().length } }}</span></ng-template> }
        @if (suite) { <ng-template familleColonne="principale"><button type="button" class="btn btn-primary fam-suite" (click)="montrer(suite.sujet.id)"><span>{{ suite.verbe }} · {{ suite.sujet.titre }}</span><i data-astra-icon="continuer" aria-hidden="true"></i></button></ng-template> }
        @else if (peutOuvrir()) { <ng-template familleColonne="principale"><button type="button" class="btn btn-primary" (click)="decisions.ouvrirVote()">{{ 'libelle.famille.geste.ouvrir-un-vote' | texte }}</button></ng-template> }
        <ng-template familleColonne="priorite">
          @if (suite) { <famille-priorite ton="attente" [titre]="suite.sujet.titre" [detail]="suite.detail" [action]="suite.verbe" (agir)="montrer(suite.sujet.id)" /> }
          @else { <famille-priorite ton="succes" [titre]="'libelle.famille.votes.a-jour' | texte" /> }
        </ng-template>
        @if (suite && peutOuvrir()) { <ng-template familleColonne="actions"><button type="button" class="btn btn-secondary" (click)="decisions.ouvrirVote()">{{ 'libelle.famille.geste.ouvrir-un-vote' | texte }}</button></ng-template> }
        @if (d.nombre) {
          <ng-template familleColonne="affiner">
            <label>{{ 'libelle.commun.projet' | texte }}<select name="projet" (change)="filtrer('projet', $any($event.target).value)"><option value="">{{ 'libelle.projets.flux.tous-les-projets' | texte }}</option>@for (p of d.projets; track p.id) { <option [value]="p.id" [selected]="p.id === v.projet()">{{ p.titre }}</option> }</select></label>
            @if (v.projet() || v.etat()) { <button type="button" class="fam-lien" (click)="effacer()">{{ 'libelle.commun.effacer-les-filtres' | texte }}</button> }
          </ng-template>
          <famille-compteurs [compteurs]="compteurs()" [choisi]="v.etat()" [label]="'libelle.famille.votes.compteurs' | texte" (choisir)="filtrer('etat', $event)" />
        }
        @if (d.votes.length) { <famille-sujets [votes]="d.votes" [groupe]="v.etat()" [vise]="v.sujet()" /> }
        @else {
          <famille-vide icone="votes" [titre]="'libelle.famille.vide.aucun-vote-ouvert'" [texte]="'libelle.famille.vote.aide'">@if (peutOuvrir()) { <button type="button" class="btn btn-primary" (click)="decisions.ouvrirVote()">{{ 'libelle.famille.geste.ouvrir-un-vote' | texte }}</button> }</famille-vide>
        }
      }
    </div>
  `,
})
export class FamilleVotesPage {
  protected readonly v = relaisVotes();
  protected readonly decisions = inject(GestesDecisions);
  private readonly foyer = inject(FamilleFoyer);
  private readonly ctx = inject(TamponContextePage);
  /** Ouvrir un vote : dans tous les projets pour un parent, dans les siens pour les autres. */
  protected readonly peutOuvrir = computed(() => { const { gerer, contribuer } = this.foyer.droits(); return !!this.v.vue()?.projets.some((p) => gerer || (contribuer && p.participe)); });
  private readonly du = (cle: string) => this.v.vue()?.groupes.find((g) => g.cle === cle)?.votes ?? [];
  protected readonly attendus = computed(() => this.du('a_toi'));
  protected readonly compteurs = computed(() => (this.v.vue()?.groupes ?? []).filter((g) => g.cle !== 'a_decider' || this.foyer.droits().gerer)
    .map((g) => ({ cle: g.cle, libelle: texteDuSite(TITRES_DES_VOTES[g.cle]), nombre: g.votes.length, ton: ['a_toi', 'a_decider'].includes(g.cle) ? 'attente' as const : undefined })));
  /** Ce que la famille attend de moi d'abord : mon vote, sinon la décision d'un parent. */
  protected readonly prochain = computed(() => {
    const [vote] = this.attendus(), [decision] = this.du('a_decider');
    if (vote) { const { sujet } = vote; return { sujet, verbe: texteDuSite('libelle.famille.vote.voter'), detail: sujet.dateLimite ? texteDuSite('libelle.famille.action.vote-avant', { date: sujet.dateLimite }) : texteDuSite('libelle.famille.cockpit.vote-attendu') }; }
    return decision ? { sujet: decision.sujet, verbe: texteDuSite('libelle.famille.action.decider'), detail: texteDuSite('libelle.famille.action.decider-detail') } : null;
  });
  protected filtrer(cle: string, valeur: string | null): void { void this.ctx.setQuery({ [cle]: valeur || null, sujet: null }); }
  protected effacer(): void { void this.ctx.setQuery({ projet: null, etat: null }); }
  protected montrer(id: string): void { void this.ctx.setQuery({ sujet: id, etat: null }); }
}
