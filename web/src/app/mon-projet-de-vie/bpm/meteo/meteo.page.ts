import { BpmAmount } from '../ui/amount';
import { texteDuSite, textesALaLecture } from '../../../core/rjsf-texte/textes';
import { BpmFinancialOutlookPanel } from '../ui/financial-outlook';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { of } from 'rxjs';
import { RecetteContext } from '../../../core/api.service';
import { BpmApi } from '../data/bpm-api.service';
import { ForecastItem, MeteoSection, SignalHealth } from '../data/bpm-meteo.models';
import { cents, CentsPipe, ShortDatePipe, SignedCentsPipe, PercentPipe } from '../../../core/format';
import { injectPageWorkspace } from '../../../plan/page-workspace';
import { planZone, sectionMark, zoneSections } from '../../../plan/site-plan';
import { projectLink } from '../bpm.screens';
import { bpmLoader, BpmPageContext, BpmPageFrame, BpmState } from '../ui';
import { listeDuSite } from '../../../core/listes';
import { TextePipe } from '../../../core/textes';
import { TargetNavigation, type ResolvedTarget, type SemanticTarget } from '../../../platform/target';

type MeteoView = 'wealth' | 'home' | 'life' | 'projects' | 'forecast' | 'trends' | 'reading';

const LEAD: Record<MeteoView, string> = textesALaLecture({
  wealth: 'libelle.bpm.meteo-page.le-stock-disponible-les-mouvements-des',
  home: 'libelle.bpm.meteo-page.le-temps-quil-fait-sur-vos',
  life: 'libelle.bpm.meteo-page.chaque-volet-du-projet-de-vie',
  projects: 'libelle.bpm.meteo-page.les-signaux-de-la-gestion-de',
  forecast: 'libelle.bpm.meteo-page.ce-qui-arrive-dans-les-30',
  trends: 'libelle.bpm.meteo-page.la-meteo-de-chaque-cycle-dapres',
  reading: 'libelle.bpm.meteo-page.une-seule-regle-fait-la-meteo',
});
const KIND_LABEL = listeDuSite<ForecastItem['kind']>('previsions.nature');
/** Ce que lit chaque signal : la page « Lire la météo » le dit en clair. */
const SOURCES: { section: string; items: [string, string][] }[] = textesALaLecture([
  { section: 'Patrimoine', items: [['libelle.bpm.meteo-page.stock-disponible', 'libelle.bpm.meteo-page.stock-initial-resultats-capitalises-et-mouvements'], ['libelle.bpm.meteo-page.achats-et-gains-annonces', 'libelle.bpm.meteo-page.flux-de-taches-encore-a-valider'], ['libelle.quotidien.vues.cap-patrimonial', 'libelle.bpm.meteo-page.objectif-de-stock-sans-reservation-dargent']] },
  { section: 'libelle.bpm.meteo-page.mon-projet-de-vie', items: [
    ['libelle.quotidien.vues.cycle-en-cours', 'libelle.bpm.meteo-page.recu-depense-et-reste-du-cycle'],
    ['libelle.bpm.meteo-page.charges-indispensables-et-courantes', 'libelle.bpm.meteo-page.reglements-retards-et-plafonds-de-chaque'],
    ['libelle.navigation.ecrans.projets-finances', 'libelle.bpm.meteo-page.enveloppes-attribuees-depenses-validees-depassements-et'],
    ['libelle.quotidien.vues.resultats-des-cycles', 'libelle.bpm.meteo-page.cycles-termines-a-cloturer-et-resultats'],
    
    ['Échéances à régler', 'libelle.bpm.meteo-page.reglements-en-retard-puis-ceux-attendus'],
  ] },
  { section: 'libelle.bpm.meteo-page.gestion-de-projet', items: [
    ['libelle.quotidien.vues.enveloppes-des-projets', 'libelle.bpm.meteo-page.projet-au-dela-de-son-enveloppe'],
    ['Décisions à prendre', 'libelle.bpm.meteo-page.demandes-de-part-et-de-depassement'],
    ['libelle.bpm.meteo-page.taches-en-retard', 'libelle.bpm.meteo-page.tache-non-terminee-dont-lecheance-est'],
    ['libelle.bpm.meteo-page.taches-bloquees', 'libelle.bpm.meteo-page.une-ou-deux-taches-bloquees-a'],
    ['libelle.bpm.meteo-page.temps-et-parts-des-taches', 'Tâche au-delà de sa part, en temps ou en achats (alerte) ; tâche avec une part mais sans temps prévu (à renseigner).'],
    ['Avancement', 'libelle.bpm.meteo-page.taches-terminees-et-projets-encore-sans'],
  ] },
]);

