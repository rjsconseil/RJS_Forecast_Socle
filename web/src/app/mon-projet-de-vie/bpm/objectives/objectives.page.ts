import { BpmAmount } from '../ui/amount';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { BpmFinancialOutlookPanel } from '../ui/financial-outlook';
import { BpmProjectFlowsPanel } from '../ui/project-flows';
import { redirectLegacyView } from '../ui/legacy-view';
import { BpmLifeProjectsLink } from '../life/life-projects-link';
import { injectPageWorkspace } from '../../../plan/page-workspace';
import { NgTemplateOutlet } from '@angular/common';
import { BpmPageContext } from '../ui/page-context';
import { BpmDrafts } from '../ui/drafts';
import { bpmQueryState } from '../ui/query-state';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BPM_PAGE_PATH } from '../ui/bpm-page-path';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { toSignal } from '@angular/core/rxjs-interop';
import { RecetteContext, toApiError } from '../../../core/api.service';
import { BpmApi } from '../data/bpm-api.service';
import { Cadence, LifeGoal, Vision } from '../data/bpm-models';
import { cents, CentsPipe, parseAmount, ShortDatePipe, SignedCentsPipe, shortDate, PercentPipe } from '../../../core/format';
import { seuils } from '../../../core/seuils';
import { BpmModal } from '../ui/modal';
import { BpmActSimulation, SimulationAdoption } from '../pages/act-simulation';
import { BpmActDirectives, BpmActSurplus } from '../pages/act-guidance';
import { BpmGoalEditor } from '../pages/vision-goal-editor';
import { BpmVisionObjectives, euroText, num } from '../pages/vision-objectives';
import { BpmPageFocus, BpmPageResult, BpmPageFrame, BpmRefresh, BpmSeriesChart, BpmState, ChartSeries, bpmLoader } from '../ui';
import { normalizedSearch, objectiveRows, objectivesView } from './objectives-model';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';

const CADENCES = { weekly: 'semaine', monthly: 'mois', yearly: 'an' };

