import { BpmAmount } from '../ui/amount';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { BpmRouterLink } from '../ui/bpm-router-link';
import type { LifeFunding, LifeFundingRow } from '../../../platform/connexion';
import { cents, CentsPipe } from '../../../core/format';
import { BpmBudgetStateComponent } from '../projects/project-parts';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';

/** Colonnes de période affichées d'emblée : les plus récentes du cycle. */
const RECENT = 6;

/** Garde la période consultée visible, même lorsqu’elle est ancienne. Aucun calcul budgétaire ici. */
export function fundingPeriodWindow(periods: LifeFunding['periods'], highlight: string | null, all = false) {
  if (all || periods.length <= RECENT) return periods;
  const index = periods.findIndex((p) => p.key === highlight);
  const recentStart = periods.length - RECENT;
  const start = index >= 0 && index < recentStart ? Math.min(recentStart, Math.max(0, index - 2)) : recentStart;
  return periods.slice(start, start + RECENT);
}

/** Marques d'une cellule projet × période : enveloppe attribuée, dépassements décidés dans la période. */
export interface FundingMarks {
  allocation: boolean;
  overruns: { label: string; amount: string; status: string }[];
}

export function fundingMarks(row: LifeFundingRow, key: string): FundingMarks {
  return {
    allocation: row.allocationPeriodKey === key,
    overruns: row.overruns
      .filter((o) => o.periodKey === key)
      .map((o) => ({ label: o.statusLabel, amount: cents(o.amountCents), status: o.status })),
  };
}

/**
 * Financement des projets de la vie par le budget de vie : enveloppe attribuée à chaque projet rattaché,
 * dépassements, et charges validées remontées au budget de vie, cycle budgétaire par cycle budgétaire.
 * Même lecture sur la fiche du projet de vie et sur « Gestion du projet de vie ».
 */
