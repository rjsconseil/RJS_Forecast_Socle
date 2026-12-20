import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { BpmProjectDetail, ProjectOverrun } from '../../../platform/connexion';
import { CentsPipe, ShortDatePipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { BpmAmount } from '../ui/amount';

/** Panneau « Contrôles et fin de cycle » (dépassements & contrôles) : Présentation pure. */
@Component({
  selector: 'bpm-project-overruns-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, BpmAmount, CentsPipe, ShortDatePipe],
  host: { style: 'display: contents' },
  styleUrls: ['./projects.page.scss', './project.page.scss'],
  template: `
    <details [open]="open()" class="cockpit-disclosure" id="cycle-title">
      <summary>{{ 'libelle.projets.fiche.controles-et-fin-de-cycle' | texte }}</summary>
      <div class="cockpit-disclosure-body">
        <header>
          <h3>{{ 'libelle.projets.fiche.depassements-et-fin-de-cycle' | texte }}</h3>
          <p>
            {{ 'libelle.projets.fiche.les-autorisations-ajustent-les-moyens-di' | texte }}
          </p>
        </header>
        @if (overruns().length) {
          <div class="bpm-table-wrap">
            <table class="bpm-table">
              <thead>
                <tr>
                  <th scope="col">{{ 'libelle.projets.fiche.demande-le' | texte }}</th>
                  <th scope="col">{{ 'libelle.commun.objet' | texte }}</th>
                  <th scope="col" class="num">{{ 'libelle.commun.montant' | texte }}</th>
                  <th scope="col">{{ 'libelle.projets.fiche.decision' | texte }}</th>
                  <th scope="col">{{ 'libelle.projets.fiche.historique' | texte }}</th>
                </tr>
              </thead>
              <tbody>
                @for (o of overruns(); track o.id) {
                  <tr>
                    <td>{{ o.requestedAt | shortDate }}</td>
                    <td>
                      {{ o.reasonLabel }}
                      @if (o.taskTitle) {
                        · {{ o.taskTitle }}
                      }
                    </td>
                    <td class="num" [bpmAmount]="o.amountCents" bpmTone="warning">{{ o.amountCents | cents }}</td>
                    <td>{{ o.statusLabel }}</td>
                    <td>
                      {{ (o.billedAt ? 'libelle.projets.commun.regularise-le' : o.billingDate ? 'libelle.projets.commun.repere-du-cycle' : 'libelle.projets.commun.date-seule') | texte: { date: (o.billedAt ?? o.billingDate | shortDate) } }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="bpm-note">{{ 'libelle.projets.fiche.aucun-depassement-demande-pour-ce-projet' | texte }}</p>
        }
        @if (checks().length) {
          <ul class="bpm-checks" [attr.aria-label]="'libelle.projets.fiche.controles-de-fin-de-cycle' | texte">
            @for (c of checks(); track $index) {
              <li [attr.data-level]="c.level">
                {{ c.message }}
                @if (c.action?.kind === 'allocate') {
                  <button
                    type="button"
                    class="btn btn-secondary small"
                    [disabled]="busy()"
                    (click)="applyCheck.emit({ amountCents: c.action!.amountCents, label: c.action!.label })"
                  >
                    {{ c.action!.label }}
                  </button>
                }
              </li>
            }
          </ul>
        }
      </div>
    </details>
  `,
})
export class BpmProjectOverrunsPanel {
  readonly open = input(false);
  readonly overruns = input.required<ProjectOverrun[]>();
  readonly checks = input.required<BpmProjectDetail['checks']>();
  readonly busy = input(false);
  readonly applyCheck = output<{ amountCents: number; label: string }>();
}
