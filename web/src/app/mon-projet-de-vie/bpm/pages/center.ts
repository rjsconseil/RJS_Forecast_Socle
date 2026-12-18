import { BpmAmount } from '../ui/amount';
import { textesALaLecture, texteDuSite } from '../../../core/rjsf-texte/textes';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, type ParamMap } from '@angular/router';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { publishObjectLabel } from '../../../plan/plan-context';
import { CentsPipe, ShortDatePipe } from '../../../core/format';
import { MetricTilesComponent } from '../../../shared/metric-tiles.component';
import { BpmCapChart, BpmCapGauge, BpmLineDetail, BpmEntryFlow, BpmPageContext, BpmPageFrame, BpmState, BpmQuickSettle } from '../ui';
import { BpmCapDialog } from '../ui/cap-dialog';
import { TextePipe } from '../../../core/textes';
import type { RegisterLine } from '../../../platform/connexion';
import { BpmCenterController } from './center.controller';

export interface CenterBackLink { label: string; link: string; query?: Record<string, string>; direct?: boolean }

/** Page d'où l'on vient (`?from=`) : le lien du bandeau remonte vers elle, nommée comme dans le menu. */
const ORIGINS: Record<string, { label: string; link: string }> = textesALaLecture({
  'tableau-de-bord': { label: 'libelle.quotidien.vues.tableau-de-bord', link: '/tableau-de-bord' },
  piloter: { label: 'libelle.quotidien.vues.tableau-de-bord', link: '/tableau-de-bord' },
  depenses: { label: 'libelle.navigation.ecrans.registre-de-flux', link: '/depenses/registre' },
  entrees: { label: 'libelle.navigation.ecrans.registre-de-flux', link: '/tableau-de-bord/entrees' },
  'projet-de-vie': { label: 'libelle.budget.poste.gestion-du-projet-de-vie', link: '/projet-de-vie' },
  plafonds: { label: 'libelle.budget.plafonds.plafonds', link: '/plafonds' },
});

/**
 * Détail d'un centre de coûts (ou d'une source d'entrées), sur la page dédiée source
 * `bpm-money-detail` : payé, restant prévu, plafond facultatif, marge ou dépassement, part des
 * entrées ou des dépenses, opérations et échéances de la période. La précision du centre ou de la
 * note passe par l'éditeur partagé (portée annoncée pour une récurrence).
 */