@Component({
  selector: 'bpm-life-funding',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, BpmAmount, BpmRouterLink, CentsPipe, BpmBudgetStateComponent],
  styleUrl: './life-funding.scss',
  template: `
    @let f = funding();
    @if (!f || !f.periods.length) {
      <p class="bpm-note">{{ 'libelle.budget.financement.cycle-budgetaire-a-configurer-le-finance' | texte }}</p>
    } @else {
      <dl class="life-funding-totals" [attr.aria-label]="'libelle.budget.financement.financement-des-projets-de-la-vie' | texte">
        <div>
          <dt>{{ 'champ.allocatedCents' | chiffre }}</dt>
          <dd [bpmAmount]="f.totals.allocatedCents" bpmTone="info">{{ f.totals.allocatedCents | cents }}</dd>
          <span>{{ 'libelle.budget.financement.enveloppes-actuelles' | texte }} {{ funded() }} {{ 'libelle.budget.financement.projet' | texte }}{{ funded() > 1 ? 's' : '' }} {{ 'libelle.budget.financement.finance' | texte }}{{ funded() > 1 ? 's' : '' }} {{ 'libelle.commun.sur' | texte }} {{ f.rows.length }}</span>
        </div>
        <div>
          <dt>{{ 'libelle.budget.financement.cumul-remonte-au-projet-de-vie' | texte }}</dt>
          <dd [bpmAmount]="f.totals.paidCents" bpmFlow="expense">{{ f.totals.paidCents | cents }}</dd>
          <span>{{ 'libelle.budget.financement.toutes-periodes-du-cycle-depuis-chaque-a' | texte }}</span>
        </div>
        <div>
          <dt>{{ 'libelle.budget.financement.depassements-autorises' | texte }}</dt>
          <dd [bpmAmount]="overrunCents()" bpmTone="warning">{{ overrunCents() | cents }}</dd>
          <span>{{ billedOverrunCents() | cents }} {{ 'libelle.budget.financement.deja-integres-a-lenveloppe' | texte }} {{ approvedOverrunCents() | cents }} {{ 'libelle.budget.financement.autorises-sans-nouveau-debit' | texte }}</span>
        </div>
      </dl>
      @if (hidden() > 0) {
        <p class="life-funding-scope">
          {{ shown().length }} {{ 'libelle.budget.financement.periodes-affichees' | texte }} {{ shown()[0].label }} {{ 'libelle.commun.a' | texte }} {{ shown()[shown().length - 1].label }}.
          <button type="button" class="text-link" (click)="all.set(true)">{{ 'libelle.budget.financement.ouvrir-tout-le-cycle' | texte }}{{ f.periods.length }})</button>
        </p>
      } @else if (all() && f.periods.length > recent) {
        <p class="life-funding-scope">
          {{ 'libelle.budget.financement.tout-le-cycle' | texte }}
          <button type="button" class="text-link" (click)="all.set(false)">{{ 'libelle.budget.financement.revenir-a' | texte }} {{ recent }} {{ 'libelle.budget.financement.periodes-autour-de-la-consultation' | texte }}</button>
        </p>
      }
      <div class="life-funding-table-head"><strong>{{ 'libelle.budget.financement.les-projets-cycle-apres-cycle' | texte }}</strong><small>{{ 'libelle.budget.financement.faites-defiler-horizontalement-pour-parc' | texte }}</small></div>
      <div class="bpm-table-wrap life-funding-scroll" role="region" [attr.aria-label]="'libelle.budget.financement.financement-des-projets-par-periode-defi' | texte" tabindex="0">
        <table class="bpm-table life-funding-table">
          <caption class="visually-hidden">{{ 'libelle.budget.financement.charges-validees-remontees-au-budget-du' | texte }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ 'libelle.budget.financement.projet-de-la-vie' | texte }}</th>
              <th scope="col" class="num">{{ 'libelle.commun.enveloppe' | texte }}</th>
              @for (p of shown(); track p.key) {
                <th scope="col" class="num" [class.is-read]="p.key === highlight()" [attr.data-status]="p.status">
                  {{ p.label }}
                </th>
              }
              <th scope="col" class="num">{{ 'libelle.budget.financement.total-remonte' | texte }}</th>
              <th scope="col">{{ 'libelle.commun.etat' | texte }}</th>
            </tr>
          </thead>
          <tbody>
            @for (r of f.rows; track r.budgetId) {
              <tr>
                <th scope="row">
                  <a class="text-link" [routerLink]="['/app/gestion-projet', r.coreProjectId]" [queryParams]="highlight() ? { lifePeriod: highlight() } : {}">{{ r.name }}</a>
                </th>
                <td class="num">
                  @if (r.regime) {
                    {{ r.allocationCents | cents }}
                    @if (r.initialAllocationCents !== null && r.initialAllocationCents !== r.allocationCents) {
                      <small>{{ 'libelle.budget.financement.initiale' | texte }} {{ r.initialAllocationCents | cents }}</small>
                    }
                  } @else {
                    <span class="life-funding-none">{{ 'libelle.budget.financement.non-attribuee' | texte }}</span>
                    <a class="text-link life-funding-assign" [routerLink]="['/app/gestion-projet', r.coreProjectId]" [queryParams]="highlight() ? { lifePeriod: highlight() } : {}" fragment="enveloppe">{{ 'libelle.budget.financement.attribuer' | texte }}</a>
                  }
                </td>
                @for (p of shown(); track p.key) {
                  @let m = marks(r, p.key);
                  <td class="num" [class.is-read]="p.key === highlight()" [class.is-empty]="!r.byPeriod[p.key]">
                    {{ r.byPeriod[p.key] ? (r.byPeriod[p.key] | cents) : '—' }}
                    @if (m.allocation) {
                      <small class="life-funding-mark" data-kind="allocation" [title]="'libelle.budget.financement.enveloppe-attribuee-dans-cette-periode' | texte">{{ 'libelle.budget.financement.enveloppe' | texte }}</small>
                    }
                    @for (o of m.overruns; track $index) {
                      <small class="life-funding-mark" data-kind="overrun" [attr.data-status]="o.status" [title]="'Dépassement · ' + o.label">+{{ o.amount }} {{ 'libelle.budget.financement.depass' | texte }}</small>
                    }
                  </td>
                }
                <td class="num">
                  <strong [bpmAmount]="r.paidCents" bpmFlow="expense">{{ r.paidCents | cents }}</strong>
                  @if (r.regime) {
                    <small [class.is-over]="(r.remainingCents ?? 0) < 0">{{ 'libelle.budget.financement.reste' | texte }} {{ r.remainingCents | cents }}</small>
                  }
                </td>
                <td><bpm-budget-state [state]="r.state" /></td>
              </tr>
            } @empty {
              <tr>
                <td [attr.colspan]="shown().length + 4">{{ 'libelle.budget.financement.aucun-projet-de-la-vie-rattache-creez-ou' | texte }}</td>
              </tr>
            }
          </tbody>
          @if (f.rows.length) {
            <tfoot>
              <tr>
                <th scope="row">{{ 'libelle.budget.financement.budget-du-projet-de-vie' | texte }}</th>
                <td class="num" [bpmAmount]="f.totals.allocatedCents" bpmTone="info">{{ f.totals.allocatedCents | cents }}</td>
                @for (p of shown(); track p.key) {
                  <td class="num" [class.is-read]="p.key === highlight()" [bpmAmount]="f.totals.byPeriod[p.key]">{{ f.totals.byPeriod[p.key] | cents }}</td>
                }
                <td class="num"><strong [bpmAmount]="f.totals.paidCents" bpmFlow="expense">{{ f.totals.paidCents | cents }}</strong></td>
                <td></td>
              </tr>
            </tfoot>
          }
        </table>
      </div>
      <p class="bpm-note">
        {{ 'libelle.budget.financement.chaque-colonne-suit-la-date-reelle-du-re' | texte }}
      </p>
    }
  `,
})
export class BpmLifeFundingComponent {
  readonly funding = input.required<LifeFunding | null>();
  /** Période lue (mise en évidence), par défaut la plus récente. */
  readonly highlight = input<string | null>(null);
  protected readonly recent = RECENT;
  protected all = signal(false);
  protected shown = computed(() => {
    const ps = this.funding()?.periods ?? [];
    return fundingPeriodWindow(ps, this.highlight(), this.all());
  });
  protected hidden = computed(() => (this.funding()?.periods.length ?? 0) - this.shown().length);
  protected funded = computed(() => this.funding()?.rows.filter((r) => r.regime).length ?? 0);
  // Totaux servis par le grand noyau (registre : financement.depassementsDuFinancement et ses deux agrégats).
  protected overrunCents = computed(() => this.funding()?.totals.overrunCents ?? 0);
  protected billedOverrunCents = computed(() => this.funding()?.totals.billedOverrunCents ?? 0);
  protected approvedOverrunCents = computed(() => this.funding()?.totals.approvedOverrunCents ?? 0);
  protected marks = fundingMarks;
}
