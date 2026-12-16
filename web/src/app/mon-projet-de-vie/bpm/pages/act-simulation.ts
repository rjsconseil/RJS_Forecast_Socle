import { BpmAmount } from '../ui/amount';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { BpmApi } from '../data/bpm-api.service';
import { Cadence } from '../data/bpm-models';
import { CentsPipe, parseAmount, percentText, SignedCentsPipe } from '../../../core/format';
import { bpmLoader, BpmPageContext, BpmSeriesChart, BpmState, ChartSeries } from '../ui';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';
import { inputValue } from '../../../shared/dom-events';

const CADENCE_TEXT: Record<string, string> = { weekly: 'semaine', monthly: 'mois', yearly: 'année' };

export interface SimulationAdoption { contributionCents: number; cadence: Exclude<Cadence, 'once'>; }

/**
 * Panneau « Simulation » : effort supplémentaire par période → Patrimoine futur et écart au scénario
 * de base (lecture `projection?extra=`, aucune écriture). L'effort appliqué est gardé dans l'URL
 * (`?effort=`). Retenir un scénario préremplit les hypothèses ; seule leur confirmation les enregistre.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-act-simulation',
  imports: [TextePipe, FigureLabelPipe, BpmAmount, BpmRouterLink, BpmState, BpmSeriesChart, CentsPipe, SignedCentsPipe],
  styleUrls: ['../ref-styles/bpm-pages.scss', '../ref-styles/bpm-vision.page.scss'],
  template: `
    <section class="bv-card" aria-labelledby="bp-sim-title" data-ui-pattern="panel">
      <h2 id="bp-sim-title">{{ 'libelle.bpm.act-simulation.simulation' | texte }}</h2>
      <p>{{ 'libelle.bpm.act-simulation.effort-supplementaire-par-periode-et-pat' | texte }}</p>
      <form class="sim" (submit)="apply($event)" [attr.aria-label]="'libelle.bpm.act-simulation.simulation-d-un-effort-supplementaire' | texte">
        <label class="bp-sim-label">
          {{ 'libelle.bpm.act-simulation.effort-supplementaire-par-periode' | texte }}
          <input name="effort" inputmode="decimal" class="num" [value]="draft()" (input)="draft.set(inputValue($event))" [placeholder]="'libelle.bpm.act-simulation.ex-100' | texte" [attr.aria-invalid]="draftError() ? 'true' : null" aria-describedby="sim-help" />
          @if (draftError()) { <span class="err">{{ draftError() }}</span> }
          <span id="sim-help" class="bpm-help">{{ 'libelle.bpm.act-simulation.periode-rythme-de-l-apport-de-projection' | texte }}{{ cadenceText() ? ' (' + cadenceText() + ')' : '' }}{{ 'libelle.bpm.act-simulation.simulation-sans-ecriture' | texte }}</span>
        </label>
        <div class="bpm-actions">
          <button type="submit" class="btn btn-primary">{{ 'libelle.bpm.act-simulation.simuler' | texte }}</button>
          @if (effort()) { <button type="button" class="btn btn-secondary" (click)="clear()">{{ 'libelle.bpm.act-simulation.effacer' | texte }}</button> }
        </div>
      </form>

      @if (!effort()) {
        <p class="bv-empty">{{ 'libelle.bpm.act-simulation.saisissez-un-effort-par-periode-pour-com' | texte }}</p>
      } @else {
        <bpm-state [loading]="sim.loading() && !sim.data()" [error]="sim.error()" (retry)="sim.reload()" />
        @if (sim.data(); as p) {
          @if (p.status === 'missing-hypothesis' || !p.keyFigures) {
            <p class="bpm-missing" role="status">
              {{ 'libelle.bpm.act-simulation.non-calculable' | texte }} {{ p.reason ?? 'hypothèses de projection incomplètes.' }}
              @if (savingsProjection() && p.hypotheses.contributionCents === null) {
                <a routerLink="/vision/reperes" [queryParams]="{ reglage: 'savings' }">{{ 'libelle.bpm.act-simulation.fixer-lobjectif-depargne' | texte }}</a>
              } @else {
                <a routerLink="/vision/projection">{{ 'libelle.bpm.act-simulation.completer-dans-patrimoine-et-objectifs' | texte }}</a>
              }
            </p>
          } @else {
            @if (p.hypotheses.startCents === null) {
              <p class="bpm-missing" role="status">{{ 'libelle.bpm.act-simulation.stock-initial-a-renseigner' | texte }}{{ p.hypotheses.stockReason ? ' (' + p.hypotheses.stockReason + ')' : '' }} {{ 'libelle.bpm.act-simulation.cette-projection-n-est-pas-fiable' | texte }}</p>
            }
            <div class="bv-table-scroll">
              <table class="bp-compare">
                <caption class="visually-hidden">{{ 'libelle.bpm.act-simulation.patrimoine-futur-en' | texte }} {{ horizonYear() }} {{ 'libelle.bpm.act-simulation.scenario-de-base-et-simulation' | texte }}</caption>
                <thead>
                  <tr>
                    <th scope="col"></th>
                    <th scope="col">{{ 'libelle.bpm.act-simulation.scenario-de-base' | texte }}</th>
                    <th scope="col">{{ 'libelle.bpm.act-simulation.avec-leffort' | texte }} <span class="chip estimate">{{ 'libelle.bpm.act-simulation.estimation' | texte }}</span></th>
                    <th scope="col">{{ 'libelle.bpm.act-simulation.ecart' | texte }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">{{ 'libelle.bpm.act-simulation.patrimoine-futur-en' | texte }} {{ horizonYear() }} {{ 'libelle.bpm.act-simulation.nominal' | texte }}</th>
                    <td [bpmAmount]="p.baseline?.keyFigures?.nominalAtHorizonCents ?? null">{{ p.baseline?.keyFigures?.nominalAtHorizonCents ?? null | cents }}</td>
                    <td [bpmAmount]="p.keyFigures.nominalAtHorizonCents">{{ p.keyFigures.nominalAtHorizonCents | cents }}</td>
                    <td [bpmAmount]="lastDiff()?.nominalCents" [attr.data-sign]="sign(lastDiff()?.nominalCents ?? null)">{{ lastDiff()?.nominalCents ?? null | signedCents }}</td>
                  </tr>
                  <tr>
                    <th scope="row">{{ savingsProjection() ? 'En euros de départ' : 'En euros d’aujourd’hui' }}</th>
                    <td [bpmAmount]="p.baseline?.rows?.at(-1)?.realCents ?? null">{{ p.baseline?.rows?.at(-1)?.realCents ?? null | cents }}</td>
                    <td [bpmAmount]="p.rows.at(-1)?.realCents ?? null">{{ p.rows.at(-1)?.realCents ?? null | cents }}</td>
                    <td [bpmAmount]="lastDiff()?.realCents" [attr.data-sign]="sign(lastDiff()?.realCents ?? null)">{{ lastDiff()?.realCents ?? null | signedCents }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="bpm-help">{{ 'aide.simulation.hypotheses' | texte }}</p>
            <bpm-series-chart [title]="'libelle.bpm.act-simulation.patrimoine-projete-simulation-et-base' | texte" [categories]="years()" [series]="series()" [formats]="['lines', 'area']" initialFormat="lines" [categoryLabel]="'libelle.commun.annee' | texte" />
            <details class="bpm-limited">
              <summary>{{ 'libelle.bpm.act-simulation.hypotheses-de-la-simulation' | texte }}</summary>
              <dl class="bpm-recap">
                <div><dt>{{ 'libelle.commun.horizon' | texte }}</dt><dd>{{ 'libelle.bpm.act-simulation.an-s' | texte: { nombre: p.hypotheses.horizonYears } }}</dd></div>
                <div><dt>{{ 'libelle.bpm.act-simulation.rendement-annuel' | texte }}</dt><dd>{{ pct(p.hypotheses.ratePct) }}</dd></div>
                <div><dt>{{ 'champ.inflationPct' | chiffre }}</dt><dd>{{ pct(p.hypotheses.inflationPct) }} ({{ p.hypotheses.inflationSource }})</dd></div>
                <div><dt>{{ 'libelle.bpm.act-simulation.apport-de-base' | texte }}</dt><dd [bpmAmount]="p.hypotheses.contributionCents">{{ p.hypotheses.contributionCents | signedCents }} {{ 'libelle.bpm.act-simulation.par' | texte }} {{ cadenceText() }} — {{ p.hypotheses.contributionSource }}</dd></div>
                <div><dt>{{ 'libelle.bpm.act-simulation.effort-simule' | texte }}</dt><dd [bpmAmount]="(p.hypotheses.extraCents ?? 0)">{{ (p.hypotheses.extraCents ?? 0) | signedCents }} {{ 'libelle.bpm.act-simulation.par' | texte }} {{ cadenceText() }}</dd></div>
                <div><dt>{{ 'libelle.bpm.act-simulation.stock-de-depart' | texte }}</dt><dd [bpmAmount]="p.hypotheses.startCents">{{ p.hypotheses.startCents === null ? 'À renseigner' : (p.hypotheses.startCents | cents) }}</dd></div>
              </dl>
            </details>

            @if (!savingsProjection()) { <section class="adopt" aria-labelledby="bp-adopt-title">
              <h3 id="bp-adopt-title">{{ 'libelle.bpm.act-simulation.retenir-ce-scenario' | texte }}</h3>
              <p>{{ 'champ.proposedContributionCents' | chiffre }} : <strong [bpmAmount]="p.hypotheses.proposedContributionCents ?? p.hypotheses.contributionCents ?? 0">{{ p.hypotheses.proposedContributionCents ?? p.hypotheses.contributionCents ?? 0 | cents }}</strong> {{ 'libelle.bpm.act-simulation.par' | texte }} {{ cadenceText() }}.</p>
              <p class="bpm-help">{{ 'aide.simulation.enregistrer' | texte }}</p>
              <button type="button" class="btn btn-secondary" [disabled]="sim.loading() || !!sim.error()" (click)="adopt()">{{ 'libelle.bpm.act-simulation.reprendre-cet-apport-dans-les-hypotheses' | texte }}</button>
            </section> }
          }
        }
      }
    </section>
  `,
  styles: `
    .sim { display: grid; gap: var(--ecart-12); max-width: 32rem; }
    .sim .err { color: var(--status-danger); font-weight: 400; font-size: var(--fs-sm); }
    .bp-sim-label .bpm-help { font-weight: 400; font-size: var(--fs-sm); }
    .adopt { display: grid; gap: var(--ecart-12); padding: var(--ecart-16); border: 1px solid var(--card-border); border-radius: var(--rayon-12); background: var(--soft); }
    .adopt > button { justify-self: start; }
  `,
})
export class BpmActSimulation {
  protected readonly inputValue = inputValue;
  private bpm = inject(BpmApi);
  private ctx = inject(BpmPageContext);
  readonly adoptRequest = output<SimulationAdoption>();
  readonly savingsProjection = input(false);

  /** Effort appliqué (euros, URL). */
  protected effort = computed(() => this.ctx.q('effort')());
  protected draft = linkedSignal(() => this.effort().replace('.', ','));
  protected draftError = computed(() => {
    const v = this.draft().trim();
    if (!v) return null;
    const a = parseAmount(v);
    return typeof a === 'number' ? null : texteDuSite('libelle.bpm.act-simulation.montant-attendu-ex-100-ou-75');
  });
  protected extraEuros = computed(() => {
    const a = parseAmount(this.effort());
    return typeof a === 'number' ? a : null;
  });
  protected extraCents = computed(() => (this.extraEuros() === null ? null : Math.round(this.extraEuros()! * 100)));

  protected sim = bpmLoader(
    () => ({ extra: this.extraEuros(), savings: this.savingsProjection() }),
    ({ extra, savings }) => extra === null || extra === 0
      ? Promise.resolve(null)
      : this.bpm.projection(savings ? { extra, basis: 'savings-goal' } : { extra }),
  );

  protected cadenceText = computed(() => this.savingsProjection() ? 'cycle' : CADENCE_TEXT[this.sim.data()?.hypotheses.cadence ?? ''] ?? '');
  protected years = computed(() => (this.sim.data()?.rows ?? []).map((r) => String(r.year)));
  protected horizonYear = computed(() => this.sim.data()?.rows.at(-1)?.year ?? '');
  protected lastDiff = computed(() => this.sim.data()?.difference?.at(-1) ?? null);
  protected series = computed<ChartSeries[]>(() => {
    const p = this.sim.data();
    if (!p) return [];
    const out: ChartSeries[] = [{ key: 'sim', label: 'Avec l’effort (nominal)', color: 'var(--s-patrimoine)', values: p.rows.map((r) => r.nominalCents), kind: 'line' }];
    if (p.baseline) out.push({ key: 'base', label: texteDuSite('libelle.bpm.act-simulation.scenario-de-base-nominal'), color: 'var(--s-nominal)', values: p.baseline.rows.map((r) => r.nominalCents), kind: 'line', dashed: true });
    return out;
  });
  protected pct = percentText;
  protected sign(v: number | null) {
    return v === null ? null : v < 0 ? 'negative' : v > 0 ? 'positive' : null;
  }

  protected apply(e: Event) {
    e.preventDefault();
    if (this.draftError()) return;
    const a = parseAmount(this.draft());
    this.ctx.setQuery({ effort: typeof a === 'number' && a !== 0 ? String(a) : null }, { replace: true });
  }
  protected clear() {
    this.ctx.setQuery({ effort: null }, { replace: true });
  }

  protected adopt() {
    const projection = this.sim.data();
    if (!projection || projection.status !== 'estimate' || this.sim.loading() || this.sim.error()) return;
    const h = projection.hypotheses;
    this.adoptRequest.emit({ contributionCents: (h.contributionCents ?? 0) + (h.extraCents ?? 0), cadence: h.cadence });
  }
}
