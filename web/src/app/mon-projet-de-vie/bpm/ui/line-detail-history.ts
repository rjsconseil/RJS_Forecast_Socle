import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { Direction, LineDetail } from '../../../platform/connexion';
import { cents, shortDate } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { BpmAmount } from './amount';

/** Historique des règlements et échéances écartées d'une ligne : Présentation pure. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-line-detail-history',
  imports: [TextePipe, BpmAmount],
  host: { style: 'display: contents' },
  styleUrls: ['../ref-styles/bpm-context.scss', '../ref-styles/bpm-pages.scss', './line-detail.scss'],
  template: `
    <section>
      <h3>{{ 'libelle.budget.operation.historique-des-reglements' | texte }}</h3>
      @if (settlements().length) {
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr><th>{{ 'libelle.commun.echeance' | texte }}</th><th>{{ 'libelle.budget.operation.regle-le' | texte }}</th><th class="num">{{ 'libelle.budget.operation.prevu' | texte }}</th><th class="num">{{ 'libelle.budget.operation.reel' | texte }}</th><th></th></tr>
            </thead>
            <tbody>
              @for (r of settlements(); track r.operationId) {
                <tr>
                  <td>{{ r.occurrenceDate ? date(r.occurrenceDate) : '—' }}</td>
                  <td>{{ date(r.realizedDate) }}</td>
                  <td class="num" [bpmAmount]="r.plannedCents" [bpmFlow]="direction()">{{ c(r.plannedCents) }}</td>
                  <td class="num" [bpmAmount]="r.realizedCents" [bpmFlow]="direction()">{{ c(r.realizedCents) }}</td>
                  <td>@if (r.outsidePeriod) {<span class="chip">{{ 'libelle.budget.operation.hors-periode' | texte }}</span>}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="bpm-help">{{ 'aide.ligne.aucunReglement' | texte }}</p>
      }
    </section>
    @if (skipped().length) {
      <section>
        <h3>{{ 'libelle.budget.operation.echeances-ecartees' | texte }}</h3>
        <ul class="bld-skipped">
          @for (s of skipped(); track s.operationId) {
            <li>
              <span>{{ date(s.occurrenceDate) }} · {{ c(s.plannedCents) }}@if (s.reason) { · {{ s.reason }} }</span>
              <button type="button" class="btn btn-secondary" (click)="restore.emit(s)" [disabled]="busy()">{{ 'libelle.budget.operation.retablir' | texte }}</button>
            </li>
          }
        </ul>
      </section>
    }
  `,
})
export class BpmLineDetailHistory {
  readonly direction = input.required<Direction>();
  readonly settlements = input.required<LineDetail['settlements']>();
  readonly skipped = input<NonNullable<LineDetail['skipped']>>([]);
  readonly busy = input(false);
  readonly restore = output<NonNullable<LineDetail['skipped']>[number]>();

  protected readonly c = cents;
  protected readonly date = shortDate;
}
