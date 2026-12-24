import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleConseil } from '../tampon';
import { FamilleConseilRien } from './famille-conseil-rien';
import { FamilleConseilVote } from './famille-conseil-vote';
import { FamilleLecture } from './famille-lecture';
import { FamilleSujet } from './famille-sujet';

/** Le troisième temps : les questions ouvertes, une à la fois. Chacun vote depuis son compte ; les voix arrivent ici toutes seules. Un classement ou des notes gardent leur bulletin complet. */
@Component({
  selector: 'famille-conseil-decisions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleConseilRien, FamilleConseilVote, FamilleLecture, FamilleSujet],
  template: `
    <famille-lecture [vue]="c.questions.vue()" (reprendre)="c.questions.rafraichir()" />
    @if (c.questions.vue().donnees; as d) {
      @if (c.question(); as q) {
        @if (d.ouvertes.length > 1) {
          <div class="fam-puces" role="group" [attr.aria-label]="'libelle.famille.conseil.decisions.choisir' | texte">
            @for (o of d.ouvertes; track o.sujet.id) { <button type="button" class="fam-puce" [attr.aria-pressed]="o.sujet.id === q.sujet.id" (click)="c.choisir(o.sujet.id)">{{ o.sujet.titre }} <small>{{ 'libelle.famille.vote.participation' | texte: { votes: o.sujet.ontVote, total: o.sujet.votants } }}</small></button> }
          </div>
        }
        @if (q.sujet.mode === 'unique' || q.sujet.mode === 'approbation') { <famille-conseil-vote [sujet]="q.sujet" [participe]="q.participe" /> }
        @else { <famille-sujet [sujet]="q.sujet" [lots]="q.lots" [participe]="q.participe"><span class="fam-note">{{ q.sujet.projet }}</span></famille-sujet> }
        <p class="fam-note">{{ 'libelle.famille.conseil.decisions.en-direct' | texte }}</p>
      } @else { <famille-conseil-rien sorte="vote" /> }
    }
  `,
})
export class FamilleConseilDecisions {
  protected readonly c = inject(FamilleConseil);
}
