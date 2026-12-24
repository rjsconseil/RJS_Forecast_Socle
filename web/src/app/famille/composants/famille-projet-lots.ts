import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleFoyer, GestesProjets, partsDuLot, type ProjetVue } from '../tampon';
import { FamilleRepartition } from './famille-repartition';
import { FamilleSection } from './famille-section';
import { FamilleVide } from './famille-vide';

/** Les lots d'un projet : ce qu'on a prévu pour chacun, ce qui est engagé, réglé, et l'écart. Le total est celui du projet entier. */
@Component({
  selector: 'famille-projet-lots',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, FamilleRepartition, FamilleSection, FamilleVide],
  template: `
    @let d = vue();
    @let c = d.projet.chiffres;
    @let peut = droits().gerer && d.actif;
    <famille-section [titre]="'libelle.famille.projet.lots'" icone="plafonds" [nombre]="d.lots.length || null">
      <div actions>@if (peut) { <button type="button" class="btn btn-secondary" (click)="gestes.creerLot(d.projet)">{{ 'libelle.famille.geste.ajouter-un-lot' | texte }}</button> }</div>
      @if (d.lots.length) {
        <div class="fam-tableau fam-lots"><table>
          <thead><tr><th scope="col">{{ 'libelle.famille.champ.lot' | texte }}</th><th scope="col">{{ 'libelle.commun.prevu-2' | texte }}</th><th scope="col">{{ 'libelle.calendrier.taches.engage' | texte }}</th><th scope="col">{{ 'libelle.patrimoine.situation.regle' | texte }}</th><th scope="col">{{ 'libelle.bpm.act-simulation.ecart' | texte }}</th><th scope="col"><span class="visually-hidden">{{ 'libelle.astra.droits.actions' | texte }}</span></th></tr></thead>
          <tbody>
            @for (l of d.lots; track l.id) {
              @let x = l.chiffres;
              <tr [class.is-archive]="x.clos">
                <th scope="row">{{ l.nom }}@if (l.categorie) { <small>{{ l.categorie }}</small> }<famille-repartition [parts]="parts(x)" [label]="'libelle.famille.lot.barre' | texte: { lot: l.nom }" [legende]="false" /></th>
                <td [attr.data-label]="'libelle.commun.prevu-2' | texte">{{ x.montantCents | cents }}</td>
                <td [class.is-nul]="!x.engageCents" [attr.data-label]="'libelle.calendrier.taches.engage' | texte">{{ x.engageCents | cents }}</td>
                <td [class.is-nul]="!x.regleCents" [attr.data-label]="'libelle.patrimoine.situation.regle' | texte">{{ x.regleCents | cents }}</td>
                @if (x.clos) { <td [attr.data-label]="'libelle.bpm.act-simulation.ecart' | texte">{{ 'libelle.projets.reglements.etat-clos' | texte }}</td> }
                @else if ((x.depassementCents ?? 0) > 0) { <td data-ton="danger" [attr.data-label]="'libelle.bpm.act-simulation.ecart' | texte">{{ 'libelle.famille.lot.depasse' | texte: { montant: x.depassementCents ?? 0 } }}</td> }
                @else { <td [attr.data-label]="'libelle.bpm.act-simulation.ecart' | texte">{{ 'libelle.famille.lot.reste' | texte: { montant: x.libreCents ?? 0 } }}</td> }
                <td>@if (peut) { <button type="button" class="fam-lien" (click)="depense.emit(l.id)">{{ 'libelle.famille.action.depenser' | texte }}</button><button type="button" class="fam-lien" (click)="gestes.modifierLot(l)">{{ 'libelle.commun.modifier' | texte }}</button> }</td>
              </tr>
            }
          </tbody>
          <tfoot>
            @if (c.horsLotCents) { <tr><th scope="row">{{ 'libelle.famille.vide.hors-lot' | texte }}<small>{{ 'libelle.famille.lot.hors-lot-aide' | texte }}</small></th><td [attr.data-label]="'libelle.commun.prevu-2' | texte">{{ c.horsLotCents | cents }}</td><td></td><td></td><td></td><td></td></tr> }
            <tr><th scope="row">{{ 'libelle.famille.lot.tout-le-projet' | texte }}<small>{{ 'libelle.famille.projet.enveloppe' | texte }} {{ c.enveloppeCents | cents }}</small></th>
              <td [attr.data-label]="'libelle.commun.prevu-2' | texte">{{ c.repartiCents | cents }}</td><td [attr.data-label]="'libelle.calendrier.taches.engage' | texte">{{ c.engageCents | cents }}</td><td [attr.data-label]="'libelle.patrimoine.situation.regle' | texte">{{ c.regleCents | cents }}</td>
              <td [attr.data-label]="'libelle.bpm.act-simulation.ecart' | texte" [attr.data-ton]="(c.disponibleCents ?? 0) < 0 ? 'danger' : null">{{ ((c.disponibleCents ?? 0) < 0 ? 'libelle.famille.lot.manque' : 'libelle.famille.lot.a-repartir') | texte: { montant: ((c.disponibleCents ?? 0) < 0 ? c.depassementCents : c.disponibleCents) ?? 0 } }}</td><td></td></tr>
          </tfoot>
        </table></div>
      } @else {
        <famille-vide icone="plafonds" [titre]="'libelle.famille.vide.aucun-lot'" [texte]="'libelle.famille.lot.a-quoi-ca-sert'">
          @if (peut) { <button type="button" class="btn btn-primary" (click)="gestes.creerLot(d.projet)">{{ 'libelle.famille.geste.ajouter-un-lot' | texte }}</button> }
        </famille-vide>
      }
    </famille-section>
  `,
})
export class FamilleProjetLots {
  readonly vue = input.required<ProjetVue>();
  /** Une dépense à saisir, rangée dans ce lot. */
  readonly depense = output<string>();
  protected readonly gestes = inject(GestesProjets);
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly parts = partsDuLot;
}
