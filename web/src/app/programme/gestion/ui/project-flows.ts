import { BpmAmount } from './amount';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { BpmRouterLink } from './bpm-router-link';
import { CentsPipe, shortDate, SignedCentsPipe, ShortDatePipe } from '../../../core/format';
import type { RegisterLine } from '../tampon';
import { BpmState } from './state';
import { BpmLineDetail } from './line-detail';
import { TextePipe } from '../../../core/textes';
import { inputValue } from '../../../shared/dom-events';
import { BpmProjectFlowsRelais } from './project-flows.relais';

/** Même lecture des origines sur le cycle, le patrimoine et la fiche d'un projet : Présentation pure. */
@Component({
  selector: 'bpm-project-flows',
  imports: [TextePipe, BpmAmount, BpmRouterLink, CentsPipe, SignedCentsPipe, ShortDatePipe, BpmState, BpmLineDetail],
  providers: [BpmProjectFlowsRelais],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './project-flows.scss',
  template: `
    <section class="flow-panel" [id]="anchor()" [attr.aria-labelledby]="anchor() + '-title'">
      <header><div><span class="eyebrow">{{ 'libelle.projets.flux.origine-des-mouvements-projets-de-la-vie' | texte }}</span><h2 [id]="anchor() + '-title'">{{ title() }}</h2><p>{{ source() === 'cycle' ? 'Le cycle d’imputation porte seul la charge ou le gain. Le cycle d’annonce et celui du paiement en gardent la trace.' : source() === 'patrimoine' ? 'Les mouvements validés ci-dessous sont déjà compris dans le stock. Les enveloppes et les parts n’y sont jamais prélevées.' : 'Pour chaque achat ou gain : sa tâche, sa date et sa destination financière.' }}</p></div>
        @if (source() === 'cycle') { <a routerLink="/vision" fragment="wealth-project-flows">{{ 'libelle.projets.flux.prelevements-sur-le-patrimoine' | texte }}</a> }
        @else { <a routerLink="/projet-de-vie/cloture" fragment="cycle-project-flows">{{ 'libelle.projets.flux.imputations-au-cycle' | texte }}</a> }
      </header>
      <bpm-state [loading]="report.loading() && !report.data()" [error]="report.error()" (retry)="report.reload()" />
      @if (report.data(); as d) {
        <p class="flow-scope">{{ source() === 'cycle' ? (d.context.period?.label ?? 'Cycle à configurer') : 'Cumul validé au ' + dateText(d.to) }} · {{ 'libelle.commun.projet-s' | texte: { nombre: d.projects.length } }}</p>
        <dl class="flow-totals"><div><dt>{{ 'libelle.projets.flux.depenses-validees' | texte }}</dt><dd [bpmAmount]="d.totals.paidCents" bpmFlow="charge">{{ d.totals.paidCents | cents }}</dd></div><div><dt>{{ 'libelle.projets.flux.gains-et-remboursements' | texte }}</dt><dd [bpmAmount]="d.totals.receivedCents" bpmFlow="income">{{ d.totals.receivedCents | cents }}</dd></div><div [class.negative]="d.totals.netCents < 0"><dt>{{ source() === 'patrimoine' ? 'Effet net sur le stock' : source() === 'cycle' ? 'Effet net sur le résultat' : 'Effet net des flux' }}</dt><dd [bpmAmount]="d.totals.netCents">{{ d.totals.netCents | signedCents }}</dd></div></dl>
        @if (source() === 'all') { <div class="flow-destinations"><a routerLink="/projet-de-vie/cloture">{{ 'libelle.projets.flux.cycles' | texte }} <span [bpmAmount]="d.bySource.cycle.netCents">{{ d.bySource.cycle.netCents | signedCents }}</span></a><a routerLink="/vision" fragment="wealth-project-flows">{{ 'libelle.projets.flux.patrimoine' | texte }} <span [bpmAmount]="d.bySource.patrimoine.netCents">{{ d.bySource.patrimoine.netCents | signedCents }}</span></a></div> }
        @if (d.projects.length > 1 && !projectId()) {
          <label class="flow-filter">{{ 'libelle.projets.flux.projet-a-examiner' | texte }} <select [value]="selectedProject()" (change)="selectedProject.set(inputValue($event))"><option value="">{{ 'libelle.projets.flux.tous-les-projets' | texte }}</option>@for (p of d.projects; track p.id) { <option [value]="p.id" [selected]="p.id === selectedProject()">{{ p.name }}</option> }</select><small>{{ 'libelle.projets.flux.les-trois-chiffres-ci-dessus-portent-sur' | texte }}</small></label>
        }
        <div class="flow-origins">
          @for (p of visibleProjects(); track p.id) {
            <details class="flow-project" [open]="!!projectId() || !!selectedProject()">
              <summary><span><strong>{{ p.name }}</strong><small>{{ 'libelle.projets.flux.flux-valide-s' | texte: { nombre: p.count } }} {{ 'libelle.projets.flux.annonce-s' | texte: { nombre: p.pendingCount } }}</small></span><span class="flow-net" [bpmAmount]="p.netCents">{{ p.netCents | signedCents }}</span></summary>
              <a class="flow-project-link" [routerLink]="['/app/gestion-projet', p.coreProjectId, 'budget']">{{ 'libelle.projets.flux.ouvrir-le-budget-et-les-taches-de-ce-pro' | texte }}</a>
              <ul class="flow-lines">@for (l of lines(p.id); track l.id) {
                <li><button type="button" class="flow-open" (click)="lineId.set(l.id)"><strong>{{ l.label }}</strong><span>{{ l.taskTitle ?? 'Tâche historique non renseignée' }} · {{ l.costCenterLabel }}</span></button><span class="flow-amount" [bpmAmount]="l.realizedCents" [bpmFlow]="l.direction">{{ l.realizedCents | cents }}</span><div class="flow-dates"><span>{{ 'libelle.commun.prevu-2' | texte }} {{ l.plannedDate | shortDate }}</span><span>{{ l.direction === 'income' ? 'Reçu' : 'Payé' }} {{ l.realizedDate | shortDate }}</span><strong>{{ 'libelle.projets.flux.source-impute' | texte: { source: l.fundingSource === 'patrimoine' ? 'Patrimoine' : 'Cycle', date: (l.accountingDate | shortDate) } }}</strong></div></li>
              } @empty { <li class="flow-empty">{{ 'libelle.projets.flux.aucun-flux-valide-pour-ce-projet-sur-ce' | texte }}</li> }</ul>
              @if (pending(p.id).length) { <div class="flow-pending"><h3>{{ 'libelle.projets.flux.a-valider-sans-effet-sur-le-realise' | texte }}</h3><ul class="flow-lines">@for (l of pending(p.id); track l.id) { <li><button type="button" class="flow-open" (click)="lineId.set(l.id)"><strong>{{ l.label }}</strong><span>{{ l.taskTitle ?? 'Tâche à préciser' }} · {{ l.fundingSource === 'patrimoine' ? 'Patrimoine proposé' : 'Cycle proposé' }}</span></button><span><span [bpmAmount]="l.plannedCents" [bpmFlow]="l.direction">{{ l.plannedCents | cents }}</span> · {{ l.plannedDate | shortDate }}</span></li> }</ul></div> }
            </details>
          } @empty { <p class="flow-empty">{{ 'libelle.projets.flux.aucun-flux-de-projet-sur-ce-perimetre-at' | texte }}</p> }
        </div>
        @if (d.totals.pendingCount) { <p class="flow-note">{{ 'libelle.projets.flux.encore-annonce' | texte }} <span [bpmAmount]="d.totals.pendingPaidCents" bpmFlow="charge">{{ d.totals.pendingPaidCents | cents }}</span> {{ 'libelle.projets.flux.de-depenses-et' | texte }} <span [bpmAmount]="d.totals.pendingReceivedCents" bpmFlow="income">{{ d.totals.pendingReceivedCents | cents }}</span> {{ 'libelle.projets.flux.de-gains-jusquau' | texte }} {{ d.pendingUntil | shortDate }}{{ 'libelle.projets.flux.la-destination-proposee-reste-a-confirme' | texte }}</p> }
        @if (d.announcementTrace.length || d.paymentTrace.length) {
          <details class="flow-traces"><summary>{{ 'libelle.projets.flux.annonce-ou-paye-ici-impute-a-un-autre-cy' | texte }}</summary><p>{{ 'libelle.projets.flux.ces-traces-sont-exclues-des-totaux-de-ce' | texte }}</p>
            @for (l of traces(); track l.id) { <p><button type="button" class="flow-open" (click)="lineId.set(l.id)">{{ l.label }} · {{ l.budgetName }}</button> · <span [bpmAmount]="l.realizedCents" [bpmFlow]="l.direction">{{ l.realizedCents | cents }}</span> {{ 'libelle.commun.prevu' | texte }} {{ l.plannedDate | shortDate }}{{ 'libelle.projets.flux.paye' | texte }} {{ l.realizedDate | shortDate }}{{ 'libelle.projets.flux.impute-2' | texte }} {{ l.accountingDate | shortDate }}</p> }
          </details>
        }
      }
    </section>
    @if (lineId(); as id) { <bpm-line-detail [lineId]="id" [period]="period()" (closed)="lineId.set(null)" (saved)="report.reload()" (edit)="edit($event)" /> }
  `,
})
export class BpmProjectFlowsPanel {
  protected readonly inputValue = inputValue;
  readonly source = input<'cycle' | 'patrimoine' | 'all'>('cycle');
  readonly period = input<string | undefined>(undefined);
  readonly projectId = input<string | undefined>(undefined);
  readonly anchor = input('cycle-project-flows');
  private readonly relais = inject(BpmProjectFlowsRelais);
  protected readonly report = this.relais.creerLecture(() => ({ source: this.source(), period: this.period(), projectId: this.projectId() }));
  protected readonly title = computed(() => this.source() === 'cycle' ? texteDuSite('libelle.projets.flux.ce-que-les-projets-imputent-a') : this.source() === 'patrimoine' ? texteDuSite('libelle.projets.flux.ce-que-les-projets-prelevent-et') : texteDuSite('libelle.projets.flux.ou-passent-les-depenses-et-les'));
  /** Le filtre ne vaut que pour la période et la source lues : le projet choisi peut manquer ailleurs. */
  protected readonly selectedProject = linkedSignal({ source: () => `${this.source()}|${this.period() ?? ''}`, computation: () => '' });
  protected readonly lineId = signal<string | null>(null);
  protected readonly visibleProjects = computed(() => this.report.data()?.projects.filter(p => !this.selectedProject() || p.id === this.selectedProject()) ?? []);
  protected readonly traces = computed(() => [...new Map([...(this.report.data()?.announcementTrace ?? []), ...(this.report.data()?.paymentTrace ?? [])].map(l => [l.id, l])).values()]);
  protected lines(id: string) { return this.report.data()?.lines.filter(l => l.budgetId === id) ?? []; }
  protected pending(id: string) { return this.report.data()?.pending.filter(l => l.budgetId === id) ?? []; }
  protected dateText(value: string) { return shortDate(value); }
  protected edit(line: RegisterLine) {
    const project = this.report.data()?.projects.find(p => p.id === line.budgetId);
    if (project) { this.lineId.set(null); this.relais.ouvrirEdition(project.coreProjectId, line); }
  }
}
