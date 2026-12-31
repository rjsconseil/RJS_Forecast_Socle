import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatNumber } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleEpargneActifs } from '../composants/famille-epargne-actifs';
import { FamilleEpargneChiffres } from '../composants/famille-epargne-chiffres';
import { FamilleEpargneEvolution } from '../composants/famille-epargne-evolution';
import { FamilleEpargneMouvements } from '../composants/famille-epargne-mouvements';
import { FamilleEpargneProchain } from '../composants/famille-epargne-prochain';
import { FamilleEpargneReperes } from '../composants/famille-epargne-reperes';
import { FamilleEpargneUsages } from '../composants/famille-epargne-usages';
import { FamillePriorite } from '../composants/famille-priorite';
import { FamilleReserve } from '../composants/famille-reserve';
import { FamilleVide } from '../composants/famille-vide';
import { familleUrl } from '../famille-parcours';
import { FamilleFoyer, GestesEpargne, invitationAClore, jourLocal, objectifQuiPresse, prioriteDuPatrimoine, relaisPatrimoine } from '../tampon';

/** L'épargne de la famille : combien il y a, à quoi elle sert, de quoi voir venir, et tout ce qui y entre ou en sort. */
@Component({
  selector: 'famille-patrimoine-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, TextePipe, FamilleColonneBloc, FamilleEpargneActifs, FamilleEpargneChiffres, FamilleEpargneEvolution, FamilleEpargneMouvements, FamilleEpargneProchain, FamilleEpargneReperes, FamilleEpargneUsages, FamillePriorite,
    FamilleReserve, FamilleVide,
  ],
  template: `
    <div class="astra-page fam-page">
      <famille-reserve [vue]="relais.vue()" (reprendre)="relais.rafraichir()" />
      @if (relais.vue().donnees; as d) {
        @let vide = !d.mouvements.length && !d.courant?.stockCents;
        <ng-template familleColonne="priorite">@let p = priorite(d);<famille-priorite [ton]="p.ton" [titre]="p.titre" [detail]="p.detail" [lien]="p.lien" [requete]="p.requete" [action]="droits().gerer ? p.action : null" (agir)="gestes.creerObjectif(d)" /></ng-template>
        @if (d.suivi.moisCouverts !== null) { <ng-template familleColonne="etat"><span><b>{{ nombre(d.suivi.moisCouverts) }}</b> {{ 'libelle.famille.patrimoine.etat' | texte }}</span></ng-template> }
        @if (droits().gerer) {
          <ng-template familleColonne="principale">
            @if (d.aClore; as c) { <a class="btn btn-primary fam-bouton-nomme" [routerLink]="cloture" [queryParams]="{ cycle: c.cle }">{{ inviter(c) }}</a> }
            @else if (enRetard(); as o) { <button type="button" class="btn btn-primary fam-bouton-nomme" (click)="gestes.epargnerPour(o, d, jour)">{{ 'libelle.famille.objectif.mettre-de-cote-pour' | texte: { nom: o.nom } }}</button> }
            @else { <button type="button" class="btn btn-primary" (click)="gestes.mouvementer(d, jour)">{{ 'libelle.famille.geste.mouvement-d-epargne' | texte }}</button> }
          </ng-template>
          <ng-template familleColonne="actions">
            @if (d.aClore || enRetard()) { <button type="button" class="btn btn-secondary" (click)="gestes.mouvementer(d, jour)">{{ 'libelle.famille.geste.mouvement-d-epargne' | texte }}</button> }
            <button type="button" class="btn btn-secondary" (click)="gestes.simuler(d)">{{ 'libelle.famille.geste.simuler' | texte }}</button>
            <button type="button" class="btn btn-secondary" (click)="gestes.creerObjectif(d)">{{ 'libelle.famille.geste.creer-un-objectif' | texte }}</button>
          </ng-template>
        }
        @if (vide && !d.detailActifs) {
          <famille-vide icone="patrimoine" [titre]="'libelle.famille.patrimoine.vide.titre'" [texte]="'libelle.famille.patrimoine.vide.aide'">
            @if (droits().gerer) { <button type="button" class="btn btn-primary" (click)="gestes.mouvementer(d, jour, { source: 'depart' })">{{ 'libelle.famille.patrimoine.vide.commencer' | texte }}</button> }
          </famille-vide>
        } @else {
          @if (!vide) {
            <famille-epargne-chiffres [lecture]="d" />
            <div class="fam-deux"><famille-epargne-usages [lecture]="d" /><div class="fam-pile"><famille-epargne-reperes [lecture]="d" /><famille-epargne-prochain [lecture]="d" /></div></div>
            @if (d.historique.length > 1) { <famille-epargne-evolution [etapes]="d.historique" /> }
          }
          @if (d.detailActifs; as actifs) {
            <famille-epargne-actifs
              [detail]="actifs"
              [gerer]="droits().gerer"
              (ajouter)="gestes.creerActif(actifs, jour)"
              (modifier)="gestes.modifierActif($event, actifs)"
              (reevaluer)="gestes.reevaluerActif($event, jour)"
              (ceder)="gestes.cederActif($event, jour)"
            />
          }
          @if (d.mouvements.length) {
            <famille-epargne-mouvements [mouvements]="d.mouvements" [objectifs]="d.objectifs">
              @if (droits().gerer) { <div actions><button type="button" class="btn btn-secondary fam-petit" (click)="gestes.mouvementer(d, jour)">{{ 'libelle.famille.geste.mouvement-d-epargne' | texte }}</button></div> }
            </famille-epargne-mouvements>
          }
        }
      }
    </div>
  `,
})
export class FamillePatrimoinePage {
  protected readonly relais = relaisPatrimoine();
  protected readonly gestes = inject(GestesEpargne);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected get jour(): string { return jourLocal(); }
  protected readonly cloture = familleUrl('cloture');
  protected readonly inviter = invitationAClore;
  protected readonly priorite = prioriteDuPatrimoine;
  /** L'objectif en retard, s'il y en a un : le bouton du titre propose alors de mettre de côté pour lui. */
  protected readonly enRetard = computed(() => {
    const presse = objectifQuiPresse(this.relais.vue().donnees?.objectifs ?? []);
    return presse?.suivi.etat === 'en_retard' ? presse : null;
  });
  protected nombre(mois: number): string { return formatNumber(mois, 1, 0); }
}
