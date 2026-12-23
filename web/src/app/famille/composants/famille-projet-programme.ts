import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { dateEnClair } from '../../core/format';
import { FamilleCodePipe, FamilleFoyer, GestesProjets, type ProjetVue } from '../tampon';

/** Le programme d'un projet : tâches, étapes et activités, jour par jour. */
@Component({
  selector: 'famille-projet-programme',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleCodePipe],
  template: `
    @let d = vue();
    <section class="astra-card" aria-labelledby="fam-programme-titre">
      <div class="astra-card-head"><h2 id="fam-programme-titre">{{ 'libelle.famille.projet.onglet-programme' | texte }}</h2>
        @if (d.actif && (droits().gerer || (d.participe && droits().contribuer))) { <button type="button" class="btn btn-primary" (click)="gestes.creerJalon(d.projet.id, d.lots)">{{ 'libelle.famille.geste.ajouter-une-tache' | texte }}</button> }</div>
      @for (j of d.programme; track j.jour) {
        <h3>{{ j.jour ? jour(j.jour) : ('libelle.famille.programme.sans-date' | texte) }}</h3>
        <ul class="fam-programme">
          @for (e of j.etapes; track e.id) {
            <li [attr.data-statut]="e.statut" [attr.data-type]="e.type">
              <time>{{ e.heure ?? '' }}</time>
              <div><b>{{ e.titre }}</b><small>{{ e.type | familleCode: 'familleTypeJalon' }}@if (e.dureeMinutes) { · {{ 'libelle.famille.programme.duree' | texte: { minutes: e.dureeMinutes } }} }@if (e.responsable) { · {{ e.responsable }} }@if (e.lot) { · {{ e.lot }} }@if (e.optionId) { · {{ 'libelle.famille.programme.vote' | texte }} }</small>@if (e.note) { <p>{{ e.note }}</p> }</div>
              @if (e.modifiable && d.actif) {
                <div class="fam-segments" role="group" [attr.aria-label]="'libelle.famille.programme.avancement-de' | texte: { titre: e.titre }">@for (s of statuts('familleStatutJalon'); track s.code) { <button type="button" [attr.aria-pressed]="s.code === e.statut" [disabled]="s.code === e.statut" (click)="gestes.avancerJalon(e, s.code)">{{ s.libelle }}</button> }</div>
                <button type="button" class="fam-lien" (click)="gestes.modifierJalon(e, d.lots)">{{ 'libelle.commun.modifier' | texte }}</button>
              } @else { <span class="fam-etat" [attr.data-ton]="e.statut === 'fait' ? 'succes' : 'neutre'">{{ e.statut | familleCode: 'familleStatutJalon' }}</span> }
            </li>
          }
        </ul>
      } @empty { <p class="fam-vide">{{ 'libelle.famille.vide.programme-vide' | texte }}</p> }
    </section>
  `,
})
export class FamilleProjetProgramme {
  readonly vue = input.required<ProjetVue>();
  protected readonly gestes = inject(GestesProjets);
  private readonly foyer = inject(FamilleFoyer);
  protected readonly droits = this.foyer.droits;
  protected readonly statuts = (nom: string) => this.foyer.liste(nom);
  protected readonly jour = (j: string) => dateEnClair(j, 'complete', { majuscule: true });
}
