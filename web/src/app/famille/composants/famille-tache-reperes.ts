import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { FamilleCodePipe, type TacheVue } from '../tampon';

/** Ce qu'il faut savoir d'une tâche, en petites mentions : sa sorte, son lot, ce qu'elle coûte et ce qu'il reste à réserver. */
@Component({
  selector: 'famille-tache-reperes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleCodePipe],
  template: `
    @let t = tache();
    <ul class="fam-reperes-courts">
      @if (t.type !== 'tache') { <li>{{ t.type | familleCode: 'familleTypeJalon' }}</li> }
      @if (t.lot && lot()) { <li>{{ t.lot }}</li> }
      @if (t.aReserver) { <li data-ton="attente">{{ 'libelle.famille.tache.a-reserver' | texte }}</li> }
      @if (t.coutCents) {
        <li>{{ 'libelle.famille.tache.cout-prevu' | texte: { montant: t.coutCents } }}</li>
        @if (t.lotChiffres?.engageCents; as engage) { <li>{{ 'libelle.famille.tache.cout-engage' | texte: { montant: engage } }}</li> }
        @if (t.lotChiffres?.regleCents; as regle) { <li data-ton="succes">{{ 'libelle.famille.tache.cout-regle' | texte: { montant: regle } }}</li> }
      }
      @if (t.optionId && vote()) { <li>{{ 'libelle.famille.programme.vote' | texte }}</li> }
      <ng-content />
    </ul>
  `,
})
export class FamilleTacheReperes {
  readonly tache = input.required<TacheVue>();
  /** Nommer le lot : inutile quand la liste est déjà rangée par lot. */
  readonly lot = input(true);
  /** Dire qu'elle vient d'un vote ; le programme le dit lui-même, avec le lien. */
  readonly vote = input(true);
}
