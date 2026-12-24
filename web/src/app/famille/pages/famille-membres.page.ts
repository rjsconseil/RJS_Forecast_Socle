import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleComptes, FamilleEquilibre } from '../composants/famille-listes';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleCodePipe, FamilleFoyer, GestesFoyer, nomDuCycle, relaisMembres } from '../tampon';

/** Les membres du foyer : leur rôle, leur invitation, et qui a apporté quoi sur le cycle. */
@Component({
  selector: 'famille-membres-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleCodePipe, FamilleColonneBloc, FamilleComptes, FamilleEquilibre, FamilleLecture],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="relais.vue()" (reprendre)="relais.rafraichir()" />
      @if (relais.vue().donnees; as d) {
        @if (droits().configurer) { <ng-template familleColonne="principale"><button type="button" class="btn btn-primary" (click)="gestes.inviter()">{{ 'libelle.famille.geste.inviter-un-membre' | texte }}</button></ng-template> }
        <section class="astra-card" aria-labelledby="fam-membres-titre">
          <div class="astra-card-head"><h2 id="fam-membres-titre">{{ 'libelle.famille.membres.titre' | texte }}</h2></div>
          <ul class="fam-membres">
            @for (m of d.presents; track m.id) {
              <li>
                <span class="fam-pastille" aria-hidden="true">{{ m.nom.slice(0, 1) }}</span>
                <div><b>{{ m.nom }}</b><small>{{ m.role | familleCode: 'familleRole' }}@if (m.revenuMensuelCents !== null) { · {{ 'libelle.famille.membres.revenu' | texte: { montant: m.revenuMensuelCents } }} }</small></div>
                @if (m.codeInvitation) { <p class="fam-code">{{ 'libelle.famille.membres.code' | texte }} <code>{{ m.codeInvitation }}</code></p> }
                @else { <span class="fam-etat" [attr.data-ton]="m.statut === 'actif' ? 'succes' : 'attente'">{{ m.statut | familleCode: 'familleStatutMembre' }}</span> }
                @if (droits().configurer || m.moi) { <button type="button" class="fam-lien" (click)="gestes.modifierMembre(m)">{{ 'libelle.commun.modifier' | texte }}</button> }
                @if (droits().configurer && !m.moi) { <button type="button" class="fam-lien" (click)="gestes.retirerMembre(m)">{{ 'libelle.commun.retirer' | texte }}</button> }
              </li>
            }
          </ul>
          @if (d.partis.length) {
            <details class="fam-repli"><summary>{{ 'libelle.famille.membres.partis' | texte: { nombre: d.partis.length } }}</summary>
              <ul class="fam-membres">@for (m of d.partis; track m.id) { <li><div><b>{{ m.nom }}</b></div>@if (droits().configurer) { <button type="button" class="fam-lien" (click)="gestes.reinviter(m)">{{ 'libelle.famille.action.reinviter' | texte }}</button> }</li> }</ul></details>
          }
        </section>
        @if (d.comptes.length) {
          <section class="astra-card" aria-labelledby="fam-comptes-titre">
            <h2 id="fam-comptes-titre">{{ 'libelle.famille.membres.comptes' | texte: { cycle: nom(d.cycle) } }}</h2>
            <p class="fam-note">{{ 'libelle.famille.membres.comptes-aide' | texte }}</p>
            <famille-comptes [comptes]="d.comptes" />
          </section>
          <section class="astra-card" aria-labelledby="fam-doit-titre"><h2 id="fam-doit-titre">{{ 'libelle.famille.cockpit.equilibre' | texte }}</h2><famille-equilibre [equilibre]="d.equilibre" /></section>
        }
      }
    </div>
  `,
})
export class FamilleMembresPage {
  protected readonly relais = relaisMembres();
  protected readonly gestes = inject(GestesFoyer);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly nom = nomDuCycle;
}
