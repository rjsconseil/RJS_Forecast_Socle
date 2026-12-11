import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { RecetteContext, toApiError } from '../../../core/api.service';
import { CentsPipe, PercentPipe, ShortDatePipe, shortDate } from '../../../core/format';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe } from '../../../core/textes';
import { BpmApi } from '../../../bpm/contrat-interface/ecrans';
import type { LifeGoal } from '../../../bpm/contrat-interface/ecrans';
import { BpmPageContext, BpmPageFocus, BpmPageFrame, BpmPageResult, BpmRefresh, BpmState, bpmLoader } from '../../../bpm/contrat-interface/ecrans';
import { BpmAmount } from '../../../bpm/contrat-interface/ecrans';
import { BPM_PAGE_PATH } from '../../../bpm/contrat-interface/ecrans';
import { BpmRouterLink } from '../../../bpm/contrat-interface/ecrans';
import { BpmModal } from '../../../bpm/contrat-interface/ecrans';
import { bpmQueryState } from '../../../bpm/contrat-interface/ecrans';
import { BpmGoalEditor } from '../../../bpm/contrat-interface/ecrans';
import { normalizedSearch, objectiveRows } from '../../../bpm/contrat-interface/ecrans';

/**
 * Objectifs datés (étape 5 du parcours) : copie de l'écran BPM « Patrimoine et objectifs » (`bpm/objectives`),
 * réduite au suivi des objectifs datés. Les repères d'épargne, le patrimoine visé et les hypothèses de la
 * projection se règlent sur « Objectif et projection » : chaque geste qui en dépend y mène (adresse métier
 * `/vision/projection`, traduite par `BPM_PAGE_PATH`). La projection suit toujours l'épargne visée par cycle.
 */
@Component({
  selector: 'mpv-objectifs-dates',
  providers: [BpmPageContext],
  imports: [TextePipe, FigureLabelPipe, BpmAmount, FormsModule, BpmRouterLink, BpmPageFrame, CentsPipe, ShortDatePipe, PercentPipe,
    BpmGoalEditor, BpmState, BpmModal],
  styleUrl: './mpv-objectifs-dates.page.scss',
  templateUrl: './mpv-objectifs-dates.page.html',
})
export class MpvObjectifsDatesPage {
  private readonly modulePath = inject(BPM_PAGE_PATH);
  private readonly ctx = inject(BpmPageContext);
  private readonly bpm = inject(BpmApi);
  private readonly refresh = inject(BpmRefresh);
  private readonly router = inject(Router);
  private readonly user = inject(RecetteContext).userId;
  protected readonly carry = computed(() => Object.fromEntries(this.ctx.query().keys.map(key => [key, this.ctx.query().get(key)!])));