@Component({
  selector: 'bpm-page-center',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, BpmAmount, BpmQuickSettle, BpmRouterLink, BpmPageFrame, BpmState, BpmCapChart, BpmCapGauge, BpmCapDialog, BpmLineDetail, BpmEntryFlow, MetricTilesComponent, CentsPipe, ShortDatePipe],
  providers: [BpmPageContext],
  styleUrls: ['../ref-styles/bpm-pages.scss', '../ref-styles/bpm-money.scss', '../ref-styles/bpm-money-detail.page.scss', './bpm-money-page.scss'],
  template: `
    <bpm-page
      [back]="backLink()"
      [title]="title()"
      pageClass="bpm-money bpm-money-detail"
      [lead]="lead()" [focus]="pageFocus()" [result]="capNotice() ? { message: capNotice()!.text, tone: capNotice()!.error ? 'danger' : 'success' } : message() ? { message: message()!, tone: 'success' } : null" [toolsLabel]="'libelle.budget.poste.ouvrir-le-poste' | texte"
      [context]="read.data()?.context"
      [periodKey]="ctx.period()"
      [periodNav]="true"
      (periodChange)="ctx.setQuery({ period: $event })"
    >
      @if (nextLine(); as line) { <button primary type="button" class="app-hero-action" (click)="reviewNext()">{{ (isIncome() ? 'libelle.budget.poste.v2.verifier-reception' : 'libelle.budget.poste.v2.verifier-reglement') | texte: { nom: line.label } }}</button> }
      <button actions type="button" class="btn btn-secondary" (click)="openCreate()" [disabled]="!read.data()">＋ {{ isIncome() ? 'Saisir une entrée dans ce poste' : 'Saisir une dépense dans ce poste' }}</button>
      @if (!isIncome() && read.data()?.cap; as m) {
        <button actions type="button" class="btn btn-secondary" (click)="capOpen.set(true)">{{ m.capCents === null ? 'Fixer un plafond' : 'Modifier le plafond' }}</button>
      }

      <div class="bpm-money bpm-money-body bpm-money-detail" data-tone="budget">
        <bpm-state [loading]="read.loading() && !read.data()" [error]="read.error()" (retry)="read.reload()" />

        @if (read.data(); as d) {
          <section data-bpm-frame="metrics" [attr.aria-label]="'libelle.budget.poste.chiffres-de-la-ligne' | texte">
            <rjs-metric-tiles variant="instrument" [label]="'libelle.budget.poste.chiffres-de-la-ligne' | texte" [tiles]="tiles()" />
          </section>

          @if (message()) {
            <p class="bmd-message" role="status">{{ message() }} <button type="button" class="bmd-precise-open" (click)="message.set(null)">{{ 'libelle.commun.fermer' | texte }}</button></p>
          }
          <p class="bmd-note-banner">
            @if (clickableCap()) { <strong>{{ d.center.label }}</strong> }
            <span class="chip">{{ d.center.directionLabel }}</span>
            <span class="chip">{{ d.center.standard ? 'Poste standard' : 'Poste personnel' }}</span>
            {{ d.basis.label }}
          </p>
          <p class="bpm-help">{{ d.selection }}</p>

          @if (!isIncome()) {
            <section class="bm-statement bmd-caps" aria-labelledby="bmd-cap-title" data-ui-pattern="panel" data-bpm-frame="chart">
              <header class="bmd-caps-head">
                <h2 id="bmd-cap-title">{{ 'libelle.budget.poste.plafond-et-marge' | texte }}</h2>
                @if (d.cap; as m) {
                  @if (clickableCap()) {
                    <button type="button" class="bmd-cap-trigger" aria-haspopup="dialog" (click)="capOpen.set(true)"
                      [attr.aria-label]="(m.capCents === null ? 'libelle.budget.mouvements.fixer-plafond' : 'libelle.budget.mouvements.modifier-plafond') | texte: { nom: d.center.label }">
                      @if (m.capCents === null) {
                        {{ 'libelle.budget.plafonds.fixer-un-plafond' | texte }}
                      } @else {
                        <bpm-cap-gauge [measure]="m" />
                      }
                    </button>
                  } @else {
                    <bpm-cap-gauge [measure]="m" />
                  }
                }
              </header>
              <bpm-cap-chart [rows]="capRows()" />

              <p class="bpm-help">{{ 'aide.poste.engage' | texte }}</p>
              @if (plafondsQuery(); as pq) {
                <p class="bpm-help"><a [routerLink]="[]" [queryParams]="pq" queryParamsHandling="merge">{{ 'libelle.budget.poste.les-plafonds-de-tous-les-postes' | texte }}</a></p>
              } @else {
                <p class="bpm-help"><a routerLink="/plafonds" [queryParams]="ctx.carry()">{{ 'libelle.budget.poste.les-plafonds-de-tous-les-postes' | texte }}</a></p>
              }
            </section>
          }

          <section class="bm-statement" aria-labelledby="bmd-entries-title" data-ui-pattern="panel">
            <h2 id="bmd-entries-title">{{ isIncome() ? 'Reçus dans la période' : 'Paiements de la période' }} <span class="bmd-count">({{ settled().length }})</span></h2>
            @if (!settled().length) {
              <p class="bm-empty">
                {{ 'libelle.budget.poste.aucun-montant-reel-sur-cette-periode' | texte }}
                @if (!d.lines.length) {
                  <button type="button" class="bmd-precise-open" (click)="openCreate()">{{ isIncome() ? 'Ajouter une entrée' : 'Ajouter une charge' }}</button>
                }
              </p>
            } @else {
              <ul class="bmd-entries">
                @for (l of settled(); track l.id) {
                  <li class="bmd-entry" [class.is-editing]="isSelected(l)">
                    <div class="bmd-entry-main">
                      <time [attr.datetime]="l.realizedDate ?? l.plannedDate">{{ (l.realizedDate ?? l.plannedDate) | shortDate }}</time>
                      <span class="bmd-entry-title">
                        <strong>{{ l.label }}</strong>
                        <small>{{ 'libelle.budget.poste.v2.ligne-prevue' | texte: { budget: budgetOf(l), date: l.plannedDate, rythme: rythmeOf(l) } }} <span [bpmAmount]="l.plannedCents" [bpmFlow]="l.direction">{{ l.plannedCents | cents }}</span></small>
                      </span>
                      <span class="bmd-entry-amount" [bpmAmount]="l.realizedCents" [bpmFlow]="l.direction">{{ l.realizedCents === null ? '—' : (l.realizedCents | cents) }}</span>
                      <a class="bmd-precise-open" [routerLink]="[]" [queryParams]="lineQuery(l)" queryParamsHandling="merge" [attr.aria-label]="'Ouvrir le détail : ' + l.label">{{ 'libelle.budget.poste.ouvrir-le-detail' | texte }}</a>
                    </div>
                    @if (l.note) {
                      <p class="bmd-entry-note"><span>{{ 'libelle.budget.poste.note' | texte }}</span> {{ l.note }}</p>
                    }
                  </li>
                }
              </ul>
            }
          </section>

          @if (open().length) {
            <section class="bm-statement" aria-labelledby="bmd-pending-title" data-ui-pattern="panel">
              <h2 id="bmd-pending-title">{{ (isIncome() ? 'libelle.budget.poste.v2.encore-attendu' : 'libelle.budget.poste.v2.encore-prevu') | texte }} <span class="bmd-count">({{ open().length }})</span></h2>
              <p class="bpm-help">
                {{ 'libelle.budget.poste.echeance-s-restant-prevu' | texte: { nombre: open().length } }} <span [bpmAmount]="d.center.remainingCents" [bpmFlow]="isIncome() ? 'income' : 'charge'">{{ d.center.remainingCents | cents }}</span>{{ 'libelle.budget.poste.ces-echeances-suivent-leur-date-prevue-l' | texte }}
              </p>
              <ul class="bmd-rest-lines">
                @for (l of open(); track l.id) {
                  <li [attr.data-due]="l.status === 'late' || l.status === 'due' || null" [class.is-selected]="isSelected(l)">
                    <span>
                      {{ l.plannedDate | shortDate }} · {{ l.label }}
                      <small>@if (l.cadence !== 'once') { · {{ l.cadenceLabel }} }@if (l.taskTitle) { · {{ l.taskTitle }} }</small>
                      @if (l.status === 'late' || l.status === 'due') {
                        <em class="bmd-late">{{ l.status === 'late' ? 'en retard' : 'aujourd’hui' }}</em>
                      } @else if (l.status === 'unrealized') {
                        <em class="bmd-late">{{ l.statusLabel }}</em>
                      }
                    </span>
                    <span class="bmd-pending-end">
                      <span [bpmAmount]="l.plannedCents" [bpmFlow]="l.direction">{{ l.plannedCents | cents }}</span>
                      <bpm-quick-settle [line]="l" (detail)="ctx.setQuery(lineQuery(l))" />
                      <a class="bmd-precise-open" [routerLink]="[]" [queryParams]="lineQuery(l)" queryParamsHandling="merge" [attr.aria-label]="'Ouvrir le détail : ' + l.label">{{ 'libelle.budget.poste.ouvrir-le-detail' | texte }}</a>
                    </span>
                  </li>
                }
              </ul>
            </section>
          }

          @if (unrealized().length) {
            <section class="bm-statement" aria-labelledby="bmd-unrealized-title" data-ui-pattern="panel">
              <h2 id="bmd-unrealized-title">{{ 'libelle.budget.poste.non-realisees-a-la-cloture' | texte }} <span class="bmd-count">({{ unrealized().length }})</span></h2>
              <p class="bpm-help">{{ 'aide.poste.echeancesClose' | texte }}</p>
              <ul class="bmd-rest-lines">
                @for (l of unrealized(); track l.id) {
                  <li><span>{{ l.plannedDate | shortDate }} · {{ l.label }}<small>{{ l.statusLabel }}</small></span><span class="bmd-pending-end"><span [bpmAmount]="l.plannedCents" [bpmFlow]="l.direction">{{ l.plannedCents | cents }}</span><a class="bmd-precise-open" [routerLink]="[]" [queryParams]="lineQuery(l)" queryParamsHandling="merge" [attr.aria-label]="'Ouvrir le détail : ' + l.label">{{ 'libelle.budget.poste.ouvrir-le-detail' | texte }}</a></span></li>
                }
              </ul>
            </section>
          }

          <details class="bpm-disclosure bm-statement" aria-labelledby="bmd-precise-title" data-ui-pattern="panel">
            <summary><h2 id="bmd-precise-title">{{ 'libelle.budget.poste.preciser-le-poste-ou-la-note-d-une-opera' | texte }}</h2></summary>
            <div class="bpm-disclosure-body">
              <p class="bpm-help">{{ 'aide.poste.modifier' | texte }}</p>
              @if (plafondsQuery()) {
                <p class="bpm-help">{{ 'aide.poste.sansPoste' | texte }} <a [routerLink]="[]" [queryParams]="noneQuery()">{{ 'libelle.budget.poste.poste-a-preciser' | texte }}</a>.</p>
              } @else {
                <p class="bpm-help">{{ 'aide.poste.sansPoste' | texte }} <a routerLink="/depenses/registre" [queryParams]="noneQuery()">{{ 'libelle.budget.poste.poste-a-preciser' | texte }}</a>.</p>
              }
            </div>
          </details>
        }
      </div>
    </bpm-page>

    @if (read.data(); as d) { <bpm-entry-flow [budgets]="d.context.budgets" [defaults]="defaults()" (saved)="onSaved($event)" /> }
    @if (capOpen() && read.data()?.cap; as m) {
      <bpm-cap-dialog [centers]="[m]" [initialRef]="m.ref" [revision]="read.data()!.lifeBudget.revision" [levels]="read.data()!.levels" [periodLabel]="read.data()!.context.period?.label ?? 'ce cycle'" (closed)="capOpen.set(false)" (saved)="onCapSaved($event)" />
    }
    <!-- L'éditeur et le détail sont indépendants : le clic sur une ligne ouvre toujours son détail (audit A01). -->
    @if (selectedId()) {
      <bpm-line-detail [lineId]="selectedId()!" [period]="ctx.period()" (closed)="closeDetail()" (edit)="openEdit($event)" />
    }
  `,
  styles: `
    :host { display: block; }
    .bmd-note-banner { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ecart-8); }
    .bm-empty .bmd-precise-open { margin-inline-start: var(--ecart-12); }
    .bmd-caps { display: grid; gap: var(--ecart-12); }
    .bmd-caps-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ecart-8); }
    .bmd-caps-head h2 { margin: 0; }
    .bmd-cap-trigger {
      cursor: pointer; color: var(--astra-iris, var(--app-accent)); background: transparent;
      font: inherit; border: 0; border-radius: var(--radius-sm); padding: var(--ecart-6);
    }
    .bmd-cap-trigger:hover, .bmd-cap-trigger:focus-visible { background: var(--soft); outline: 1px solid currentColor; }
  `,
})
export class BpmCenterPage extends BpmCenterController {
  readonly refFromQuery = input(false);
  readonly voletOrigin = input<((query: ParamMap) => CenterBackLink) | null>(null);
  readonly plafondsQuery = input<Record<string, string | null> | null>(null);
  readonly clickableCap = input(false);
  readonly titleFallbackKey = input<string | null>(null);
  readonly leadFallbackKey = input<string | null>(null);

