import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe, PercentPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleCodePipe, FamilleFoyer, GestesEpargne, jourLocal, relaisPatrimoine } from '../tampon';

/** Les objectifs d'épargne : ce qui est placé, ce qu'il reste et l'effort par mois pour tenir la date. */
@Component({
  selector: 'famille-objectifs-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, PercentPipe, ShortDatePipe, FamilleCodePipe, FamilleColonneBloc, FamilleLecture],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="relais.vue()" (reprendre)="relais.rafraichir()" />
      @if (relais.vue().donnees; as d) {
        @if (droits().gerer) {
          <ng-template familleColonne="principale"><button type="button" class="btn btn-primary" (click)="gestes.creerObjectif(d)">{{ 'libelle.famille.geste.creer-un-objectif' | texte }}</button></ng-template>
          <ng-template familleColonne="actions"><button type="button" class="btn btn-secondary" (click)="gestes.simuler(d)">{{ 'libelle.famille.geste.simuler' | texte }}</button><button type="button" class="btn btn-secondary" (click)="gestes.mouvementer(d, jour)">{{ 'libelle.famille.geste.mouvement-d-epargne' | texte }}</button></ng-template>
        }
        <div class="fam-cartes">
          @for (o of d.objectifs; track o.id) {
            <article class="astra-card">
              <div class="astra-card-head"><h2>{{ o.nom }}</h2><span class="fam-etat" [attr.data-ton]="o.statut === 'atteint' ? 'succes' : 'neutre'">{{ o.statut | familleCode: 'familleStatutObjectif' }}</span></div>
              <p class="fam-objectif"><strong>{{ o.chiffres.placeCents | cents }}</strong><span>{{ 'libelle.famille.budget.sur-plafond' | texte: { montant: o.cibleCents } }}</span><b>{{ o.chiffres.avancement | pct }}</b></p>
              <progress class="fam-jauge" [value]="o.chiffres.placeCents" [max]="o.cibleCents" [attr.aria-label]="'libelle.commun.avancement' | texte"></progress>
              <dl class="fam-paires">
                <div><dt>{{ 'libelle.famille.objectif.reste' | texte }}</dt><dd>{{ o.chiffres.resteCents | cents }}</dd></div>
                @if (o.echeance) { <div><dt>{{ 'libelle.famille.champ.echeance' | texte }}</dt><dd [attr.data-ton]="o.chiffres.delaiPasse ? 'danger' : null">{{ o.echeance | shortDate }}</dd></div> }
                @if (o.chiffres.effortMensuelCents !== null) { <div><dt>{{ 'libelle.famille.objectif.effort' | texte }}</dt><dd>{{ o.chiffres.effortMensuelCents | cents }}</dd></div> }
                @if (o.projet) { <div><dt>{{ 'libelle.commun.projet' | texte }}</dt><dd>{{ o.projet }}</dd></div> }
              </dl>
              @if (droits().gerer) { <div class="fam-geste-actions"><button type="button" class="fam-lien" (click)="gestes.modifierObjectif(o, d)">{{ 'libelle.commun.modifier' | texte }}</button>@if (o.statut === 'actif') { <button type="button" class="btn btn-secondary" (click)="gestes.mouvementer(d, jour, { objectifId: o.id })">{{ 'libelle.famille.action.epargner' | texte }}</button> }</div> }
            </article>
          } @empty { <p class="fam-vide astra-card">{{ 'libelle.famille.vide.aucun-objectif' | texte }}</p> }
        </div>
      }
    </div>
  `,
})
export class FamilleObjectifsPage {
  protected readonly relais = relaisPatrimoine();
  protected readonly gestes = inject(GestesEpargne);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly jour = jourLocal();
}
