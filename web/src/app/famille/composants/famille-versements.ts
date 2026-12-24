import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TextePipe } from '../../core/textes';
import { GestesMouvements, type CompteMembre } from '../tampon';
import { FamilleApports } from './famille-apports';
import { FamilleVisage } from './famille-visage';

/** « Qui verse quoi » : la part de chacun à côté de ce qu'il a déjà apporté, puis ce qu'il reste à verser, prêt à être noté. */
@Component({
  selector: 'famille-versements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleApports, FamilleVisage],
  host: { class: 'fam-versements' },
  template: `
    <famille-apports [comptes]="concernes()" />
    <ul>
      @for (c of concernes(); track c.membreId) {
        <li>
          <famille-visage [membre]="c.membreId" [sinon]="c.nom" taille="moyen" />
          <div><b>{{ c.nom }}</b><small>{{ 'libelle.famille.versements.part' | texte: { part: c.attenduCents, apporte: c.apporteCents } }}</small>
            @if (c.verseCents && c.payeCents) { <small>{{ 'libelle.famille.versements.dont' | texte: { paye: c.payeCents, verse: c.verseCents } }}</small> }</div>
          <span class="fam-etat" [attr.data-ton]="c.ecartCents < 0 ? 'attente' : 'succes'">{{ (c.ecartCents < 0 ? 'libelle.famille.versements.reste' : c.ecartCents ? 'libelle.famille.versements.avance' : 'libelle.famille.versements.juste') | texte: { montant: c.ecartCents < 0 ? -c.ecartCents : c.ecartCents } }}</span>
          @if (gestes() && c.ecartCents < 0) { <button type="button" class="btn btn-secondary fam-petit" [attr.aria-label]="'libelle.famille.versements.noter-de' | texte: { nom: c.nom }" (click)="actions.verser(c)">{{ 'libelle.famille.membres.noter-un-versement' | texte }}</button> }
        </li>
      }
    </ul>
  `,
})
export class FamilleVersements {
  protected readonly actions = inject(GestesMouvements);
  readonly comptes = input.required<readonly CompteMembre[]>();
  readonly gestes = input(false);
  /** Les personnes qui participent au pot commun sur ce cycle. */
  protected readonly concernes = computed(() => this.comptes().filter((c) => c.attenduCents || c.apporteCents));
}
