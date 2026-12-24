import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleCodePipe, FamilleFoyer, GestesProjets, type ProjetVue } from '../tampon';
import { FamilleSection } from './famille-section';
import { FamilleVisage } from './famille-visage';

/**
 * Demander plus que l'enveloppe : qui demande, pourquoi, et ce que l'accord change. Un parent répond ici ; chaque réponse reste
 * lisible. Les montants n'apparaissent qu'à qui voit le budget complet ; sinon, chacun ne relit que celui de sa demande.
 */
@Component({
  selector: 'famille-projet-depassements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, ShortDatePipe, FamilleCodePipe, FamilleSection, FamilleVisage],
  template: `
    @let d = vue();
    @let p = d.projet;
    @let montants = droits().voirBudget;
    <famille-section [titre]="'libelle.famille.projet.depassements'" icone="reglements" [nombre]="d.demandes.length || null">
      <div actions>@if (d.actif && droits().contribuer) { <button type="button" class="btn btn-secondary" (click)="gestes.demanderDepassement(p)">{{ 'libelle.famille.geste.demander-un-depassement' | texte }}</button> }</div>
      @for (x of d.demandes; track x.id) {
        <article class="fam-demande">
          <div class="fam-demande-tete"><famille-visage [membre]="x.demandeurId" [sinon]="x.demandeur" taille="moyen" /><div><b>{{ x.motif }}</b><small>{{ (x.montantCents !== null ? 'libelle.famille.depassement.demande-montant' : 'libelle.famille.projet.demande-de') | texte: { nom: x.demandeur ?? '', montant: x.montantCents ?? 0 } }}</small></div></div>
          @if (montants) {
            <dl class="fam-paires">
              <div><dt>{{ 'libelle.famille.resume.enveloppe-actuelle' | texte }}</dt><dd>{{ p.chiffres.enveloppeCents | cents }}</dd></div>
              <div><dt>{{ (d.demandes.length > 1 ? 'libelle.famille.depassement.enveloppe-si-tout' : 'libelle.famille.depassement.enveloppe-si') | texte }}</dt><dd>{{ p.chiffres.enveloppeSiAccordCents | cents }}</dd></div>
              <div><dt>{{ 'libelle.famille.depassement.reste-si' | texte }}</dt><dd [attr.data-ton]="(p.chiffres.disponibleSiAccordCents ?? 0) < 0 ? 'danger' : 'succes'">{{ p.chiffres.disponibleSiAccordCents | cents }}</dd></div>
            </dl>
          }
          @if (droits().gerer) {
            <div class="fam-outils"><button type="button" class="btn btn-primary" (click)="gestes.deciderDepassement(x, true, p)">{{ 'libelle.famille.action.accorder' | texte }}</button><button type="button" class="btn btn-secondary" (click)="gestes.deciderDepassement(x, false, p)">{{ 'libelle.famille.action.refuser' | texte }}</button></div>
          } @else { <p class="fam-note">{{ 'libelle.famille.depassement.attente' | texte }}</p> }
        </article>
      }
      @if (d.decidees.length) {
        <ul class="fam-series">
          @for (x of d.decidees; track x.id) {
            <li><famille-visage [membre]="x.demandeurId" [sinon]="x.demandeur" /><div><b>{{ x.motif }}</b><small>@if (x.decideur) { {{ 'libelle.famille.depassement.reponse-de' | texte: { statut: x.statut | familleCode: 'familleStatutDepassement', nom: x.decideur } }} } @else { {{ x.statut | familleCode: 'familleStatutDepassement' }} }@if (x.decideLe) { · {{ x.decideLe | shortDate }} }@if (x.reponse) { · {{ x.reponse }} }</small></div>
              @if (x.montantCents !== null) { <strong>{{ x.montantCents | cents }}</strong> }</li>
          }
        </ul>
      }
      @if (!d.depassements.length) { <p class="fam-note">{{ 'libelle.famille.depassement.aucun' | texte }}</p> }
    </famille-section>
  `,
})
export class FamilleProjetDepassements {
  readonly vue = input.required<ProjetVue>();
  protected readonly gestes = inject(GestesProjets);
  protected readonly droits = inject(FamilleFoyer).droits;
}
