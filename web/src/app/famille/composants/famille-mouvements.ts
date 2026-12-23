import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleUrl } from '../famille-parcours';
import { FamilleCodePipe, FamilleFoyer, FamilleTextePipe, GestesMouvements, jourLocal, type Mouvement } from '../tampon';

/** Une liste de mouvements, partout la même : la date, l'objet, l'état, le montant, et le règlement en un geste. */
@Component({
  selector: 'famille-mouvements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TextePipe, CentsPipe, ShortDatePipe, FamilleCodePipe, FamilleTextePipe],
  template: `
    @if (mouvements().length) {
      <ul class="fam-mouvements">
        @for (m of mouvements(); track m.id) {
          <li [attr.data-etat]="m.retard ? 'retard' : m.etat" [attr.data-nature]="m.nature">
            <time [attr.datetime]="m.dateCompte">{{ m.dateCompte | shortDate }}</time>
            <div class="fam-mouvement-objet">
              @if (liens()) { <a [routerLink]="registre" [queryParams]="{ cycle: m.cycle, fiche: m.id }">{{ m.libelle }}</a> } @else { <b>{{ m.libelle }}</b> }
              <small>{{ m.nature | familleCode: 'familleNature' }}@if (m.posteNom) { · {{ m.posteNom }} }@if (m.projetTitre) { · {{ m.projetTitre }} }@if (m.lotNom) { · {{ m.lotNom }} }@if (m.prive) { · {{ 'libelle.famille.mouvement.prive' | texte }} } · {{ m.payeur ?? ('libelle.famille.vide.pot-commun' | texte) }}</small>
            </div>
            <span class="fam-etat" [attr.data-ton]="m.retard ? 'danger' : m.etat === 'regle' ? 'succes' : m.etat === 'engage' ? 'attente' : 'neutre'">{{ (m.retard ? 'retard' : m.etat) | familleTexte: 'etat' }}</span>
            <strong>{{ m.montantCents | cents }}</strong>
            @if (gestes() && peutRegler(m)) {
              @if (m.etat === 'regle') { <button type="button" class="fam-lien" (click)="actions.annulerReglement(m)">{{ 'libelle.budget.operation.annuler-le-reglement' | texte }}</button> }
              @else { <button type="button" class="btn btn-secondary fam-petit" (click)="actions.regler(m, aujourdhui)">{{ (m.nature === 'recette' ? 'libelle.quotidien.indicateurs.recu' : 'libelle.famille.action.regler') | texte }}</button> }
            }
          </li>
        }
      </ul>
    } @else { <p class="fam-vide">{{ vide() | texte }}</p> }
  `,
})
export class FamilleMouvements {
  readonly mouvements = input.required<readonly Mouvement[]>();
  readonly gestes = input(false);
  readonly liens = input(true);
  readonly vide = input('libelle.famille.vide.aucun-mouvement');
  protected readonly actions = inject(GestesMouvements);
  private readonly foyer = inject(FamilleFoyer);
  protected readonly registre = familleUrl('mouvements');
  protected readonly aujourdhui = jourLocal();
  protected peutRegler(m: Mouvement): boolean { return this.foyer.droits().gerer || (m.prive && m.membreId === this.foyer.moi()?.id); }
}
