import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { BpmPageContext } from '../../platform/page-context';
import { ModalComponent } from '../../shared/modal.component';
import { relaisExplication } from '../tampon';
import { FamilleMouvements } from './famille-mouvements';

/** « Pourquoi ce poste en est là ? » : la fenêtre s'ouvre quand l'adresse nomme un poste (`?poste=`). */
@Component({
  selector: 'famille-explication',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, ModalComponent, FamilleMouvements],
  template: `
    @if (relais.vue().donnees; as e) {
      <rjs-modal [open]="true" [headed]="true" [wide]="true" [title]="'libelle.famille.budget.explication' | texte: { poste: e.poste.nom }" (closed)="fermer()">
        <div class="fam-page fam-fenetre">
          @if (e.chiffres; as c) {
            <dl class="fam-reperes">
              <div><dt>{{ 'libelle.famille.champ.plafond' | texte }}</dt><dd>{{ c.plafondCents === null ? ('libelle.bpm.charts.sans-plafond' | texte) : (c.plafondCents | cents) }}</dd></div>
              <div><dt>{{ 'libelle.famille.chiffre.total-du-poste' | texte }}</dt><dd>{{ c.totalCents | cents }}</dd></div>
              @if (c.depassementCents > 0) { <div data-ton="danger"><dt>{{ 'libelle.famille.chiffre.depassement' | texte }}</dt><dd>{{ c.depassementCents | cents }}</dd></div> }
              @if (c.precedentCents !== null) { <div><dt>{{ 'libelle.famille.chiffre.cycle-precedent' | texte }}</dt><dd>{{ c.precedentCents | cents }}</dd></div> }
            </dl>
          }
          <h3>{{ 'libelle.famille.budget.causes' | texte }}</h3>
          <famille-mouvements [mouvements]="e.causes" />
        </div>
      </rjs-modal>
    }
  `,
})
export class FamilleExplication {
  protected readonly relais = relaisExplication();
  private readonly ctx = inject(BpmPageContext);
  protected fermer(): void { void this.ctx.setQuery({ poste: null }); }
}
