import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleColonneBloc } from '../cadre/famille-colonne';
import { FamilleLecture } from '../composants/famille-lecture';
import { familleUrl } from '../famille-parcours';
import { FamilleCodePipe, FamilleFoyer, FamilleTextePipe, GestesFoyer, relaisReglages } from '../tampon';

/** Les réglages : le foyer, la répartition des charges, les postes et leurs plafonds. */
@Component({
  selector: 'famille-reglages-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, ShortDatePipe, FamilleCodePipe, FamilleTextePipe, FamilleColonneBloc, FamilleLecture],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="lectures.budget.vue()" (reprendre)="lectures.budget.rafraichir()" />
      @if (!foyer.droits().configurer) { <p class="fam-message" data-ton="info">{{ 'libelle.famille.reglages.lecture-seule' | texte }}</p> }
      @if (foyer.foyer(); as f) {
        <div class="fam-deux">
          <section class="astra-card" aria-labelledby="fam-foyer-titre">
            <div class="astra-card-head"><h2 id="fam-foyer-titre">{{ 'libelle.famille.reglages.foyer' | texte }}</h2>
              @if (foyer.droits().configurer) { <button type="button" class="btn btn-secondary" (click)="gestes.configurerFoyer()">{{ 'libelle.commun.modifier' | texte }}</button> }</div>
            <dl class="fam-paires">
              <div><dt>{{ 'libelle.site.calendar-settings-editor.nom' | texte }}</dt><dd>{{ f.nom }}</dd></div>
              <div><dt>{{ 'libelle.famille.reglages.premier-jour' | texte }}</dt><dd>{{ 'libelle.famille.reglages.le-jour' | texte: { jour: f.ancrage } }}</dd></div>
              <div><dt>{{ 'libelle.famille.champ.demarrage' | texte }}</dt><dd>{{ f.demarrage | shortDate }}</dd></div>
              <div><dt>{{ 'libelle.famille.reglages.monnaie' | texte }}</dt><dd>{{ f.devise }}</dd></div>
              <div><dt>{{ 'libelle.famille.champ.argent-de-poche-active' | texte }}</dt><dd>{{ (f.argentDePoche ? 'libelle.famille.reglages.oui' : 'libelle.famille.reglages.non') | texte }}</dd></div>
            </dl>
          </section>
          @if (lectures.membres.vue().donnees; as m) {
            <section class="astra-card" aria-labelledby="fam-cle-titre">
              <div class="astra-card-head"><h2 id="fam-cle-titre">{{ 'libelle.famille.reglages.cle' | texte }}</h2>
                @if (foyer.droits().configurer) { <button type="button" class="btn btn-secondary" (click)="gestes.configurerCle(m.parts, m.contributeurs)">{{ 'libelle.commun.modifier' | texte }}</button> }</div>
              <p><b>{{ f.cle | familleCode: 'familleCle' }}</b></p>
              <p class="fam-note">{{ 'libelle.famille.reglages.cle-aide' | texte }}</p>
              <ul class="fam-parts">@for (p of m.parts; track p.membreId + p.posteId) { @if (p.posteId === null) { <li>{{ 'libelle.famille.reglages.part' | texte: { nom: nomDe(p.membreId), part: p.part } }}</li> } }</ul>
            </section>
          }
        </div>
      }
      @if (foyer.droits().gerer) {
        <ng-template familleColonne="actions"><button type="button" class="btn btn-secondary" (click)="gestes.creerPoste()">{{ 'libelle.famille.geste.ajouter-un-poste' | texte }}</button><a class="btn btn-secondary" [routerLink]="plafonds">{{ 'libelle.famille.budget.vers-plafonds' | texte }}</a></ng-template>
      }
      @if (lectures.budget.vue().donnees; as d) {
        <section class="astra-card" aria-labelledby="fam-postes-titre">
          <div class="astra-card-head"><h2 id="fam-postes-titre">{{ 'libelle.famille.reglages.postes' | texte }}</h2>
            @if (foyer.droits().gerer) { <button type="button" class="btn btn-primary" (click)="gestes.creerPoste()">{{ 'libelle.famille.geste.ajouter-un-poste' | texte }}</button> }</div>
          <div class="fam-tableau"><table>
            <thead><tr><th scope="col">{{ 'libelle.famille.champ.poste' | texte }}</th><th scope="col">{{ 'libelle.famille.champ.groupe' | texte }}</th><th scope="col">{{ 'libelle.famille.champ.regle' | texte }}</th><th scope="col">{{ 'libelle.famille.champ.plafond' | texte }}</th><th scope="col"><span class="visually-hidden">{{ 'libelle.astra.droits.actions' | texte }}</span></th></tr></thead>
            <tbody>
              @for (p of d.postes; track p.id) {
                <tr [class.is-archive]="p.archive"><th scope="row">{{ p.nom }}@if (p.archive) { <small>{{ 'libelle.famille.reglages.archive' | texte }}</small> }</th><td>{{ p.groupe | familleTexte: 'groupe' }}</td>
                  <td>{{ p.sens === 'recette' ? '' : p.regle ? (p.regle | familleCode: 'familleCle') : ('libelle.famille.vide.cle-du-foyer' | texte) }}</td><td>{{ p.plafondCents === null ? ('libelle.bpm.charts.sans-plafond' | texte) : (p.plafondCents | cents) }}</td>
                  <td>
                    @if (foyer.droits().gerer) { <button type="button" class="fam-lien" (click)="gestes.modifierPoste(p)">{{ 'libelle.commun.modifier' | texte }}</button> }
                    @if (foyer.droits().configurer && p.sens === 'depense' && lectures.membres.vue().donnees; as m) { <button type="button" class="fam-lien" (click)="gestes.configurerCle(m.parts, m.contributeurs, p)">{{ 'libelle.famille.action.repartir' | texte }}</button> }
                  </td></tr>
              }
            </tbody>
          </table></div>
        </section>
      }
    </div>
  `,
})
export class FamilleReglagesPage {
  protected readonly lectures = relaisReglages();
  protected readonly gestes = inject(GestesFoyer);
  protected readonly foyer = inject(FamilleFoyer);
  protected readonly plafonds = familleUrl('plafonds');
  protected nomDe(id: string): string { return this.foyer.membres().find((m) => m.id === id)?.nom ?? ''; }
}