  protected readonly ref = computed(() => this.refFromQuery() ? this.ctx.q('poste')() : (this.ctx.params().get('poste') ?? ''));
  protected override defaultTitleKey() { return this.titleFallbackKey() ?? super.defaultTitleKey(); }
  protected override defaultLeadKey() { return this.leadFallbackKey() ?? super.defaultLeadKey(); }
  protected budgetOf(l: RegisterLine) {
    return l.budgetRole === 'life' ? texteDuSite('libelle.budget.poste.v2.budget-du-projet-de-vie') : (l.budgetName ?? '');
  }
  protected rythmeOf(l: RegisterLine) {
    return l.cadence !== 'once' ? ' · ' + l.cadenceLabel : '';
  }

  private readonly router = inject(Router);
  private readonly framed = publishObjectLabel(
    () => (!this.refFromQuery() && this.ref() ? this.router.createUrlTree(['/argent/postes', this.ref()]).toString() : null),
    () => { const c = this.read.data()?.center; return c ? (c.direction === 'income' ? `Source ${c.label}` : `Poste ${c.label}`) : null; },
  );
  protected origin = computed(() => ORIGINS[this.ctx.q('from')()] ?? ORIGINS['tableau-de-bord']);
  protected backLink = computed<CenterBackLink>(() => {
    const custom = this.voletOrigin();
    if (custom) return custom(this.ctx.query());
    const o = this.origin();
    return { label: o.label, link: o.link, query: this.ctx.carry(), direct: true };
  });
}
