import { BpmAmount } from '../ui/amount';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { CoverageStatus, GoalCoverage, GoalType, LifeGoal } from '../../../platform/connexion';
import { ShortDatePipe, cents, percentText } from '../../../core/format';
import { listeDuSite } from '../../../core/listes';
import { TextePipe } from '../../../core/textes';

export const COVERAGE_LABEL = listeDuSite<CoverageStatus>('objectifs.couverture');
export const COVERAGE_TONE: Record<CoverageStatus, string> = { funded: 'pos', partial: 'warn', unfunded: 'neg', outOfHorizon: '', unknown: 'estimate' };
/** Statut source (`data-status` de `.bv-goal`) correspondant au statut de couverture. */
export const COVERAGE_STATE: Record<CoverageStatus, string> = { funded: 'finance', partial: 'partiel', unfunded: 'non-finance', outOfHorizon: 'au-dela', unknown: 'inconnu' };
export const GOAL_SYMBOL: Record<GoalType, string> = { etudes: '🎓', retraite: '🌅', achat: '🏡', securite: '🛟', transmission: '🤝', autre: '✦' };

/** Un objectif de vie et sa couverture calculée (absente tant que la projection n'est pas disponible). */
export interface GoalRow {
  goal: LifeGoal;
  typeLabel: string;
  cov: GoalCoverage | null;
  status: CoverageStatus;
}

/**
 * Objectifs de vie et leur couverture, sur la liste source `.bv-goals` : montant couvert face à la
 * cible nominale, pourcentage et statut écrits (lisibles sans couleur). Un objectif hors horizon ou
 * non calculable n'a pas de jauge : son statut l'explique.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-goal-coverage',
  imports: [TextePipe, BpmAmount, ShortDatePipe],
  styleUrls: ['../ref-styles/bpm-vision.page.scss'],
  template: `
    <ul class="bv-goals" [attr.aria-label]="'libelle.bpm.vision-charts.couverture-des-objectifs' | texte">
      @for (r of rows(); track r.goal.id) {
        <li class="bv-goal" tabindex="0" [attr.data-status]="state(r.status)" [attr.aria-label]="describe(r)">
          <span class="bv-goal-icon" aria-hidden="true">{{ symbol(r.goal.type) }}</span>
          <div class="bv-goal-body">
            <small>{{ r.typeLabel }} · {{ r.goal.date | shortDate }}</small>
            <strong>{{ r.goal.label }}</strong>
            <span>
              <span [bpmAmount]="r.goal.targetTodayCents" bpmTone="info">{{ c(r.goal.targetTodayCents) }}</span> {{ 'libelle.bpm.vision-charts.en-euros-daujourdhui' | texte }}
              @if (r.cov?.nominalTargetCents !== null && r.cov?.nominalTargetCents !== undefined) {
                {{ 'libelle.bpm.vision-charts.a-la-date-visee' | texte }} <span [bpmAmount]="r.cov!.nominalTargetCents" bpmTone="info">{{ c(r.cov!.nominalTargetCents) }}</span>
              }
            </span>
            @if (r.cov && r.cov.nominalTargetCents !== null && r.cov.coveredCents !== null) {
              <span class="bv-meter" aria-hidden="true"><span [style.width.%]="clamp(r.cov.coveragePct)"></span></span>
              <span>{{ 'libelle.bpm.vision-charts.couvert' | texte }} <span [bpmAmount]="r.cov.coveredCents" [bpmTone]="r.status === 'funded' ? 'success' : r.status === 'partial' ? 'warning' : r.status === 'unfunded' ? 'danger' : 'info'">{{ c(r.cov.coveredCents) }}</span> / {{ c(r.cov.nominalTargetCents) }} · {{ p(r.cov.coveragePct) }}</span>
            }
          </div>
          <div class="bv-goal-result">
            <span class="bv-status" [attr.data-tone]="r.status === 'funded' ? 'success' : r.status === 'partial' ? 'warning' : r.status === 'unfunded' ? 'danger' : 'info'">
              {{ label(r.status) }}
              @if (r.status === 'partial' && r.cov) { {{ 'libelle.bpm.vision-charts.couvert-pourcentage' | texte: { taux: p(r.cov.coveragePct) } }} }
              @if (r.cov?.revised) { {{ 'libelle.bpm.vision-charts.reevalue' | texte }} }
            </span>
            @if (editable()) {
              <button type="button" class="btn btn-secondary" (click)="edit.emit(r.goal)" [attr.aria-label]="'Modifier l’objectif ' + r.goal.label">{{ 'libelle.commun.modifier' | texte }}</button>
            }
          </div>
        </li>
      }
    </ul>
  `,
})
export class BpmGoalCoverage {
  readonly rows = input.required<GoalRow[]>();
  readonly editable = input(false);
  readonly edit = output<LifeGoal>();
  protected c = cents;
  protected p = percentText;
  protected label = (s: CoverageStatus) => COVERAGE_LABEL[s] ?? s;
  protected state = (s: CoverageStatus) => COVERAGE_STATE[s] ?? null;
  protected symbol = (t: GoalType) => GOAL_SYMBOL[t] ?? '✦';
  protected clamp = (v: number | null) => Math.max(0, Math.min(100, v ?? 0));
  protected describe(r: GoalRow) {
    const g = r.cov;
    const amounts = g && g.nominalTargetCents !== null && g.coveredCents !== null ? `couvert ${cents(g.coveredCents)} sur ${cents(g.nominalTargetCents)}, ${percentText(g.coveragePct)}` : texteDuSite('libelle.bpm.vision-charts.couverture-non-calculee');
    return `${r.goal.label} (${r.goal.date}) : ${amounts}, statut ${this.label(r.status)}`;
  }
}
