import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CentsPipe, SignedCentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import type { ActifFamille, DetailActifsFamille } from '../tampon';
import { FamilleSection } from './famille-section';

/**
 * Liquidités et actifs patrimoniaux du foyer (Évolution A — Présentation pure).
 * Affiché uniquement lorsque `patrimoine.actifsActifs` est activé pour Budget Famille dans `/admin/Patrimoine`.
 */
@Component({
  selector: 'famille-epargne-actifs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, SignedCentsPipe, FamilleSection],
  template: `
    @let d = detail();
    <famille-section [titre]="'libelle.famille.actifs.titre'" icone="patrimoine" data-famille-actifs>
      @if (gerer()) {
        <button actions type="button" class="btn btn-secondary fam-petit" (click)="ajouter.emit()">
          {{ 'libelle.patrimoine.actifs.ajouter' | texte }}
        </button>
      }
      <dl class="fam-options-foyer">
        <div><dt>{{ 'libelle.patrimoine.situation.liquidites' | texte }}</dt><dd>{{ d.liquiditesCents | cents }}</dd></div>
        <div><dt>{{ 'libelle.patrimoine.situation.valeur-actifs' | texte }}</dt><dd>{{ d.actifsValeurActuelleCents | cents }}</dd></div>
        <div><dt>{{ 'libelle.famille.actifs.ecart' | texte }}</dt><dd>{{ d.actifsEcartValeurCents | signedCents }}</dd></div>
        <div><dt>{{ 'libelle.famille.actifs.patrimoine-total' | texte }}</dt><dd><strong>{{ d.patrimoineTotalCents | cents }}</strong></dd></div>
      </dl>
      @if (actifs().length) {
        <div class="fam-tableau">
          <table>
            <thead>
              <tr>
                <th scope="col">{{ 'libelle.famille.actifs.col-nom' | texte }}</th>
                <th scope="col">{{ 'libelle.famille.actifs.col-type' | texte }}</th>
                <th scope="col">{{ 'libelle.famille.actifs.col-acquisition' | texte }}</th>
                <th scope="col">{{ 'libelle.famille.actifs.col-valeur' | texte }}</th>
                <th scope="col">{{ 'libelle.bpm.act-simulation.ecart' | texte }}</th>
                @if (gerer()) { <th scope="col">{{ 'libelle.astra.droits.actions' | texte }}</th> }
              </tr>
            </thead>
            <tbody>
              @for (a of actifs(); track a.id) {
                <tr [attr.data-actif]="a.id">
                  <th scope="row">{{ a.label }}@if (a.status === 'disposed') { <small>{{ 'libelle.famille.actifs.cede' | texte }}</small> }</th>
                  <td>{{ 'libelle.famille.actifs.type-taux' | texte: { type: a.assetTypeLabel, taux: a.effectiveAnnualRatePct } }}</td>
                  <td>{{ a.acquisitionValueCents | cents }}</td>
                  <td>{{ (a.status === 'disposed' ? a.disposalValueCents : a.currentValueCents) | cents }}</td>
                  <td>{{ a.valueDeltaCents | signedCents }}</td>
                  @if (gerer()) {
                    <td>
                      <span class="fam-groupe-gestes">
                        @if (a.status !== 'disposed') {
                          <button type="button" class="fam-lien" (click)="reevaluer.emit(a)">{{ 'libelle.patrimoine.actifs.reevaluer' | texte }}</button>
                          <button type="button" class="fam-lien" (click)="modifier.emit(a)">{{ 'libelle.commun.modifier' | texte }}</button>
                          <button type="button" class="fam-lien" (click)="ceder.emit(a)">{{ 'libelle.patrimoine.actifs.ceder' | texte }}</button>
                        } @else {
                          <button type="button" class="fam-lien" (click)="modifier.emit(a)">{{ 'libelle.commun.modifier' | texte }}</button>
                        }
                      </span>
                    </td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="fam-note">{{ 'libelle.famille.actifs.aucun' | texte }}</p>
      }
    </famille-section>
  `,
})
export class FamilleEpargneActifs {
  readonly detail = input.required<DetailActifsFamille>();
  readonly gerer = input(false);
  readonly ajouter = output<void>();
  readonly modifier = output<ActifFamille>();
  readonly reevaluer = output<ActifFamille>();
  readonly ceder = output<ActifFamille>();
  protected readonly actifs = computed(() => this.detail().assets ?? []);
}