/** Objectifs du projet de vie : réglages existants réunis, sans créer de flux financier. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-objectives-page',
  providers: [BpmPageContext],
  imports: [TextePipe, BpmAmount, FigureLabelPipe, BpmFinancialOutlookPanel, BpmProjectFlowsPanel,
    BpmLifeProjectsLink,
    BpmActSimulation, BpmActDirectives, BpmActSurplus,
    FormsModule,
    NgTemplateOutlet,
    BpmRouterLink,
    BpmPageFrame,
    CentsPipe,
    SignedCentsPipe,
    ShortDatePipe,
    BpmVisionObjectives,
    BpmGoalEditor,
    BpmSeriesChart,
    BpmState,
    BpmModal,
    PercentPipe,
  ],
  styleUrl: './objectives.page.scss',
  templateUrl: './objectives.page.html',
})
export class BpmObjectivesPage {
  protected readonly modulePath = inject(BPM_PAGE_PATH);
  private ctx = inject(BpmPageContext);
  private bpm = inject(BpmApi);
  private refresh = inject(BpmRefresh);
  private route = inject(ActivatedRoute);
  protected readonly savingsProjection = this.route.snapshot?.data?.['projectionBasis'] === 'savings-goal';
  private router = inject(Router);
  protected workspace = injectPageWorkspace();
  protected carry = computed(() => Object.fromEntries(this.ctx.query().keys.filter(key => key !== 'view').map(key => [key, this.ctx.query().get(key)!])));
  private user = inject(RecetteContext).userId;
  protected fragment = toSignal(this.route.fragment, { initialValue: this.route.snapshot.fragment });
  protected params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected view = computed(() => this.workspace()?.key === 'vision-projection' ? 'projection' : this.workspace()?.key === 'vision-landmarks' ? 'reperes' : objectivesView(this.params().get('view'), this.fragment()));
  protected readonly showsSavingsProjection = computed(() => this.savingsProjection && this.view() === 'projection');
  private readonly legacyView = redirectLegacyView(() => this.view(), 'suivi', { reperes: '/vision/reperes', projection: '/vision/projection' }, () => !!this.workspace());
  protected tabs = [
    { key: 'suivi', label: texteDuSite('libelle.patrimoine.objectifs.mes-objectifs-dates'), note: texteDuSite('libelle.patrimoine.objectifs.suivre-et-ajuster') },
    { key: 'reperes', label: texteDuSite('libelle.patrimoine.objectifs.epargne-et-patrimoine-2'), note: texteDuSite('libelle.patrimoine.objectifs.fixer-mes-reperes') },
    { key: 'projection', label: texteDuSite('libelle.patrimoine.objectifs.projection-et-hypotheses'), note: 'Préparer l’avenir' },
  ];
  protected search = bpmQueryState('q', '', { replace: true });
  protected typeFilter = bpmQueryState('type', 'all', { replace: false });
  protected statusFilter = bpmQueryState('status', 'all', { replace: false });
  protected sort = bpmQueryState('sort', 'date', { replace: false });
  protected profile = bpmLoader(
    () => 0,
    () => this.bpm.setupProfile(),
  );
  protected summary = bpmLoader(
    () => 0,
    () => this.bpm.summary(),
  );
  protected directives = bpmLoader(
    () => 0,
    () => this.bpm.directives(),
  );
  protected goals = bpmLoader(
    () => 0,
    () => this.bpm.goals(),
  );
  protected projection = bpmLoader(
    () => 0,
    () => this.savingsProjection ? this.bpm.projection({ basis: 'savings-goal' }) : this.bpm.projection(),
  );
  protected message = signal('');
  protected editing = computed(() => {
    const id = this.ctx.query().get('goal');
    if (!id) return null;
    const goal = this.goals.data()?.find(g => g.id === id);
    return id === 'new' ? { goal: null } : goal ? { goal } : null;
  });
  protected editGoal(goal: LifeGoal | null) { void this.ctx.setQuery({ goal: goal?.id ?? 'new' }); }
  protected closeGoal() { void this.ctx.setQuery({ goal: null }, { replace: true }); }
  protected confirmGoal = signal<LifeGoal | null>(null);
  protected removing = signal(false);
  protected removeError = signal('');
  protected wealthTarget = signal('');
  protected wealthDirty = signal(false);
  protected wealthBusy = signal(false);
  protected wealthError = signal('');
  protected savingsTarget = signal('');
  protected savingsDirty = signal(false);
  protected savingsBusy = signal(false);
  protected savingsError = signal('');
  protected hypOpen = signal(true);
  protected hypDirty = signal(false);
  protected hypBusy = signal(false);
  protected hypError = signal('');
  protected horizon = signal('');
  protected rate = signal('');
  protected inflation = signal('');
  protected inflationSource = signal('');
  protected contribution = signal('');
  protected cadence = signal<Exclude<Cadence, 'once'>>('monthly');
  protected contributionLabel = computed(() => {
    const v = this.profile.data()?.principal.vision;
    if (this.savingsProjection) return v?.savingsTargetCents == null ? 'Objectif d’épargne à définir' : texteDuSite('libelle.patrimoine.objectifs.montant-par-cycle', { montant: cents(v.savingsTargetCents) });
    return !v || v.contributionCents === null
      ? texteDuSite('libelle.patrimoine.objectifs.moyenne-du-budget-type')
      : `${cents(v.contributionCents)} / ${CADENCES[v.contributionCadence]}`;
  });
  protected adoptSimulation(value: SimulationAdoption) {
    this.contribution.set(String(value.contributionCents / 100).replace('.', ','));
    this.cadence.set(value.cadence);
    this.hypDirty.set(true);
    this.openSetting('projection');
  }
  protected today = computed(() => this.summary.data()?.context.calculationDate ?? '');
  protected goalRows = computed(() => objectiveRows(this.goals.data() ?? [],
    this.projection.loading() || this.projection.error() ? null : this.projection.data(), this.today()));
  protected filteredGoals = computed(() => {
    const q = normalizedSearch(this.search());
    return this.goalRows().filter(g => (!q || normalizedSearch(`${g.goal.label} ${g.goal.typeLabel ?? g.goal.type}`).includes(q))
      && (this.typeFilter() === 'all' || g.goal.type === this.typeFilter())
      && (this.statusFilter() === 'all' || (this.statusFilter() === 'overdue' ? g.overdue : g.status === this.statusFilter())))
      .sort((a, b) => (this.sort() === 'amount' ? b.goal.targetTodayCents - a.goal.targetTodayCents
        : this.sort() === 'gap' ? (b.gapCents ?? -1) - (a.gapCents ?? -1)
        : a.goal.date.localeCompare(b.goal.date)) || a.goal.label.localeCompare(b.goal.label, 'fr'));
  });
  // Somme des montants visés : agrégat du registre (patrimoine.ciblesDesObjectifs), servi avec la projection.
  protected goalsTargetTodayCents = computed(() => this.projection.data()?.goalsTargetTodayCents ?? null);
  protected coveredCount = computed(() => this.goalRows().filter(g => g.status === 'funded').length);
  protected coverageAvailable = computed(() => this.projection.data()?.status === 'estimate' && !this.projection.loading() && !this.projection.error() && !!this.goals.data());
  protected attentionCount = computed(() => this.goalRows().filter(g => g.overdue || g.status !== 'funded').length);
  protected nextGoal = computed(() => this.goalRows().filter(g => !g.overdue).sort((a,b) => a.goal.date.localeCompare(b.goal.date))[0] ?? null);
  protected priorityGoal = computed(() => [...this.filteredGoals()].filter(g => g.overdue || g.status !== 'funded')
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.goal.date.localeCompare(b.goal.date))[0] ?? null);
  protected settingEditor = bpmQueryState<'savings' | 'wealth' | 'projection' | null>('reglage', null, {
    parse: value => value === 'savings' || value === 'wealth' || value === 'projection' ? value : null,
  });
  protected settingChoice = signal<'savings' | 'wealth'>('savings');
  protected settingTitle = computed(() => this.settingEditor() === 'wealth' ? texteDuSite('libelle.patrimoine.objectifs.preparer-mon-cap-patrimonial') : this.settingEditor() === 'projection' ? texteDuSite('libelle.patrimoine.objectifs.fixer-mon-scenario') : texteDuSite('libelle.patrimoine.objectifs.preparer-mon-epargne-par-periode'));
  protected openSetting(setting: 'savings' | 'wealth' | 'projection') {
    if (setting !== 'projection') this.settingChoice.set(setting);
    const view = setting === 'projection' ? 'projection' : 'reperes';
    // Chaque réglage vit dans sa sous-page : on l'y ouvre, ou on l'ouvre sur place si l'on y est déjà.
    if (this.workspace() && this.view() === view) void this.ctx.setQuery({ reglage: setting });
    else void this.router.navigate([this.modulePath(view === 'projection' ? '/vision/projection' : '/vision/reperes')], { queryParams: { ...this.carry(), reglage: setting } });
  }
  protected closeSetting() { void this.ctx.setQuery({ reglage: null }, { replace: true }); }
  protected reviewAttention() {
    if (this.workspace()) {
      void this.router.navigate([this.modulePath('/vision')], { queryParams: { ...this.carry(), status: 'all', q: null, type: 'all', sort: 'date', goal: this.priorityGoal()?.goal.id ?? null } });
      return;
    }
    void this.ctx.setQuery({ status: 'all', q: null, type: 'all', sort: 'date' });
    if (this.priorityGoal()) this.editGoal(this.priorityGoal()!.goal);
  }
  private lastWrite = signal<'savings' | 'wealth' | 'projection' | 'remove' | null>(null);
  protected commandBusy = computed(() => this.savingsBusy() || this.wealthBusy() || this.hypBusy() || this.removing());
  protected pendingSetting = computed(() => {
    if (this.view() === 'projection' && this.hypDirty()) return 'projection';
    if (this.view() === 'reperes' && this.settingChoice() === 'wealth' && this.wealthDirty()) return 'wealth';
    if (this.savingsDirty()) return 'savings';
    if (this.wealthDirty()) return 'wealth';
    return this.hypDirty() ? 'projection' : null;
  });
  protected primaryKind = computed(() => {
    if (this.pendingSetting()) return 'save';
    if (this.view() === 'projection') return 'projection';
    if (this.view() === 'reperes') return 'setting';
    if (!this.goalRows().length) return 'create';
    if (!this.filteredGoals().length) return 'reset';
    if (this.priorityGoal()?.overdue) return 'goal';
    if (!this.coverageAvailable()) return 'projection';
    return this.priorityGoal() ? 'goal' : 'create';
  });
  protected primaryLabel = computed(() => {
    if (this.commandBusy()) return 'Enregistrement…';
    switch (this.primaryKind()) {
      case 'save': return this.pendingSetting() === 'wealth' ? texteDuSite('libelle.patrimoine.objectifs.enregistrer-le-cap-saisi') : this.pendingSetting() === 'projection' ? texteDuSite('libelle.patrimoine.objectifs.enregistrer-le-scenario-saisi') : texteDuSite('libelle.patrimoine.objectifs.enregistrer-lepargne-saisie');
      case 'goal': return `Revoir ${this.priorityGoal()!.goal.label}`;
      case 'projection': return this.view() === 'projection' ? texteDuSite('libelle.patrimoine.objectifs.fixer-les-hypotheses') : texteDuSite('libelle.patrimoine.objectifs.calculer-la-couverture-des-objectifs');
      case 'setting': return this.settingChoice() === 'wealth' ? texteDuSite('libelle.patrimoine.objectifs.regler-mon-cap-patrimonial') : texteDuSite('libelle.patrimoine.objectifs.regler-mon-epargne-visee');
      case 'reset': return texteDuSite('libelle.patrimoine.objectifs.afficher-tous-les-objectifs');
      default: return texteDuSite('libelle.patrimoine.objectifs.creer-un-objectif-date-2');
    }
  });
  protected runPrimary() {
    switch (this.primaryKind()) {
      case 'save':
        if (this.pendingSetting() === 'wealth') void this.saveWealth();
        else if (this.pendingSetting() === 'projection') void this.saveHypotheses();
        else void this.saveSavings();
        break;
      case 'goal': this.editGoal(this.priorityGoal()!.goal); break;
      case 'projection': this.openSetting('projection'); break;
      case 'setting': this.openSetting(this.settingChoice()); break;
      case 'reset': this.resetFilters(); break;
      default: this.editGoal(null);
    }
  }
  protected pageScope = computed(() => {
    const profile = `${this.summary.data()?.context.user.label ?? 'Profil actif'} · `;
    if (this.pendingSetting()) return profile + texteDuSite(this.pendingSetting() === 'wealth' ? 'libelle.patrimoine.objectifs.cap-patrimonial-saisie-a-enregistrer' : this.pendingSetting() === 'projection' ? 'libelle.patrimoine.objectifs.hypotheses-saisie-a-enregistrer' : 'libelle.patrimoine.objectifs.epargne-visee-saisie-a-enregistrer');
    if (this.view() === 'projection') return profile + texteDuSite('libelle.patrimoine.objectifs.simulation-sur-ans', { nombre: this.profile.data()?.principal.vision.horizonYears ?? '—' });
    if (this.view() === 'reperes') return profile + texteDuSite(this.settingChoice() === 'wealth' ? 'libelle.patrimoine.objectifs.reperes-selection-cap' : 'libelle.patrimoine.objectifs.reperes-selection-epargne');
    return profile + texteDuSite(this.hasFilters() ? 'libelle.patrimoine.objectifs.selection-filtree-affiches-sur' : 'libelle.patrimoine.objectifs.tous-les-objectifs-affiches-sur', { nombre: this.filteredGoals().length, total: this.goalRows().length }) + (this.priorityGoal() ? texteDuSite('libelle.patrimoine.objectifs.suffixe-priorite', { libelle: this.priorityGoal()!.goal.label }) : '');
  });
  protected pageResult = computed<BpmPageResult | null>(() => {
    const error = this.lastWrite() === 'wealth' ? this.wealthError() : this.lastWrite() === 'savings' ? this.savingsError() : this.lastWrite() === 'projection' ? this.hypError() : this.lastWrite() === 'remove' ? this.removeError() : '';
    if (error) return { message: error, tone: 'danger' };
    if (this.commandBusy()) return { message: texteDuSite('libelle.patrimoine.objectifs.enregistrement-de-votre-modification'), tone: 'info' };
    if (!this.message() || this.pendingSetting()) return null;
    if (this.profile.loading() || this.goals.loading() || this.projection.loading()) return { message: texteDuSite('libelle.patrimoine.objectifs.message-actualisation-des-resultats', { message: this.message() }), tone: 'info' };
    if (this.profile.error() || this.projection.error()) return { message: `${this.message()} ` + texteDuSite('libelle.patrimoine.objectifs.resultat-actualise-indisponible', { erreur: (this.profile.error() ?? this.projection.error())!.message }), tone: 'warning' };
    return { message: this.message(), tone: 'success' };
  });
  protected pageFocus = computed<BpmPageFocus | null>(() => {
    const p = this.profile.data();
    if (!p) return null;
    if (this.pendingSetting()) return { title: this.pendingSetting() === 'projection' ? texteDuSite('libelle.patrimoine.objectifs.vos-hypotheses-modifiees-attendent-leur-enregistrement') : texteDuSite('libelle.patrimoine.objectifs.vous-avez-un-repere-non-enregistre'), detail: this.pendingSetting() === 'projection' ? texteDuSite('libelle.patrimoine.objectifs.enregistrez-vos-hypotheses-pour-recalculer-le') : 'Enregistrez le repère saisi ; les autres réglages sont conservés.', tone: 'warning' };
    if (this.view() === 'projection') {
      if (this.projection.error()) return { title: texteDuSite('libelle.patrimoine.objectifs.la-projection-est-indisponible'), detail: this.projection.error()!.message, tone: 'warning' };
      if (this.showsSavingsProjection()) {
        const forecast = this.projection.data();
        if (!forecast || forecast.status === 'estimate') return null;
        return {
          title: forecast.hypotheses.contributionCents === null ? 'Objectif d’épargne à définir' : texteDuSite('libelle.patrimoine.objectifs.patrimoine-de-depart-a-renseigner'),
          detail: forecast.reason ?? '',
          tone: 'info',
        };
      }
      return this.coverageAvailable()
        ? { title: texteDuSite('libelle.patrimoine.objectifs.scenario-calcule-sur-valeur-ans', { valeur: p.principal.vision.horizonYears }), detail: texteDuSite('libelle.patrimoine.objectifs.nombre-accord-nombre-objectif-objectifs-accord', { nombre: this.coveredCount(), nombreB: this.goalRows().length }), tone: 'info' }
        : { title: texteDuSite('libelle.patrimoine.objectifs.la-couverture-des-objectifs-reste-a'), detail: this.projection.data()?.reason ?? texteDuSite('libelle.patrimoine.objectifs.verifiez-le-patrimoine-initial-et-les'), tone: 'warning' };
    }
    if (this.view() === 'reperes') {
      if (p.principal.vision.savingsTargetCents === null) return { title: texteDuSite('libelle.patrimoine.objectifs.quelle-epargne-viser-a-chaque-periode'), detail: texteDuSite('libelle.patrimoine.objectifs.fixez-dabord-ce-repere-pour-savoir'), tone: 'info' };
      if (p.principal.patrimoine.objectiveCents === null) return { title: texteDuSite('libelle.patrimoine.objectifs.votre-cap-patrimonial-reste-a-definir'), detail: texteDuSite('libelle.patrimoine.objectifs.donnez-une-cible-au-stock-que'), tone: 'info' };
      return { title: texteDuSite('libelle.patrimoine.objectifs.vos-reperes-depargne-et-de-patrimoine'), detail: texteDuSite('libelle.patrimoine.objectifs.vous-pouvez-ajuster-chaque-cible-depuis'), tone: 'success' };
    }
    if (!this.goals.data()) return null;
    if (!this.goalRows().length) return { title: texteDuSite('libelle.patrimoine.objectifs.preparez-votre-premier-objectif'), detail: texteDuSite('libelle.patrimoine.objectifs.un-montant-et-une-date-suffisent'), tone: 'info' };
    if (!this.filteredGoals().length && this.hasFilters()) return { title: texteDuSite('libelle.patrimoine.objectifs.aucun-objectif-dans-cette-selection'), detail: texteDuSite('libelle.patrimoine.objectifs.elargissez-les-filtres-pour-retrouver-les'), tone: 'info' };
    const priority = this.priorityGoal();
    if (priority?.overdue) return { title: texteDuSite('libelle.patrimoine.objectifs.echeance-passee-libelle', { libelle: priority.goal.label }), detail: texteDuSite('libelle.patrimoine.objectifs.verifiez-sa-date-ou-retirez-cette'), tone: 'warning' };
    if (!this.coverageAvailable()) return { title: texteDuSite('libelle.patrimoine.objectifs.le-financement-de-vos-objectifs-reste'), detail: texteDuSite('libelle.patrimoine.objectifs.completez-le-scenario-pour-comparer-vos'), tone: 'info' };
    if (priority) return { title: texteDuSite('libelle.patrimoine.objectifs.objectifs-a-examiner', { nombre: this.filteredGoals().filter(goal => goal.overdue || goal.status !== 'funded').length }), detail: texteDuSite('libelle.patrimoine.objectifs.commencez-par-libelle-libelle2', { libelle: priority.goal.label, libelleB: priority.statusLabel.toLowerCase() }), tone: 'warning' };
    return { title: this.hasFilters() ? texteDuSite('libelle.patrimoine.objectifs.les-objectifs-affiches-sont-couverts-dans') : texteDuSite('libelle.patrimoine.objectifs.tous-vos-objectifs-sont-couverts-dans'), detail: 'Cette estimation prépare vos décisions ; elle ne réserve aucun argent.', tone: 'success' };
  });
  protected hasFilters = computed(() => !!this.search() || this.typeFilter() !== 'all' || this.statusFilter() !== 'all');
  protected resetFilters() { this.search.set(''); this.typeFilter.set('all'); this.statusFilter.set('all'); }
  protected requestRemoval(goal: LifeGoal) { this.removeError.set(''); this.confirmGoal.set(goal); }
  protected refreshAll() { this.refresh.bump(); }
  protected goalEffect(goal: LifeGoal) {
    const type = this.profile.data()?.goalTypes.find(t => t.key === goal.type);
    return type?.consumes === false ? texteDuSite('libelle.patrimoine.objectifs.reserve-une-part-du-capital-dans') : texteDuSite('libelle.patrimoine.objectifs.consomme-du-capital-a-lecheance-dans');
  }
  protected contributionCadenceLabel = computed(() => {
    const cadence = this.projection.data()?.hypotheses?.cadence;
    return cadence ? `par ${CADENCES[cadence]}` : '';
  });
  protected projectionYears = computed(() =>
    (this.projection.data()?.rows ?? []).map((r) => String(r.year)),
  );
  protected projectionSeries = computed<ChartSeries[]>(() => [
    {
      key: 'nominal',
      label: texteDuSite('libelle.patrimoine.objectifs.valeur-nominale'),
      color: 'var(--s-nominal)',
      kind: 'line',
      values: (this.projection.data()?.rows ?? []).map((r) => r.nominalCents),
    },
    {
      key: 'real',
      label: this.savingsProjection ? texteDuSite('libelle.patrimoine.objectifs.euros-de-depart') : 'Euros d’aujourd’hui',
      color: 'var(--s-real)',
      kind: 'line',
      dashed: true,
      values: (this.projection.data()?.rows ?? []).map((r) => r.realCents),
    },
  ]);
  private lastUser = this.user();
  constructor() {
    inject(BpmDrafts).fields('vision-workspace', this, [
      'wealthTarget', 'wealthDirty', 'savingsTarget', 'savingsDirty', 'hypDirty',
      'horizon', 'rate', 'inflation', 'inflationSource', 'contribution', 'cadence', 'settingChoice',
    ], inject(DestroyRef));
    effect(() => {
      const user = this.user();
      untracked(() => {
        if (user !== this.lastUser) {
          this.resetFilters(); this.closeGoal();
          this.wealthDirty.set(false); this.savingsDirty.set(false); this.hypDirty.set(false);
        }
        this.lastUser = user;
        this.confirmGoal.set(null); this.message.set('');
      });
    });
    effect(() => {
      const p = this.profile.data();
      if (!p) return;
      untracked(() => {
        if (!this.wealthDirty()) this.resetWealth();
        if (!this.savingsDirty()) this.resetSavings();
        if (!this.hypDirty()) this.fillHypotheses(p.principal.vision);
      });
    });
    effect(() => {
      const f = this.fragment();
      if (f === 'hypotheses') this.hypOpen.set(true);
      if (f === 'cap-patrimonial') this.settingChoice.set('wealth');
      if (f === 'epargne') this.settingChoice.set('savings');
    });
  }
  protected resetWealth() {
    this.wealthTarget.set(
      euroText(this.profile.data()?.principal.patrimoine.objectiveCents ?? null),
    );
    this.wealthDirty.set(false);
    this.wealthError.set('');
  }
  protected resetSavings() {
    this.savingsTarget.set(
      euroText(this.profile.data()?.principal.vision.savingsTargetCents ?? null),
    );
    this.savingsDirty.set(false);
    this.savingsError.set('');
  }
  protected async saveWealth() {
    this.lastWrite.set('wealth');
    this.message.set('');
    const p = this.profile.data();
    if (!p || this.wealthBusy()) return;
    const objective = parseAmount(this.wealthTarget());
    if (objective === 'invalid' || (objective !== null && objective < 0))
      return this.wealthError.set(texteDuSite('libelle.patrimoine.objectifs.saisissez-un-montant-positif-ou-laissez'));
    this.wealthBusy.set(true);
    this.wealthError.set('');
    try {
      await this.bpm.updatePatrimoine({
        expectedRevision: p.principal.patrimoine.revision,
        objective,
      });
      this.wealthDirty.set(false);
      this.message.set(texteDuSite('libelle.patrimoine.objectifs.cap-patrimonial-enregistre'));
      if (this.settingEditor() === 'wealth') this.closeSetting();
      this.refresh.bump();
    } catch (e) {
      this.wealthError.set(toApiError(e).message);
    } finally {
      this.wealthBusy.set(false);
    }
  }
  protected async saveSavings() {
    this.lastWrite.set('savings');
    this.message.set('');
    const p = this.profile.data();
    if (!p || this.savingsBusy()) return;
    const savingsTarget = parseAmount(this.savingsTarget());
    if (savingsTarget === 'invalid' || (savingsTarget !== null && savingsTarget < 0))
      return this.savingsError.set(texteDuSite('libelle.patrimoine.objectifs.saisissez-un-montant-positif-ou-laissez'));
    this.savingsBusy.set(true);
    this.savingsError.set('');
    try {
      await this.bpm.updateVision({ expectedRevision: p.principal.revision, savingsTarget });
      this.savingsDirty.set(false);
      this.message.set(texteDuSite('libelle.patrimoine.objectifs.epargne-visee-enregistree'));
      if (this.settingEditor() === 'savings') this.closeSetting();
      this.refresh.bump();
    } catch (e) {
      this.savingsError.set(toApiError(e).message);
    } finally {
      this.savingsBusy.set(false);
    }
  }
  protected recordResult(text: string) { this.lastWrite.set(null); this.message.set(text); }
  protected goalSaved(text: string) {
    this.closeGoal();
    this.recordResult(text);
  }
  protected async removeGoal() {
    this.lastWrite.set('remove');
    this.message.set('');
    const g = this.confirmGoal();
    if (!g || this.removing()) return;
    this.removing.set(true);
    this.removeError.set('');
    try {
      await this.bpm.removeGoal(g.id, g.revision);
      this.confirmGoal.set(null);
      this.message.set(`Objectif « ${g.label} » retiré.`);
      this.refresh.bump();
    } catch (e) {
      this.removeError.set(toApiError(e).message);
    } finally {
      this.removing.set(false);
    }
  }
  /** Cockpit : un objectif dont la date est passée se reporte d'un an d'un geste, sans ouvrir l'éditeur. */
  protected postponing = signal<string | null>(null);
  protected async postponeGoal(goal: LifeGoal) {
    if (this.postponing() || this.commandBusy()) return;
    const [year, rest] = [Number(goal.date.slice(0, 4)), goal.date.slice(4)];
    // Reporter jusqu'à une date à venir : un objectif très en retard ne reste pas dépassé après le geste.
    const next = Math.max(year + 1, new Date().getFullYear() + (`${new Date().getFullYear()}${rest}` > new Date().toISOString().slice(0, 10) ? 0 : 1));
    const date = `${next}${rest}`;
    this.postponing.set(goal.id);
    this.lastWrite.set(null);
    try {
      await this.bpm.updateGoal(goal.id, { expectedRevision: goal.revision, date });
      this.message.set(texteDuSite('libelle.patrimoine.objectifs.objectif-libelle-reporte-au-date', { libelle: goal.label, date: shortDate(date) }));
      this.refresh.bump();
    } catch (e) {
      this.message.set(toApiError(e).message);
    } finally {
      this.postponing.set(null);
    }
  }
  private fillHypotheses(v: Vision) {
    this.horizon.set(String(v.horizonYears));
    this.rate.set(v.annualReturnPct === null ? '' : String(v.annualReturnPct));
    this.inflation.set(String(v.inflationPct));
    this.inflationSource.set(v.inflationSource);
    this.contribution.set(euroText(v.contributionCents));
    this.cadence.set(v.contributionCadence);
  }
  protected resetHypotheses() {
    const p = this.profile.data();
    if (p) this.fillHypotheses(p.principal.vision);
    this.hypDirty.set(false);
    this.hypError.set('');
  }
  protected async saveHypotheses() {
    this.lastWrite.set('projection');
    this.message.set('');
    const p = this.profile.data();
    if (!p || this.hypBusy()) return;
    const horizonYears = num(this.horizon());
    const annualReturnPct = num(this.rate());
    const inflationPct = num(this.inflation());
    const contribution = this.savingsProjection ? null : parseAmount(this.contribution());
    // Bornes réglées dans Réglages › Paramètres du site › Bornes de saisie (les mêmes que le serveur).
    const { borneHorizon: h, borneRendement: r, borneInflation: inf } = seuils();
    const signe = (n: number) => (n < 0 ? `−${-n}` : String(n));
    if (
      horizonYears === null ||
      !Number.isInteger(horizonYears) ||
      horizonYears < h.min ||
      horizonYears > h.max
    )
      return this.hypError.set(texteDuSite('libelle.patrimoine.objectifs.choisissez-un-horizon-de-valeur-a', { valeur: h.min, valeurB: h.max }));
    if (
      annualReturnPct !== null &&
      (!Number.isFinite(annualReturnPct) || annualReturnPct < r.min || annualReturnPct > r.max)
    )
      return this.hypError.set(texteDuSite('libelle.patrimoine.objectifs.le-rendement-doit-etre-compris-entre', { valeur: signe(r.min), valeurB: signe(r.max) }));
    if (
      inflationPct === null ||
      !Number.isFinite(inflationPct) ||
      inflationPct < inf.min ||
      inflationPct > inf.max
    )
      return this.hypError.set(texteDuSite('libelle.patrimoine.objectifs.linflation-doit-etre-comprise-entre-valeur', { valeur: signe(inf.min), valeurB: signe(inf.max) }));
    if (contribution === 'invalid')
      return this.hypError.set(texteDuSite('libelle.patrimoine.objectifs.saisissez-un-apport-en-euros-ou'));
    this.hypBusy.set(true);
    this.hypError.set('');
    try {
      await this.bpm.updateVision({
        expectedRevision: p.principal.revision,
        horizonYears,
        annualReturnPct,
        inflationPct,
        inflationSource: this.inflationSource().trim(),
        ...(this.savingsProjection ? {} : { contribution, contributionCadence: this.cadence() }),
      });
      this.hypDirty.set(false);
      this.hypOpen.set(false);
      this.message.set(texteDuSite('libelle.patrimoine.objectifs.hypotheses-enregistrees'));
      void this.ctx.setQuery({ reglage: null, effort: null }, { replace: true });
      this.refresh.bump();
    } catch (e) {
      this.hypError.set(toApiError(e).message);
    } finally {
      this.hypBusy.set(false);
    }
  }
}
