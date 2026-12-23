import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { FigureEvaluation } from '../../../core/models';
import { FigureValuePipe, ShortDatePipe } from '../../../core/format';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { TextePipe } from '../../../core/textes';
import { CalcTrace } from '../../../shared/calc-trace';
import { ModalComponent } from '../../../shared/modal.component';
import { BpmFigureEntree } from './figure-entree';
import { signesDeLaFormule } from './figure-signes';
import { BpmFigureTraceRelais } from './figure-trace.relais';
import { BpmState } from './state';

/**
 * Traçabilité « du chiffre au fait » (Tome 10 §17.1 · CHUB.PILOTAGE.CHIFFRE.LIRE) :
 * Présentation pure (`S6` · Frontière #1) ; la lecture CHUB est déléguée à `BpmFigureTraceRelais` (`S5`).
 * Ouvre par-dessus la page courante (période et filtres préservés) le résultat, les montants qui le composent
 * jusqu'aux faits sources, le statut figé/vivant et l'état (calculé / zéro / impossible). La formule et les noms
 * techniques restent repliés. Aucun calcul client.
 */
@Component({
  selector: 'bpm-figure-trace',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ModalComponent, BpmState, BpmFigureEntree, CalcTrace, FigureValuePipe, TextePipe, RouterLink, ShortDatePipe],
  providers: [BpmFigureTraceRelais],
  styleUrl: './figure-trace.scss',
  template: `
    <rjs-modal [open]="true" [wide]="true" [headed]="true" [title]="modalTitle()" (closed)="closed.emit()">
      <div class="figure-trace">
        <bpm-state [loading]="loading() && !evaluation()" [error]="error()" (retry)="reload()" />
        @if (evaluation(); as f) {
          <div class="figure-trace-status" [attr.data-state]="valueState(f)" [attr.data-recorded]="f.recorded ? 'true' : 'false'">
            <p class="figure-trace-mode">
              @if (f.recorded && f.recordedAt) {
                {{ 'libelle.bpm.figure-trace.statut-fige' | texte: { date: (f.recordedAt | shortDate) } }}
              } @else {
                {{ 'libelle.bpm.figure-trace.statut-vivant' | texte }}
              }
            </p>
            @if (valueState(f) === 'unavailable') {
              <p class="figure-trace-chip" data-kind="unavailable">{{ 'libelle.bpm.figure-trace.etat-calcul-impossible' | texte }}</p>
            } @else if (valueState(f) === 'zero') {
              <p class="figure-trace-chip" data-kind="zero">{{ 'libelle.bpm.figure-trace.etat-zero' | texte }}</p>
            }
          </div>
          <p class="figure-trace-result">
            <strong>{{ f.value | figureValue: f.unit : f.decimals }}</strong>
            @if (f.period; as p) { <span>{{ p.label }}</span> }
          </p>
          @if (f.value === null && f.unavailableReason) { <p class="figure-trace-context">{{ f.unavailableReason }}</p> }
          @if (f.inputs.length) {
            @let signes = signesDeLaFormule(f.formula);
            <section aria-labelledby="figure-trace-calcul">
              <h3 id="figure-trace-calcul">{{ 'libelle.mpv.chiffre.comment-il-se-calcule' | texte }}</h3>
              <ul class="figure-trace-entrees">
                @for (i of f.inputs; track i.name + $index) { <li bpmFigureEntree [entree]="i" [signe]="$first && signes?.get(i.name) === '+' ? '' : (signes?.get(i.name) ?? '')"></li> }
              </ul>
            </section>
          }
          <details class="figure-trace-technique">
            <summary>{{ 'libelle.mpv.chiffre.formule-et-noms-techniques' | texte }}</summary>
            <app-calc-trace [figure]="f" [compact]="true" />
          </details>
          <p class="figure-trace-context">{{ 'libelle.bpm.figure-trace.contexte-conserve' | texte }}</p>
        }
        <div class="figure-trace-actions">
          @if (sourceLink(); as link) {
            <a class="btn btn-primary" [routerLink]="link" [queryParams]="sourceQuery()" (click)="closed.emit()">{{ 'libelle.bpm.figure-trace.voir-les-faits' | texte }}</a>
          }
          <button type="button" class="btn btn-secondary" (click)="closed.emit()">{{ 'libelle.commun.fermer' | texte }}</button>
        </div>
      </div>
    </rjs-modal>
  `,
})
export class BpmFigureTrace {
  private readonly relais = inject(BpmFigureTraceRelais);

  readonly figureKey = input.required<string>();
  readonly period = input<string | undefined>(undefined);
  readonly sourceLink = input<string | null>(null);
  readonly sourceQuery = input<Record<string, string | null> | null>(null);
  readonly closed = output<void>();

  private readonly etat = this.relais.attacher(() => this.figureKey(), () => this.period());
  protected readonly signesDeLaFormule = signesDeLaFormule;
  protected readonly evaluation = this.relais.evaluation;
  protected readonly loading = this.relais.loading;
  protected readonly error = this.relais.error;
  protected readonly modalTitle = computed(() => this.evaluation()?.label ?? texteDuSite('libelle.bpm.figure-trace.titre'));

  protected reload(): Promise<void> {
    return this.etat.reload();
  }

  protected valueState(f: FigureEvaluation): 'ok' | 'zero' | 'unavailable' {
    if (f.status === 'unavailable' || f.value === null) return 'unavailable';
    if (f.value === 0) return 'zero';
    return 'ok';
  }
}