  protected search = bpmQueryState('q', '', { replace: true });
  protected typeFilter = bpmQueryState('type', 'all', { replace: false });
  protected statusFilter = bpmQueryState('status', 'all', { replace: false });
  protected sort = bpmQueryState('sort', 'date', { replace: false });
  protected profile = bpmLoader(() => 0, () => this.bpm.setupProfile());
  protected summary = bpmLoader(() => 0, () => this.bpm.summary());
  protected goals = bpmLoader(() => 0, () => this.bpm.goals());
  protected projection = bpmLoader(() => 0, () => this.bpm.projection({ basis: 'savings-goal' }));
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
  protected postponing = signal<string | null>(null);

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
  protected nextGoal = computed(() => this.goalRows().filter(g => !g.overdue).sort((a, b) => a.goal.date.localeCompare(b.goal.date))[0] ?? null);
  protected priorityGoal = computed(() => [...this.filteredGoals()].filter(g => g.overdue || g.status !== 'funded')
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.goal.date.localeCompare(b.goal.date))[0] ?? null);
  protected hasFilters = computed(() => !!this.search() || this.typeFilter() !== 'all' || this.statusFilter() !== 'all');

  /** Le geste principal suit l'état des objectifs ; un réglage du scénario mène à Objectif et projection. */
  protected primaryKind = computed(() => {
    if (!this.goalRows().length) return 'create';
    if (!this.filteredGoals().length) return 'reset';
    if (this.priorityGoal()?.overdue) return 'goal';
    if (!this.coverageAvailable()) return 'projection';
    return this.priorityGoal() ? 'goal' : 'create';
  });
  protected primaryLabel = computed(() => {
    if (this.removing()) return 'Enregistrement…';
    switch (this.primaryKind()) {
      case 'goal': return `Revoir ${this.priorityGoal()!.goal.label}`;
      case 'projection': return texteDuSite('libelle.bpm.objectives.calculer-la-couverture-des-objectifs');
      case 'reset': return texteDuSite('libelle.bpm.objectives.afficher-tous-les-objectifs');
      default: return texteDuSite('libelle.mpv.patrimoine.objectifs-dates.creer-un-objectif-date');
    }
  });
  protected runPrimary() {
    switch (this.primaryKind()) {
      case 'goal': this.editGoal(this.priorityGoal()!.goal); break;
      case 'projection': this.openObjectif(); break;
      case 'reset': this.resetFilters(); break;
      default: this.editGoal(null);
    }
  }
  /** Épargne visée, patrimoine visé, horizon et rendement : une seule page les règle, Objectif et projection. */
  protected openObjectif() { void this.router.navigate([this.modulePath('/vision/projection')], { queryParams: this.periodOnly() }); }
  private periodOnly() { const period = this.ctx.query().get('period'); return period ? { period } : {}; }

  protected pageScope = computed(() => `${this.summary.data()?.context.user.label ?? 'Profil actif'} · ${this.hasFilters() ? 'Sélection filtrée' : 'Tous les objectifs'} · ${this.filteredGoals().length} affiché(s) sur ${this.goalRows().length}${this.priorityGoal() ? ` · priorité : ${this.priorityGoal()!.goal.label}` : ''}`);
  protected pageResult = computed<BpmPageResult | null>(() => {
    if (this.removeError()) return { message: this.removeError(), tone: 'danger' };
    if (this.removing()) return { message: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.enregistrement-de-votre-modification'), tone: 'info' };
    if (!this.message()) return null;
    if (this.goals.loading() || this.projection.loading()) return { message: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.message-actualisation-des-resultats', { message: this.message() }), tone: 'info' };
    if (this.projection.error()) return { message: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.message-le-resultat-actualise-reste-indisponible', { message: this.message(), message2: this.projection.error()!.message }), tone: 'warning' };
    return { message: this.message(), tone: 'success' };
  });
  protected pageFocus = computed<BpmPageFocus | null>(() => {
    if (!this.profile.data() || !this.goals.data()) return null;
    if (!this.goalRows().length) return { title: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.preparez-votre-premier-objectif'), detail: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.un-montant-et-une-date-suffisent'), tone: 'info' };
    if (!this.filteredGoals().length && this.hasFilters()) return { title: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.aucun-objectif-dans-cette-selection'), detail: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.elargissez-les-filtres-pour-retrouver-les'), tone: 'info' };
    const priority = this.priorityGoal();
    if (priority?.overdue) return { title: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.echeance-passee-libelle', { libelle: priority.goal.label }), detail: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.verifiez-sa-date-ou-retirez-cette'), tone: 'warning' };
    if (!this.coverageAvailable()) return { title: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.le-financement-de-vos-objectifs-reste'), detail: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.completez-le-scenario-pour-comparer-vos'), tone: 'info' };
    if (priority) return { title: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.nombre-objectifs-a-examiner', { nombre: this.filteredGoals().filter(goal => goal.overdue || goal.status !== 'funded').length }), detail: texteDuSite('libelle.mpv.patrimoine.objectifs-dates.commencez-par-libelle-statut', { libelle: priority.goal.label, statut: priority.statusLabel.toLowerCase() }), tone: 'warning' };
    return { title: this.hasFilters() ? texteDuSite('libelle.mpv.patrimoine.objectifs-dates.les-objectifs-affiches-sont-couverts-dans') : texteDuSite('libelle.mpv.patrimoine.objectifs-dates.tous-vos-objectifs-sont-couverts-dans'), detail: 'Cette estimation prépare vos décisions ; elle ne réserve aucun argent.', tone: 'success' };
  });

  private lastUser = this.user();
  constructor() {
    effect(() => {
      const user = this.user();
      untracked(() => {
        if (user !== this.lastUser) { this.resetFilters(); this.closeGoal(); }
        this.lastUser = user;
        this.confirmGoal.set(null); this.message.set('');
      });
    });
  }

  protected resetFilters() { this.search.set(''); this.typeFilter.set('all'); this.statusFilter.set('all'); }
  protected requestRemoval(goal: LifeGoal) { this.removeError.set(''); this.confirmGoal.set(goal); }
  protected refreshAll() { this.refresh.bump(); }
  protected goalEffect(goal: LifeGoal) {
    const type = this.profile.data()?.goalTypes.find(t => t.key === goal.type);
    return type?.consumes === false ? texteDuSite('libelle.mpv.patrimoine.objectifs-dates.reserve-une-part-du-capital-dans') : texteDuSite('libelle.mpv.patrimoine.objectifs-dates.consomme-du-capital-a-lecheance-dans');
  }
  protected goalSaved(text: string) {
    this.closeGoal();
    this.message.set(text);
  }
  protected async removeGoal() {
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
  /** Un objectif dont la date est passée se reporte d'un an d'un geste, sans ouvrir l'éditeur. */
  protected async postponeGoal(goal: LifeGoal) {
    if (this.postponing() || this.removing()) return;
    const [year, rest] = [Number(goal.date.slice(0, 4)), goal.date.slice(4)];
    // Reporter jusqu'à une date à venir : un objectif très en retard ne reste pas dépassé après le geste.
    const next = Math.max(year + 1, new Date().getFullYear() + (`${new Date().getFullYear()}${rest}` > new Date().toISOString().slice(0, 10) ? 0 : 1));
    const date = `${next}${rest}`;
    this.postponing.set(goal.id);
    try {
      await this.bpm.updateGoal(goal.id, { expectedRevision: goal.revision, date });
      this.message.set(texteDuSite('libelle.mpv.patrimoine.objectifs-dates.objectif-libelle-reporte-au-date', { libelle: goal.label, date: shortDate(date) }));
      this.refresh.bump();
    } catch (e) {
      this.message.set(toApiError(e).message);
    } finally {
      this.postponing.set(null);
    }
  }
}
