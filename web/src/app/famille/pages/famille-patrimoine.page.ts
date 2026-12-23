import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleCodePipe, FamilleFoyer, GestesEpargne, jourLocal, moisDuCycle, relaisPatrimoine } from '../tampon';

/** Le patrimoine du foyer : ce qui est placé, ce qui est réservé, ce qui reste libre, et chaque écriture. */
@Component({
  selector: 'famille-patrimoine-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, ShortDatePipe, FamilleCodePipe, FamilleLecture],
  template: `
    <div class="astra-page fam-page">
      <famille-lecture [vue]="relais.vue()" (reprendre)="relais.rafraichir()" />
      @if (relais.vue().donnees; as d) {
        <section class="astra-card" aria-labelledby="fam-stock-titre">
          <div class="astra-card-head"><h2 id="fam-stock-titre">{{ 'libelle.famille.patrimoine.titre' | texte }}</h2>
            @if (droits().gerer) {
              <div class="fam-outils"><button type="button" class="btn btn-secondary" (click)="gestes.simuler(d)">{{ 'libelle.famille.geste.simuler' | texte }}</button>
                <button type="button" class="btn btn-primary" (click)="gestes.mouvementer(d, jour)">{{ 'libelle.famille.geste.mouvement-d-epargne' | texte }}</button></div>
            }</div>
          @if (d.courant; as p) {
            <dl class="fam-chiffres">
              <div><dt>{{ 'libelle.famille.patrimoine.stock' | texte }}</dt><dd>{{ p.stockCents | cents }}</dd></div>
              <div><dt>{{ 'libelle.famille.patrimoine.affecte' | texte }}</dt><dd>{{ p.affecteCents | cents }}</dd></div>
              <div><dt>{{ 'libelle.famille.patrimoine.reserve' | texte }}</dt><dd>{{ p.reserveCents | cents }}</dd></div>
              <div class="fam-chiffre-fort"><dt>{{ 'libelle.famille.patrimoine.libre' | texte }}</dt><dd [attr.data-ton]="p.libreCents < 0 ? 'danger' : 'succes'">{{ p.libreCents | cents }}</dd></div>
            </dl>
          } @else { <p class="fam-message" data-ton="info">{{ 'libelle.famille.patrimoine.reserve-aux-parents' | texte }}</p> }
        </section>
        @if (d.projets.length) {
          <section class="astra-card" aria-labelledby="fam-reserves-titre"><h2 id="fam-reserves-titre">{{ 'libelle.famille.patrimoine.projets' | texte }}</h2>
            <ul class="fam-series">@for (p of d.projets; track p.id) { <li><div><b>{{ p.titre }}</b><small>{{ 'libelle.famille.patrimoine.deja-regle' | texte: { montant: p.reglePatrimoineCents } }}</small></div><strong>{{ p.restePatrimoineCents | cents }}</strong></li> }</ul></section>
        }
        @if (d.historique.length) {
          <section class="astra-card" aria-labelledby="fam-evolution-titre"><h2 id="fam-evolution-titre">{{ 'libelle.famille.patrimoine.evolution' | texte }}</h2>
            <div class="fam-tableau"><table><thead><tr><th scope="col">{{ 'libelle.bpm.posting-impact.axe-cycle' | texte }}</th><th scope="col">{{ 'libelle.famille.patrimoine.variation' | texte }}</th><th scope="col">{{ 'libelle.famille.patrimoine.stock' | texte }}</th></tr></thead>
              <tbody>@for (h of d.historique; track h.id) { <tr><th scope="row">{{ mois(h.id) }}</th><td>{{ h.variationCents | cents }}</td><td>{{ h.stockCents | cents }}</td></tr> }</tbody></table></div></section>
        }
        @if (d.ecritures.length) {
          <section class="astra-card" aria-labelledby="fam-ecritures-titre"><h2 id="fam-ecritures-titre">{{ 'libelle.famille.patrimoine.ecritures' | texte }}</h2>
            <ul class="fam-series">@for (e of d.ecritures; track e.id) { <li><div><b>{{ e.origine === 'cloture' ? (e.origine | familleCode: 'familleOrigine') : e.libelle }}</b><small>{{ e.jour | shortDate }} · {{ e.origine | familleCode: 'familleOrigine' }}@if (e.objectif) { · {{ e.objectif }} }</small></div><strong>{{ e.montantCents | cents }}</strong></li> }</ul></section>
        }
      }
    </div>
  `,
})
export class FamillePatrimoinePage {
  protected readonly relais = relaisPatrimoine();
  protected readonly gestes = inject(GestesEpargne);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly jour = jourLocal();
  protected readonly mois = moisDuCycle;
}
