import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Direction } from '../tampon';
import { CentsPipe, ShortDatePipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { BpmAmount } from '../ui/amount';
import { CADENCE_LABEL, type BudgetTypeRowDraft } from './act-budget-type.relais';

/** Lecture figée du budget type (Entrées et Charges) : Présentation pure. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-act-budget-type-read',
  imports: [TextePipe, BpmAmount, CentsPipe, ShortDatePipe],
  host: { style: 'display: block; min-width: 0' },
  styleUrls: ['../ref-styles/bpm-pages.scss', '../ref-styles/bpm-month-type.component.scss', '../ref-styles/bpm-month-type-modes.scss'],
  template: `
    <div class="bt-read">
      @for (dir of directions(); track dir) {
        <section class="bt-group" [class.bm-income]="dir === 'income'" [attr.aria-labelledby]="'bt-' + dir">
          <h3 [id]="'bt-' + dir">{{ dir === 'income' ? 'Entrées' : 'Charges' }}<span>{{ 'libelle.bpm.act-budget-type.nombre-lignes' | texte: { nombre: rowsOf(dir).length } }}</span></h3>
          @if (rowsOf(dir).length) {
            <table class="bt-table">
              <colgroup>
                <col class="bt-c-label" /><col class="bt-c-cadence" /><col class="bt-c-amount" /><col class="bt-c-average" /><col class="bt-c-center" /><col class="bt-c-since" />
              </colgroup>
              <thead>
                <tr><th scope="col">{{ 'libelle.bpm.act-budget-type.libelle' | texte }}</th><th scope="col">{{ 'libelle.bpm.act-budget-type.rythme' | texte }}</th><th scope="col" class="num">{{ 'libelle.commun.montant' | texte }}</th><th scope="col" class="num">{{ 'libelle.bpm.act-budget-type.moyenne-mois' | texte }}</th><th scope="col">{{ 'libelle.bpm.act-budget-type.poste' | texte }}</th><th scope="col">{{ 'libelle.bpm.act-budget-type.depuis-le' | texte }}</th></tr>
              </thead>
              <tbody>
                @for (r of rowsOf(dir); track r.id) {
                  <tr [class.is-leaving]="retiree()(r)">
                    <th scope="row">{{ r.orig.label }}@if (retiree()(r)) { <span class="chip warn">{{ 'libelle.bpm.act-budget-type.retiree' | texte }}</span> }</th>
                    <td>{{ cadenceLabel[r.orig.cadence] }}</td>
                    <td class="num">{{ r.orig.amountCents | cents }}</td>
                    <td class="num"><strong [bpmAmount]="r.averageCents" [bpmFlow]="r.direction">{{ r.averageCents | cents }}</strong></td>
                    <td>{{ r.centerLabel ?? 'À préciser' }}</td>
                    <td>{{ r.firstDate | shortDate }}</td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <p class="bt-empty">{{ 'libelle.bpm.act-budget-type.aucune-ligne-recurrente-sens' | texte: { sens: dir === 'income' ? 'entrée' : 'charge' } }}</p>
          }
        </section>
      }
    </div>
  `,
})
export class BpmActBudgetTypeRead {
  readonly directions = input.required<Direction[]>();
  readonly rows = input.required<BudgetTypeRowDraft[]>();
  readonly retiree = input.required<(r: BudgetTypeRowDraft) => boolean>();
  protected readonly cadenceLabel = CADENCE_LABEL;
  protected rowsOf = (d: Direction) => this.rows().filter((r) => r.direction === d);
}
