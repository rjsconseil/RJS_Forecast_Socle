import { FigureLabelPipe } from '../../../core/figure-labels';
import { BpmAmount } from './amount';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { BpmRouterLink } from './bpm-router-link';
import { CentsPipe, SignedCentsPipe, ShortDatePipe } from '../../../core/format';
import { BpmApi } from '../data/bpm-api.service';
import { bpmLoader } from './page-context';
import { BpmState } from './state';
import { TextePipe } from '../../../core/textes';
import { inputValue } from '../../../shared/dom-events';

@Component({
  selector: 'bpm-financial-outlook',
  imports: [TextePipe, FigureLabelPipe, BpmAmount, BpmRouterLink, CentsPipe, SignedCentsPipe, ShortDatePipe, BpmState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './financial-outlook.scss',
  template: `
    <section class="outlook" [id]="anchor()" [attr.aria-labelledby]="anchor() + '-title'">
      <header><div><span class="eyebrow">{{ 'libelle.bpm.financial-outlook.realise-annonce-prevision' | texte }}</span><h2 [id]="anchor() + '-title'">{{ 'libelle.bpm.financial-outlook.ce-qui-reste-apres-vos-depenses-prevues' | texte }}</h2><p>{{ 'libelle.bpm.financial-outlook.le-quotidien-et-les-taches-de-projets-su' | texte }}</p></div><label>{{ 'libelle.commun.horizon' | texte }}<select [value]="horizon()" (change)="horizon.set(+inputValue($event))"><option value="3">{{ 'libelle.bpm.financial-outlook.3-cycles' | texte }}</option><option value="6">{{ 'libelle.bpm.financial-outlook.6-cycles' | texte }}</option><option value="12">{{ 'libelle.bpm.financial-outlook.12-cycles' | texte }}</option></select></label></header>
      <bpm-state [loading]="report.loading()" [error]="report.error()" (retry)="report.reload()" />
      @if (report.data(); as d) {
        <dl class="outlook-overview"><div><dt>{{ 'bpm.patrimoineDisponible' | chiffre }}</dt><dd [bpmAmount]="d.stockCents">{{ d.stockCents | signedCents }}</dd><small>{{ 'libelle.bpm.financial-outlook.validations-deja-prises-en-compte' | texte }}</small></div><div><dt>{{ 'libelle.bpm.financial-outlook.resultat-prevu-du-cycle-courant' | texte }}</dt><dd [bpmAmount]="d.cycles[0]?.expectedCents">{{ d.cycles[0]?.expectedCents ?? null | signedCents }}</dd><small>{{ 'libelle.bpm.financial-outlook.achats-et-gains-de-taches-annonces-inclu' | texte }}</small></div><div><dt>{{ 'libelle.bpm.financial-outlook.patrimoine-estime-apres' | texte }} {{ d.cycles.length }} {{ 'libelle.bpm.financial-outlook.cycles' | texte }}</dt><dd [bpmAmount]="lastStock()">{{ lastStock() | signedCents }}</dd><small>{{ 'libelle.bpm.financial-outlook.apres-clotures-et-mouvements-directs-pre' | texte }}</small></div></dl>
        @if (d.reason) { <p>{{ d.reason }} <a routerLink="/app/reglages/cycle">{{ 'libelle.bpm.financial-outlook.fixer-le-cycle' | texte }}</a></p> }
        @if (d.waiting.length) { <details class="outlook-waiting"><summary>{{ 'libelle.bpm.financial-outlook.cycle-s-passe-s-a-cloturer' | texte: { nombre: d.waiting.length } }} <span [bpmAmount]="d.waitingCents">{{ d.waitingCents | signedCents }}</span></summary><p>{{ 'libelle.bpm.financial-outlook.leurs-resultats-realises-sont-inclus-une' | texte }}</p><ul>@for (w of d.waiting; track w.period.key) { <li><a routerLink="/projet-de-vie/cloture" [queryParams]="{period:w.period.key}">{{ w.period.label }}</a><strong [bpmAmount]="w.resultCents">{{ w.resultCents | signedCents }}</strong></li> }</ul></details> }
        <div class="outlook-cycles">@for (c of d.cycles; track c.period.key) {
          <details class="outlook-cycle">
            <summary><span><strong>{{ c.period.label }}</strong><small>{{ c.period.start | shortDate }} → {{ c.period.end | shortDate }}</small></span><span><small>{{ 'libelle.bpm.financial-outlook.resultat-prevu' | texte }}</small><strong [bpmAmount]="c.expectedCents">{{ c.expectedCents | signedCents }}</strong></span><span><small>{{ 'bpm.patrimoineFinPeriode' | chiffre }}</small><strong [bpmAmount]="c.stockAfterCents">{{ c.stockAfterCents | signedCents }}</strong></span><span aria-hidden="true">＋</span></summary>
            <div class="outlook-details"><dl><div><dt>{{ 'libelle.bpm.financial-outlook.resultat-deja-valide' | texte }}</dt><dd [bpmAmount]="c.actualCents">{{ c.actualCents | signedCents }}</dd></div><div><dt>{{ 'libelle.bpm.financial-outlook.quotidien-restant-entrees-depenses' | texte }}</dt><dd><span [bpmAmount]="c.lifeIncomeCents" bpmFlow="income">{{ c.lifeIncomeCents | cents }}</span> / <span [bpmAmount]="c.lifeChargeCents" bpmFlow="charge">{{ c.lifeChargeCents | cents }}</span></dd></div><div><dt>{{ 'libelle.bpm.financial-outlook.taches-annoncees-sur-le-cycle-gains-depe' | texte }}</dt><dd><span [bpmAmount]="c.projectIncomeCents" bpmFlow="income">{{ c.projectIncomeCents | cents }}</span> / <span [bpmAmount]="c.projectChargeCents" bpmFlow="charge">{{ c.projectChargeCents | cents }}</span></dd></div><div><dt>{{ 'libelle.bpm.financial-outlook.taches-annoncees-sur-le-patrimoine-gains' | texte }}</dt><dd><span [bpmAmount]="c.wealthIncomeCents" bpmFlow="income">{{ c.wealthIncomeCents | cents }}</span> / <span [bpmAmount]="c.wealthChargeCents" bpmFlow="charge">{{ c.wealthChargeCents | cents }}</span></dd></div></dl>
              @if (c.projects.length) { <h3>{{ 'libelle.bpm.financial-outlook.quels-projets-font-evoluer-ces-montants' | texte }}</h3><ul>@for (p of c.projects; track p.projectId) { <li><a [routerLink]="['/app/gestion-projet',p.projectId,'budget']">{{ p.name }}</a><span>{{ 'libelle.bpm.financial-outlook.cycle' | texte }} <span [bpmAmount]="p.cycleCents">{{ p.cycleCents | signedCents }}</span></span><span>{{ 'champ.stockCents' | chiffre }} <span [bpmAmount]="p.patrimoineCents">{{ p.patrimoineCents | signedCents }}</span></span></li> }</ul> }
              <p>{{ 'libelle.bpm.financial-outlook.patrimoine-estime' | texte }} {{ c.stockBeforeCents | signedCents }} {{ 'libelle.bpm.financial-outlook.resultat-du-cycle-gains-directs-depenses' | texte }}</p>
            </div>
          </details>
        }</div>
        <footer><p>{{ 'libelle.bpm.financial-outlook.prevision-fondee-sur-les-operations-enre' | texte }}</p><a routerLink="/calendrier-budget">{{ 'libelle.bpm.financial-outlook.replanifier-les-evenements' | texte }}</a><a routerLink="/vision/projection">{{ 'libelle.bpm.financial-outlook.scenario-patrimonial-a-long-terme' | texte }}</a></footer>
      }
    </section>
  `,
})
export class BpmFinancialOutlookPanel {
  protected readonly inputValue = inputValue;
  readonly anchor = input('bpm-outlook');
  protected readonly horizon = signal(3);
  private readonly api = inject(BpmApi);
  protected readonly report = bpmLoader(this.horizon, h => this.api.financialOutlook(h));
  protected readonly lastStock = computed(() => this.report.data()?.cycles.at(-1)?.stockAfterCents ?? null);
}
