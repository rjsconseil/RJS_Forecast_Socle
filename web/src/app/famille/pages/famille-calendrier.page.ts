import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, dateEnClair } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleLecture } from '../composants/famille-lecture';
import { FamilleTextePipe, moisDuCycle, relaisCalendrier } from '../tampon';

/** Le calendrier du foyer : échéances, fins de cycle, étapes des projets et fins de vote sur une même grille. */
@Component({
  selector: 'famille-calendrier-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, TextePipe, CentsPipe, FamilleTextePipe, FamilleLecture],
  template: `
    <div class="astra-page fam-page">
      <section class="astra-card" [attr.aria-label]="c.titre()">
        <div class="astra-card-head">
          <h2>{{ c.titre() }}</h2>
          <div class="fam-outils">
            <div class="astra-due-filters" role="group" [attr.aria-label]="'libelle.famille.calendrier.vue' | texte">
              <button type="button" [attr.aria-pressed]="c.vue() === 'semaine'" (click)="c.choisir('semaine')">{{ 'libelle.commun.semaine' | texte }}</button>
              <button type="button" [attr.aria-pressed]="c.vue() === 'mois'" (click)="c.choisir('mois')">{{ 'libelle.commun.mois' | texte }}</button>
              <button type="button" [attr.aria-pressed]="c.vue() === 'annee'" (click)="c.choisir('annee')">{{ 'libelle.commun.annee' | texte }}</button>
            </div>
            <button type="button" class="astra-tool-icon" (click)="c.avancer(-1)" [attr.aria-label]="'libelle.famille.calendrier.avant' | texte"><span data-astra-icon="precedent" aria-hidden="true"></span></button>
            <button type="button" class="btn btn-secondary fam-petit" (click)="c.revenir()">{{ 'libelle.commun.aujourdhui' | texte }}</button>
            <button type="button" class="astra-tool-icon" (click)="c.avancer(1)" [attr.aria-label]="'libelle.famille.calendrier.apres' | texte"><span data-astra-icon="suivant" aria-hidden="true"></span></button>
          </div>
        </div>
        <famille-lecture [vue]="c.relais.vue()" (reprendre)="c.relais.rafraichir()" />
        @if (c.relais.vue().donnees; as d) {
          @if (c.vue() === 'annee') {
            @for (m of d.mois; track m.mois) {
              <h3>{{ mois(m.mois) }}</h3>
              <ul class="fam-agenda">@for (e of m.evenements; track e.id) { <li><time [attr.datetime]="e.date">{{ jourMois(e.date) }}</time><ng-container [ngTemplateOutlet]="evenement" [ngTemplateOutletContext]="{ $implicit: e }" /></li> }</ul>
            } @empty { <p class="fam-vide">{{ 'libelle.famille.vide.aucun-evenement' | texte }}</p> }
          } @else {
            <ol class="fam-calendrier" [attr.data-vue]="c.vue()">
              @for (j of d.jours; track j.jour) {
                <li [class.is-hors]="j.horsMois && c.vue() === 'mois'" [class.is-aujourdhui]="j.aujourdhui" [class.is-vide]="!j.evenements.length">
                  <time [attr.datetime]="j.jour"><span>{{ nomDuJour(j.jour) }}</span></time>
                  @for (e of j.evenements; track e.id) { <ng-container [ngTemplateOutlet]="evenement" [ngTemplateOutletContext]="{ $implicit: e }" /> }
                </li>
              }
            </ol>
          }
        }
      </section>
    </div>
    <ng-template #evenement let-e>
      <a class="fam-evenement" [attr.data-type]="e.type" [attr.data-etat]="e.etat" [routerLink]="e.lien" [queryParams]="e.requete">
        <small>{{ e.type | familleTexte: 'evenement' }}@if (e.heure) { · {{ e.heure }} }</small><b>{{ e.type === 'fin_cycle' ? moisDuCycle(e.libelle) : e.libelle }}</b>
        @if (e.montantCents !== null) { <span>{{ e.montantCents | cents }}</span> }
      </a>
    </ng-template>
  `,
})
export class FamilleCalendrierPage {
  protected readonly c = relaisCalendrier();
  protected readonly moisDuCycle = moisDuCycle;
  protected readonly mois = (m: string) => dateEnClair(m, 'moisAnnee', { majuscule: true });
  protected readonly jourMois = (j: string) => dateEnClair(j, 'jourMois');
  protected nomDuJour(jour: string): string { return this.c.vue() === 'semaine' ? dateEnClair(jour, 'complete', { majuscule: true }) : dateEnClair(jour, 'jourMois'); }
}