/**
 * Météo BPM : la page d'accueil de la section donne la météo des sections 01 et 02 ; les pages complémentaires
 * en donnent le détail, les prévisions, les tendances des cycles et la règle. Lecture seule : chaque signal mène
 * au geste qui le corrige, sur sa page.
 */
@Component({
  selector: 'bpm-meteo-page',
  providers: [BpmPageContext],
  imports: [TextePipe, BpmAmount, BpmFinancialOutlookPanel, BpmPageFrame, BpmState, BpmRouterLink, CentsPipe, SignedCentsPipe, ShortDatePipe, PercentPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './meteo.page.scss',
  template: `
    <bpm-page [title]="title()" pageClass="bpm-meteo" [lead]="lead[view()]" [context]="report.data()?.context">
      @switch (view()) {
        @case ('wealth') { <a primary class="btn btn-primary" routerLink="/vision">{{ 'libelle.quotidien.indicateurs.ouvrir-le-patrimoine' | texte }}</a> }
        @case ('home') { <a primary class="btn btn-primary" routerLink="/meteo/previsions">{{ 'libelle.quotidien.indicateurs.ouvrir-les-previsions' | texte }}</a> }
        @case ('life') { <a primary class="btn btn-primary" routerLink="/projet-de-vie">{{ 'libelle.quotidien.indicateurs.ouvrir-mon-projet-de-vie' | texte }}</a> }
        @case ('projects') { <a primary class="btn btn-primary" routerLink="/projet-de-vie/projets">{{ 'libelle.quotidien.indicateurs.ouvrir-les-projets-de-la-vie' | texte }}</a> }
        @case ('forecast') { <a primary class="btn btn-primary" routerLink="/projet-de-vie/echeances">{{ 'libelle.quotidien.indicateurs.regler-les-echeances' | texte }}</a> }
        @case ('trends') { <a primary class="btn btn-primary" routerLink="/projet-de-vie/bilans">{{ 'libelle.quotidien.indicateurs.ouvrir-les-bilans-des-cycles' | texte }}</a> }
      }
      @if (view() !== 'reading') { <a actions class="btn btn-secondary" routerLink="/meteo/lecture">{{ 'libelle.quotidien.indicateurs.lire-la-meteo' | texte }}</a> }

    @if (report.loading() && !report.data() || report.error()) {
      <bpm-state [loading]="report.loading() && !report.data()" [error]="report.error()" (retry)="report.reload()" />
    }
    @if (report.data(); as m) {
      @switch (view()) {
        <!-- ─────────────── Accueil : la météo des deux sections ─────────────── -->
        @case ('home') {
          <section class="mt-overall" [attr.data-weather]="m.overall.key" aria-labelledby="mt-overall-title">
            <span class="mt-symbol" aria-hidden="true">{{ m.overall.symbol }}</span>
            <div>
              <p class="mt-kick">{{ 'libelle.quotidien.indicateurs.meteo-du' | texte }} {{ m.context.today | shortDate }}@if (m.context.period) { · {{ m.context.period.label }} }</p>
              <h2 id="mt-overall-title">{{ m.overall.label }} {{ 'libelle.quotidien.indicateurs.sur-bpm' | texte }}</h2>
              <p class="mt-muted">{{ countsText(m.overall.counts) }}@if (m.overall.headline) { {{ 'libelle.quotidien.indicateurs.en-alerte' | texte }} {{ m.overall.headline }}. }</p>
            </div>
          </section>

          <div class="mt-sections">
            @for (s of m.sections; track s.key) {
              <article class="mt-section" [attr.data-weather]="s.weather.key" [attr.data-bpm-tone]="s.key === 'projet-de-vie' ? 'nav-iris' : 'nav-petrol'" [attr.aria-labelledby]="'mt-sec-' + s.key">
                <header>
                  <span class="mt-number">{{ markOf(s) }}</span>
                  <div>
                    <h2 [id]="'mt-sec-' + s.key">{{ s.label }}</h2>
                    <p class="mt-weather"><span aria-hidden="true">{{ s.weather.symbol }}</span> {{ s.weather.label }}</p>
                  </div>
                </header>
                <p class="mt-counts">
                  @for (h of healthOrder; track h) { @if (s.weather.counts[h]) { <span class="mt-chip" [attr.data-health]="h">{{ s.weather.counts[h] }} {{ m.legend.health[h].toLowerCase() }}</span> } }
                </p>
                <ul class="mt-top">
                  @for (g of clouds(s); track g.key) {
                    <li [attr.data-health]="g.health"><strong>{{ g.label }}</strong><span>{{ g.text }}</span>
                      @if (resolve(g.target, g.link); as dest) { <a [routerLink]="dest.link" [queryParams]="dest.query" [fragment]="dest.fragment ?? g.fragment">{{ g.action }}</a> }
                    </li>
                  } @empty {
                    <li data-health="ok"><strong>{{ 'libelle.quotidien.indicateurs.tout-est-en-regle' | texte }}</strong><span>{{ 'libelle.quotidien.indicateurs.aucun-signal-a-surveiller-dans-cette-sec' | texte }}</span></li>
                  }
                </ul>
                <footer>
                  <a class="btn btn-secondary small" [routerLink]="resolve(s.target, s.link)?.link ?? s.link">{{ 'libelle.quotidien.indicateurs.ouvrir-la-meteo-detaillee' | texte }}</a>
                  <a class="mt-link" [routerLink]="resolve(s.homeTarget, s.home)?.link ?? s.home">{{ 'libelle.quotidien.indicateurs.aller-a-la-section' | texte }}</a>
                </footer>
              </article>
            }
          </div>

          <div class="mt-strip">
            <a class="mt-tile" routerLink="/meteo/previsions">
              <span class="mt-kick">{{ 'libelle.quotidien.indicateurs.previsions-7-jours' | texte }}</span>
              @if (m.forecast.horizons[0]; as h) {
                <strong><span [bpmAmount]="h.incomingCents" bpmFlow="income">{{ h.incomingCents | cents }}</span> {{ 'libelle.quotidien.indicateurs.attendus' | texte }} <span [bpmAmount]="h.outgoingCents" bpmFlow="charge">{{ h.outgoingCents | cents }}</span> {{ 'libelle.quotidien.indicateurs.a-regler' | texte }}</strong>
                <span class="mt-muted">{{ 'libelle.quotidien.indicateurs.tache-s-a-rendre' | texte: { nombre: h.tasks } }}@if (m.forecast.lateCount) { · {{ m.forecast.lateCount }} {{ 'libelle.quotidien.indicateurs.en-retard' | texte }} }@if (m.forecast.cycleDaysLeft !== null) { {{ 'libelle.quotidien.indicateurs.fin-du-cycle-dans' | texte }} {{ m.forecast.cycleDaysLeft }} {{ 'libelle.quotidien.indicateurs.j' | texte }} }</span>
              }
            </a>
            <a class="mt-tile" routerLink="/meteo/tendances">
              <span class="mt-kick">{{ 'libelle.quotidien.indicateurs.tendance-des-cycles' | texte }}</span>
              @if (lastCycle(); as c) {
                <strong><span aria-hidden="true">{{ c.weather?.symbol }}</span> {{ c.period.label }} : <span [bpmAmount]="c.resultCents">{{ c.resultCents | signedCents }}</span></strong>
              }
              <span class="mt-muted">{{ directionText() }}</span>
            </a>
          </div>
        }

        <!-- ─────────────── Détail d'une section ─────────────── -->
        @case ('life') {
          @if (section('projet-de-vie'); as s) {
            <section class="mt-detail-head" [attr.data-weather]="s.weather.key" aria-labelledby="mt-life-title">
              <span class="mt-symbol" aria-hidden="true">{{ s.weather.symbol }}</span>
              <div><p class="mt-kick">{{ markOf(s) }} · {{ s.label }}</p><h2 id="mt-life-title">{{ s.weather.label }}</h2><p class="mt-muted">{{ countsText(s.weather.counts) }}</p></div>
            </section>
            <section class="mt-block" aria-labelledby="mt-life-signals"><h2 id="mt-life-signals">{{ 'libelle.quotidien.indicateurs.les-volets-du-projet-de-vie' | texte }}</h2>
              <ul class="mt-signals">
                @for (g of s.signals; track g.key) {
                  <li [attr.data-health]="g.health">
                    <span class="mt-chip" [attr.data-health]="g.health">{{ g.healthLabel }}</span>
                    <div><strong>{{ g.label }}</strong><span class="mt-figure">{{ g.figure }}</span><p>{{ g.text }}</p></div>
                    @if (resolve(g.target, g.link); as dest) { <a class="btn btn-secondary small" [routerLink]="dest.link" [queryParams]="dest.query" [fragment]="dest.fragment ?? g.fragment">{{ g.action }}</a> }
                  </li>
                }
              </ul>
            </section>
          }
        }
        @case ('projects') {
          @if (section('gestion-de-projet'); as s) {
            <section class="mt-detail-head" [attr.data-weather]="s.weather.key" aria-labelledby="mt-pm-title">
              <span class="mt-symbol" aria-hidden="true">{{ s.weather.symbol }}</span>
              <div><p class="mt-kick">{{ markOf(s) }} · {{ s.label }}</p><h2 id="mt-pm-title">{{ s.weather.label }}</h2><p class="mt-muted">{{ countsText(s.weather.counts) }}</p></div>
            </section>
            <section class="mt-block" aria-labelledby="mt-pm-signals"><h2 id="mt-pm-signals">{{ 'libelle.quotidien.indicateurs.les-signaux-de-la-gestion-de-projet' | texte }}</h2>
              <ul class="mt-signals">
                @for (g of s.signals; track g.key) {
                  <li [attr.data-health]="g.health">
                    <span class="mt-chip" [attr.data-health]="g.health">{{ g.healthLabel }}</span>
                    <div><strong>{{ g.label }}</strong><span class="mt-figure">{{ g.figure }}</span><p>{{ g.text }}</p></div>
                    @if (resolve(g.target, g.link); as dest) { <a class="btn btn-secondary small" [routerLink]="dest.link" [queryParams]="dest.query" [fragment]="dest.fragment ?? g.fragment">{{ g.action }}</a> }
                  </li>
                }
              </ul>
            </section>
            <section class="mt-block" aria-labelledby="mt-pm-projects"><h2 id="mt-pm-projects">{{ 'libelle.quotidien.indicateurs.la-meteo-de-chaque-projet-de-la-vie' | texte }}</h2>
              @if (s.projects?.length) {
                <div class="mt-table-wrap" role="region" [attr.aria-label]="'libelle.quotidien.indicateurs.meteo-des-projets' | texte" tabindex="0">
                  <table class="mt-table">
                    <thead><tr><th scope="col">{{ 'libelle.commun.projet' | texte }}</th><th scope="col">{{ 'libelle.quotidien.indicateurs.meteo' | texte }}</th><th scope="col">{{ 'libelle.quotidien.indicateurs.statut' | texte }}</th><th scope="col" class="num">{{ 'libelle.commun.avancement' | texte }}</th><th scope="col" class="num">{{ 'libelle.quotidien.indicateurs.reste-de-lenveloppe' | texte }}</th><th scope="col">{{ 'libelle.quotidien.indicateurs.pourquoi' | texte }}</th></tr></thead>
                    <tbody>
                      @for (p of s.projects; track p.projectId) {
                        <tr [attr.data-weather]="p.weather.key">
                          <th scope="row"><a [routerLink]="link(p.projectId)">{{ p.title }}</a>@if (p.fundingSource === 'patrimoine') { <small class="mt-muted"> {{ 'libelle.quotidien.indicateurs.patrimoine' | texte }}</small> }</th>
                          <td><span class="mt-weather-tag" [attr.data-weather]="p.weather.key"><span aria-hidden="true">{{ p.weather.symbol }}</span> {{ p.weather.label }}</span></td>
                          <td>{{ p.statusLabel }}</td>
                          <td class="num">{{ p.completionPercent | pct }} · {{ 'libelle.commun.tache-s' | texte: { nombre: p.taskCount } }}</td>
                          <td class="num" [bpmAmount]="p.allocationCents === null ? null : p.remainingCents">{{ p.allocationCents === null ? 'À attribuer' : (p.remainingCents | cents) }}</td>
                          <td>@for (r of p.reasons; track r) { <span class="mt-reason">{{ r }}</span> } @empty { <span class="mt-muted">{{ 'libelle.quotidien.indicateurs.rien-a-signaler' | texte }}</span> }</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              } @else {
                <p class="mt-muted">{{ 'libelle.quotidien.indicateurs.aucun-projet-de-la-vie-pour-linstant' | texte }} <a routerLink="/projet-de-vie/projets" [queryParams]="{ editProject: 'new' }">{{ 'libelle.quotidien.indicateurs.creer-un-projet-de-la-vie' | texte }}</a></p>
              }
            </section>
          }
        }

        @case ('wealth') {
          @if (section('patrimoine'); as s) {
            <section class="mt-detail-head" [attr.data-weather]="s.weather.key" aria-labelledby="mt-wealth-title"><span class="mt-symbol" aria-hidden="true">{{ s.weather.symbol }}</span><div><p class="mt-kick">{{ 'libelle.quotidien.indicateurs.03-patrimoine' | texte }}</p><h2 id="mt-wealth-title">{{ s.weather.label }}</h2><p class="mt-muted">{{ countsText(s.weather.counts) }}</p></div></section>
            <section class="mt-block" aria-labelledby="mt-wealth-signals"><h2 id="mt-wealth-signals">{{ 'libelle.quotidien.indicateurs.stock-mouvements-et-cap' | texte }}</h2><ul class="mt-signals">@for (g of s.signals; track g.key) { <li [attr.data-health]="g.health"><span class="mt-chip" [attr.data-health]="g.health">{{ g.healthLabel }}</span><div><strong>{{ g.label }}</strong><span class="mt-figure">{{ g.figure }}</span><p>{{ g.text }}</p></div>@if (resolve(g.target, g.link); as dest) { <a class="btn btn-secondary small" [routerLink]="dest.link" [queryParams]="dest.query" [fragment]="dest.fragment ?? g.fragment">{{ g.action }}</a> }</li> }</ul></section>
          }
        }

        <!-- ─────────────── Prévisions ─────────────── -->
        @case ('forecast') {
          <bpm-financial-outlook />
          <div class="mt-strip">
            @for (h of m.forecast.horizons; track h.days) {
              <div class="mt-tile">
                <span class="mt-kick">{{ 'libelle.quotidien.indicateurs.dici' | texte }} {{ h.days }} {{ 'libelle.quotidien.indicateurs.jours' | texte }}</span>
                <strong><span [bpmAmount]="h.incomingCents" bpmFlow="income">{{ h.incomingCents | cents }}</span> {{ 'libelle.quotidien.indicateurs.attendus-2' | texte }}</strong>
                <span><span [bpmAmount]="h.outgoingCents" bpmFlow="charge">{{ h.outgoingCents | cents }}</span> {{ 'libelle.quotidien.indicateurs.a-regler-2' | texte }} {{ 'libelle.quotidien.indicateurs.tache-s-a-rendre' | texte: { nombre: h.tasks } }}</span>
              </div>
            }
            <div class="mt-tile" [attr.data-health]="m.forecast.lateCount ? 'alert' : 'ok'">
              <span class="mt-kick">{{ 'libelle.quotidien.indicateurs.deja-en-retard' | texte }}</span>
              <strong>{{ 'libelle.quotidien.indicateurs.element-s' | texte: { nombre: m.forecast.lateCount } }}</strong>
              <span>@if (m.forecast.cycleDaysLeft !== null) { {{ 'libelle.quotidien.indicateurs.fin-du-cycle-dans-2' | texte }} {{ 'libelle.quotidien.indicateurs.jour-s' | texte: { nombre: m.forecast.cycleDaysLeft } }} }</span>
            </div>
          </div>
          <section class="mt-block" aria-labelledby="mt-fc-title"><h2 id="mt-fc-title">{{ 'libelle.quotidien.indicateurs.ce-qui-arrive' | texte }}</h2>
            @for (g of forecastGroups(); track g.label) {
              <h3 class="mt-group">{{ g.label }}</h3>
              <ol class="mt-timeline">
                @for (x of g.items; track x.id ?? x.kind + x.date + x.label) {
                  <li [attr.data-kind]="x.kind" [class.is-late]="x.late">
                    <time [attr.datetime]="x.date">{{ x.date | shortDate }}</time>
                    <span class="mt-chip" data-health="neutral">{{ kindLabel[x.kind] }}</span>
                    <div><strong>{{ x.label }}</strong>@if (x.detail) { <small>{{ x.detail }}</small> }</div>
                    <span class="num" [bpmAmount]="x.amountCents" [bpmFlow]="x.kind === 'entree' || x.kind === 'depense' ? 'income' : undefined">{{ x.amountCents === null ? '' : (x.amountCents | signedCents) }}</span>
                    @if (resolve(x.target, x.link); as dest) { <a [routerLink]="dest.link" [queryParams]="dest.query ?? x.query" [fragment]="dest.fragment">{{ 'libelle.quotidien.indicateurs.ouvrir' | texte }}</a> }
                  </li>
                }
              </ol>
            } @empty {
              <p class="mt-muted">{{ 'libelle.quotidien.indicateurs.rien-de-prevu-dici-le' | texte }} {{ m.forecast.to | shortDate }} {{ 'libelle.quotidien.indicateurs.ciel-degage' | texte }}</p>
            }
          </section>
          <section class="mt-block" aria-labelledby="mt-goals-title"><h2 id="mt-goals-title">{{ 'libelle.quotidien.indicateurs.objectifs-dates-de-lannee' | texte }}</h2>
            @if (m.forecast.goals.length) {
              <ul class="mt-goals">
                @for (g of m.forecast.goals; track g.label + g.date) {
                  <li><time [attr.datetime]="g.date">{{ g.date | shortDate }}</time><strong>{{ g.label }}</strong><span><span [bpmAmount]="g.futureCostCents" bpmTone="info">{{ g.futureCostCents | cents }}</span>@if (g.provisionPerPeriodCents) { · <span [bpmAmount]="g.provisionPerPeriodCents" bpmTone="info">{{ g.provisionPerPeriodCents | cents }}</span> {{ 'libelle.quotidien.indicateurs.a-mettre-de-cote-par-cycle' | texte }} }</span></li>
                }
              </ul>
            } @else {
              <p class="mt-muted">{{ 'libelle.quotidien.indicateurs.aucun-objectif-date-dans-les-douze-proch' | texte }} <a routerLink="/vision" [queryParams]="{ goal: 'new' }">{{ 'libelle.quotidien.indicateurs.creer-un-objectif-date' | texte }}</a></p>
            }
          </section>
        }

        <!-- ─────────────── Tendances ─────────────── -->
        @case ('trends') {
          <div class="mt-strip">
            @for (w of m.legend.weathers; track w.key) {
              <div class="mt-tile" [attr.data-weather]="w.key"><span class="mt-kick">{{ w.label }}</span><strong><span aria-hidden="true">{{ w.symbol }}</span> {{ 'libelle.quotidien.indicateurs.cycle-s' | texte: { nombre: m.trends.tally[w.key] } }}</strong></div>
            }
          </div>
          <section class="mt-block" aria-labelledby="mt-tr-title"><h2 id="mt-tr-title">{{ 'libelle.quotidien.indicateurs.le-sens-des-resultats' | texte }}</h2>
            <p>{{ directionText() }}</p>
            <p class="mt-muted">{{ 'libelle.quotidien.indicateurs.un-cycle-est-ensoleille-quand-son-result' | texte }}@if (m.trends.savingsTargetCents !== null) { {{ 'libelle.quotidien.indicateurs.et-atteint-lepargne-visee' | texte }}{{ m.trends.savingsTargetCents | cents }}) } {{ 'libelle.quotidien.indicateurs.en-eclaircies-quand-il-est-positif-sous' | texte }}</p>
          </section>
          <section class="mt-block" aria-labelledby="mt-cycles-title"><h2 id="mt-cycles-title">{{ 'libelle.quotidien.indicateurs.la-meteo-de-chaque-cycle' | texte }}</h2>
            <div class="mt-table-wrap" role="region" [attr.aria-label]="'libelle.quotidien.indicateurs.meteo-des-cycles' | texte" tabindex="0">
              <table class="mt-table">
                <thead><tr><th scope="col">{{ 'libelle.quotidien.indicateurs.cycle' | texte }}</th><th scope="col">{{ 'libelle.quotidien.indicateurs.meteo' | texte }}</th><th scope="col" class="num">{{ 'libelle.quotidien.indicateurs.recu' | texte }}</th><th scope="col" class="num">{{ 'libelle.quotidien.indicateurs.depense' | texte }}</th><th scope="col" class="num">{{ 'libelle.quotidien.indicateurs.resultat' | texte }}</th><th scope="col" class="num">{{ 'libelle.quotidien.indicateurs.dont-projets' | texte }}</th><th scope="col">{{ 'libelle.quotidien.indicateurs.fait-marquant' | texte }}</th></tr></thead>
                <tbody>
                  @for (r of m.trends.rows; track r.period.key) {
                    <tr [attr.data-weather]="r.weather?.key ?? 'calme'">
                      <th scope="row"><a routerLink="/projet-de-vie/bilans" [queryParams]="{ cycle: r.period.key }">{{ r.period.label }}</a> <small class="mt-muted">{{ statusText(r.status) }}</small></th>
                      <td>@if (r.weather; as w) { <span class="mt-weather-tag" [attr.data-weather]="w.key"><span aria-hidden="true">{{ w.symbol }}</span> {{ w.label }}</span> } @else { <span class="mt-muted">{{ 'libelle.quotidien.indicateurs.sans-mouvement' | texte }}</span> }</td>
                      <td class="num" [bpmAmount]="r.receivedCents" bpmFlow="income">{{ r.receivedCents | cents }}</td>
                      <td class="num" [bpmAmount]="r.spentCents" bpmFlow="charge">{{ r.spentCents | cents }}</td>
                      <td class="num" [bpmAmount]="r.resultCents">{{ r.resultCents | signedCents }}</td>
                      <td class="num" [bpmAmount]="r.projectsCents" bpmFlow="charge">{{ r.projectsCents | cents }}</td>
                      <td>{{ r.headline ?? '—' }}</td>
                    </tr>
                  } @empty {
                    <tr><td colspan="7" class="mt-muted">{{ 'libelle.quotidien.indicateurs.aucun-cycle-encore-fixez-lancrage-du-cyc' | texte }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        <!-- ─────────────── Lire la météo ─────────────── -->
        @case ('reading') {
          <section class="mt-block" aria-labelledby="mt-rule-title"><h2 id="mt-rule-title">{{ 'libelle.quotidien.indicateurs.la-regle-de-la-meteo' | texte }}</h2>
            <p class="mt-muted">{{ 'libelle.quotidien.indicateurs.la-meme-regle-sapplique-a-chaque-section' | texte }}</p>
            <ul class="mt-rule">
              @for (r of m.legend.rule; track r.weather) {
                <li [attr.data-weather]="r.weather"><span class="mt-symbol small" aria-hidden="true">{{ symbolOf(r.weather) }}</span><strong>{{ labelOf(r.weather) }}</strong><span>{{ r.when }}</span></li>
              }
            </ul>
          </section>
          <section class="mt-block" aria-labelledby="mt-health-title"><h2 id="mt-health-title">{{ 'libelle.quotidien.indicateurs.letat-dun-signal' | texte }}</h2>
            <ul class="mt-health">
              @for (h of healthOrder; track h) { <li><span class="mt-chip" [attr.data-health]="h">{{ m.legend.health[h] }}</span><span>{{ healthHint[h] }}</span></li> }
            </ul>
          </section>
          <section class="mt-block" aria-labelledby="mt-sources-title"><h2 id="mt-sources-title">{{ 'libelle.quotidien.indicateurs.ce-que-lit-chaque-signal' | texte }}</h2>
            @for (g of sources; track g.section) {
              <h3 class="mt-group">{{ g.section }}</h3>
              <dl class="mt-sources">@for (it of g.items; track it[0]) { <div><dt>{{ it[0] }}</dt><dd>{{ it[1] }}</dd></div> }</dl>
            }
            <p class="mt-muted">{{ 'libelle.quotidien.indicateurs.les-previsions-lisent-les-reglements-non' | texte }}</p>
          </section>
        }
      }
    }
    </bpm-page>
  `,
})
export class BpmMeteoPage {
  private readonly route = inject(ActivatedRoute);
  private readonly bpm = inject(BpmApi);
  private readonly recette = inject(RecetteContext);
  protected readonly workspace = injectPageWorkspace();
  private readonly data = toSignal(this.route.data ?? of(this.route.snapshot?.data ?? {}), { initialValue: this.route.snapshot?.data ?? {} });
  protected readonly view = computed<MeteoView>(() => (this.workspace()?.key === 'meteo-reading' ? 'reading' : ((this.data()['meteo'] as MeteoView | undefined) ?? 'home')));
  protected readonly title = computed(() => this.workspace()?.title ?? ({ wealth: texteDuSite('libelle.quotidien.indicateurs.meteo-du-patrimoine'), home: texteDuSite('libelle.quotidien.indicateurs.meteo-du-jour'), life: texteDuSite('libelle.quotidien.indicateurs.meteo-du-projet-de-vie'), projects: texteDuSite('libelle.quotidien.indicateurs.meteo-de-la-gestion-de-projet'), forecast: 'Prévisions', trends: texteDuSite('libelle.quotidien.indicateurs.tendances-des-cycles'), reading: texteDuSite('libelle.quotidien.indicateurs.lire-la-meteo-2') } as const)[this.view()]);
  protected readonly lead = LEAD;
  protected readonly kindLabel = KIND_LABEL;
  protected readonly sources = SOURCES;
  protected readonly healthOrder: SignalHealth[] = ['alert', 'watch', 'unknown', 'ok'];
  protected readonly healthHint: Record<SignalHealth, string> = {
    alert: texteDuSite('libelle.quotidien.indicateurs.quelque-chose-a-deja-derape-agissez'),
    watch: texteDuSite('libelle.quotidien.indicateurs.rien-nest-encore-depasse-mais-une'),
    unknown: texteDuSite('libelle.quotidien.indicateurs.une-information-manque-pour-juger-renseignez'),
    ok: texteDuSite('libelle.quotidien.indicateurs.le-signal-est-dans-le-cadre'),
  };
  protected readonly report = bpmLoader(() => 0, () => this.bpm.meteo());
  private readonly targets = inject(TargetNavigation);
  protected readonly link = projectLink;
  protected resolve(target: SemanticTarget | null | undefined, fallbackLink: string | null | undefined): ResolvedTarget | null {
    return this.targets.resolve(target, fallbackLink);
  }

  /** Le numéro de la section dans le menu (01, 02…), qui suit l'ordre réglé. */
  protected markOf(s: MeteoSection): string {
    const zone = planZone('bpm');
    if (!zone) return '';
    const id = s.key === 'projet-de-vie' ? 'vision' : s.key === 'patrimoine' ? 'patrimoine' : 'gestion';
    const visible = zoneSections(zone, this.recette.connected());
    const section = visible.find((x) => x.id === id);
    return section ? sectionMark(zone, section, visible) : '';
  }
  protected section(key: MeteoSection['key']) {
    return this.report.data()?.sections.find((s) => s.key === key) ?? null;
  }
  /** Les nuages d'une section : ses signaux hors « en règle », les plus graves d'abord, trois au plus. */
  protected clouds(s: MeteoSection) {
    return s.signals.filter((g) => g.health !== 'ok').sort((a, b) => this.healthOrder.indexOf(a.health) - this.healthOrder.indexOf(b.health)).slice(0, 3);
  }
  protected countsText(c: { ok: number; watch: number; alert: number; unknown: number }) {
    const parts = [c.alert && `${c.alert} en alerte`, c.watch && `${c.watch} à surveiller`, c.unknown && `${c.unknown} à renseigner`, `${c.ok} en règle`].filter(Boolean);
    return parts.join(' · ');
  }
  protected symbolOf(key: string) {
    return this.report.data()?.legend.weathers.find((w) => w.key === key)?.symbol ?? '';
  }
  protected labelOf(key: string) {
    return this.report.data()?.legend.weathers.find((w) => w.key === key)?.label ?? key;
  }
  protected statusText(status: string) {
    return status === 'closed' ? 'clos' : status === 'ended' ? 'à clôturer' : 'en cours';
  }
  protected readonly lastCycle = computed(() => this.report.data()?.trends.rows.find((r) => r.weather) ?? null);
  protected readonly directionText = computed(() => {
    const t = this.report.data()?.trends;
    if (!t) return '';
    if (!t.direction) return t.totals.closedCount ? texteDuSite('libelle.quotidien.indicateurs.pas-encore-assez-de-cycles-clos') : texteDuSite('libelle.quotidien.indicateurs.aucun-cycle-clos-pour-linstant-la');
    const avg = (c: number | null) => (c === null ? '—' : cents(c));
    const sense = t.direction === 'hausse' ? 'Le temps s’améliore' : t.direction === 'baisse' ? texteDuSite('libelle.quotidien.indicateurs.le-temps-se-degrade') : texteDuSite('libelle.quotidien.indicateurs.le-temps-reste-stable');
    return texteDuSite('libelle.quotidien.indicateurs.nombre-montant-de-resultat-moyen-sur', { nombre: sense, montant: avg(t.recentAverageCents), montantB: avg(t.previousAverageCents) });
  });
  /** Les prévisions rangées : en retard, cette semaine, d'ici 30 jours. */
  protected readonly forecastGroups = computed(() => {
    const f = this.report.data()?.forecast;
    if (!f) return [];
    const week = new Date(f.from + 'T00:00:00Z');
    week.setUTCDate(week.getUTCDate() + 7);
    const limit = week.toISOString().slice(0, 10);
    const groups = [
      { label: 'En retard', items: f.items.filter((x) => x.late) },
      { label: texteDuSite('libelle.quotidien.indicateurs.cette-semaine'), items: f.items.filter((x) => !x.late && x.date <= limit) },
      { label: 'D’ici 30 jours', items: f.items.filter((x) => !x.late && x.date > limit) },
    ];
    return groups.filter((g) => g.items.length);
  });
}
