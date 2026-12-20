import { computed, Injectable, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { injectPageWorkspace } from '../../../plan/page-workspace';
import { newRequestKey, toApiError } from '../../../core/api.service';
import { COLUMNS, PRIORITY_LABEL, type TaskStatus } from '../../../core/models';
import { percentText } from '../../../core/format';
import {
  displayDate,
  dueTitle,
  dueUrgency,
  type FilterOption,
  normalizeSearch,
} from '../../../projects/workspace-parts';
import { BpmApi } from '../../../platform/connexion';
import type { BpmProjectCard, BpmProjectsOverview, ProjectBudget, ProjectOverrun } from '../../../platform/connexion';
import { BPM_CORE_LINKS } from '../ui/bpm-page-path';
import { BpmRefresh, bpmQueryState } from '../../../platform/connexion';
import type { BpmPageFocus } from '../ui/page-focus';
import { ProjectFunding } from '../ui/project-funding';

/**
 * Contrôleur headless du tableau des projets de la vie (DEC-04) : partagé par l'interface standard (BPM-Astra)
 * et les interfaces spécifiques (Mon projet de vie), via `bpm/contrat-interface/`.
 */
@Injectable()
export class BpmProjectsController {
  /** Enveloppe ouverte en fenêtre depuis la carte d'un projet (montant ou « À attribuer »). */
  readonly envelopeFor = signal<ProjectBudget | null>(null);
  async envelopeSaved(message: string) {
    this.envelopeFor.set(null);
    await this.load();
    this.notice.set({ text: message, error: false });
  }
  readonly workspace = injectPageWorkspace();
  readonly steeringProject = signal('');
  readonly steeredProject = computed(() => this.data()?.projects.find(p => p.project.id === this.steeringProject()) ?? this.data()?.projects[0] ?? null);
  readonly envelopeScale = signal(0);
  readonly envelopeDraft = signal<{ projectId: string; budgetId: string; revision: number; amount: number } | null>(null);
  readonly envelopeValue = computed(() => this.envelopeDraft()?.projectId === this.steeredProject()?.project.id ? this.envelopeDraft()!.amount : (this.steeredProject()?.budget?.allocationCents ?? 0) / 100);
  readonly envelopeMaximum = computed(() => Math.max(1000, this.envelopeScale(), (this.steeredProject()?.budget?.allocationCents ?? 0) / 50, this.envelopeValue()));
  selectSteeringProject(id: string) { this.steeringProject.set(id); this.envelopeDraft.set(null); this.envelopeScale.set(0); }
  prepareEnvelope(amount: number) {
    const project = this.steeredProject();
    if (!project?.budget || project.budget.abandoned || this.busy() || this.loading() || this.error()) return;
    const draft = this.envelopeDraft();
    this.envelopeDraft.set(draft?.projectId === project.project.id ? { ...draft, amount } : { projectId: project.project.id, budgetId: project.budget.budgetId, revision: project.budget.revision, amount });
  }
  async applyEnvelope() {
    const draft = this.envelopeDraft();
    if (!draft || draft.projectId !== this.steeredProject()?.project.id || this.steeredProject()?.budget?.abandoned || this.busy() || this.loading() || this.error() || !Number.isFinite(draft.amount) || draft.amount <= 0) return;
    await this.run(async () => {
      await this.bpm.allocate(draft.budgetId, draft.amount, draft.revision);
      this.envelopeDraft.set(null);
    }, texteDuSite('libelle.projets.liste.enveloppe-enregistree-aucun-debit-du-cycle'));
  }
  readonly reviewProjects = computed(() => this.visible().filter((p) => p.role === 'standard').sort((a, b) => this.reviewPriority(b) - this.reviewPriority(a)));
  private reviewPriority(p: BpmProjectCard) {
    return (p.budget?.pendingOverrun ? 100 : 0) + (!p.budget?.regime ? 80 : 0) +
      (p.budget?.deficit ? 60 : 0) + (p.project.dueDate && p.project.dueDate < (this.data()?.context.calculationDate ?? '') && p.view.column !== 'done' ? 40 : 0) +
      (p.view.time.taskCount === 0 ? 20 : 0);
  }
  reviewStep(p: BpmProjectCard): { page: string; label: string } {
    if (p.budget?.abandoned) return { page: 'budget', label: texteDuSite('libelle.projets.liste.ouvrir-le-bilan-du-projet') };
    if (!p.budget?.regime) return { page: 'budget', label: 'Attribuer l’enveloppe' };
    if (p.budget.pendingOverrun || (this.data()?.life.taskRequests.some((r) => r.coreProjectId === p.project.id))) return { page: 'budget', label: texteDuSite('libelle.projets.liste.accorder-ou-refuser-le-financement') };
    if (p.budget.deficit) return { page: 'budget', label: texteDuSite('libelle.projets.liste.revoir-le-budget') };
    if (p.view.column === 'done') return { page: 'budget', label: texteDuSite('libelle.projets.liste.controler-la-fin-du-projet') };
    return { page: 'taches', label: p.view.time.taskCount ? texteDuSite('libelle.projets.liste.poursuivre-les-taches') : texteDuSite('libelle.projets.liste.preparer-la-premiere-tache') };
  }
  readonly coreLinks = inject(BPM_CORE_LINKS);
  private bpm = inject(BpmApi);
  /** Décisions de financement communes à toutes les pages (mêmes gestes, mêmes messages). */
  private funding = inject(ProjectFunding);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  columns = COLUMNS;
  priority = PRIORITY_LABEL;
  readonly date = displayDate;
  readonly urgency = dueUrgency;
  readonly dueTitle = dueTitle;
  data = signal<BpmProjectsOverview | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);
  busy = signal(false);
  notice = signal<{ text: string; error: boolean } | null>(null);
  toolbarResult = computed(() => {
    const notice = this.notice();
    return notice ? { message: notice.text, tone: notice.error ? 'danger' as const : 'success' as const } : null;
  });
  candidate = signal('');
  /** « Autorisations et fin de cycle » : s'ouvre aussi depuis un lien (`?cycle=open`). */
  cycleOpen = signal(this.route.snapshot.queryParamMap.get('cycle') === 'open');
  /** Éditeur de projet par-dessus le tableau : `editProject=new` ou l'identifiant du projet. */
  projectEditor = bpmQueryState('editProject', '', { overlay: true });
  readonly taskEditor = bpmQueryState('editTask', '', { overlay: true });
  private readonly taskProject = bpmQueryState('taskProject', '');
  readonly taskProjectOptions = computed(() => (this.data()?.projects ?? []).filter(p => !p.budget?.abandoned).map(p => ({ projectId: p.project.id, title: p.project.title })));
  readonly taskProjectId = computed(() => this.taskProjectOptions().some(p => p.projectId === this.taskProject()) ? this.taskProject() : '');
  openTask(projectId = '') {
    this.taskProject.set(projectId);
    this.taskEditor.set('new');
  }
  async taskSaved(message: string) {
    this.taskEditor.set('');
    await this.load();
    this.notice.set({ text: message, error: false });
  }
  readonly cockpitPriorities = computed(() => {
    const projects = this.data()?.projects ?? [];
    const today = this.data()?.context.calculationDate ?? '';
    return [
      { key: 'open', label: 'Projets à poursuivre', count: projects.filter(p => !p.budget?.abandoned && p.view.column !== 'done').length, hint: texteDuSite('libelle.projets.liste.organiser-les-prochaines-taches') },
      { key: 'unfunded', label: texteDuSite('libelle.projets.liste.sans-enveloppe'), count: this.unfundedCount(), hint: texteDuSite('libelle.projets.liste.preparer-leurs-moyens') },
      { key: 'requests', label: texteDuSite('libelle.projets.liste.projets-avec-demandes'), count: projects.filter(p => this.hasRequest(p.project.id)).length, hint: texteDuSite('libelle.projets.liste.accorder-ou-refuser') },
      { key: 'late', label: texteDuSite('libelle.projets.liste.echeances-depassees'), count: projects.filter(p => !p.budget?.abandoned && p.view.column !== 'done' && p.project.dueDate && p.project.dueDate < today).length, hint: texteDuSite('libelle.projets.liste.revoir-les-dates-et-les-taches') },
    ];
  });
  private hasRequest(projectId: string) { return !!this.data()?.life.taskRequests.some(r => r.coreProjectId === projectId) || !!this.data()?.life.pendingRequests.some(r => r.coreProjectId === projectId); }
  focusProjects(attention: string) { this.setParams({ attention, project: null, q: null }); }
  editingProject = computed(() => this.data()?.projects.find((p) => p.project.id === this.projectEditor())?.project ?? null);
  /** Budget du projet modifié (projet de la vie financé) : son taux horaire se règle dans la même fenêtre. */
  editingBudget = computed(() => {
    const b = this.data()?.projects.find((p) => p.project.id === this.projectEditor())?.budget;
    return b && b.kind === 'standard' ? { budgetId: b.budgetId, revision: b.revision, hourlyRateCents: b.taskCost?.hourlyRateCents ?? null, mode: b.taskCost?.mode ?? 'time-left', essential: b.essential === true } : null;
  });
  projectSaved(project: { projectId: string; title: string }) {
    const created = !this.editingProject();
    this.projectEditor.set('');
    void this.load();
    this.notice.set({ text: created ? texteDuSite('libelle.projets.liste.projet-titre-cree-attribuez-lui-une', { titre: project.title }) : texteDuSite('libelle.projets.fiche.projet-enregistre'), error: false });
  }
  private params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  search = computed(() => this.params().get('q') ?? '');
  filter = computed(() => this.params().get('project') || 'all');
  attention = computed(() => this.params().get('attention') || 'all');
  unfundedCount = computed(
    () => (this.data()?.projects ?? []).filter((p) => !p.budget?.abandoned && !p.budget?.regime).length,
  );
  hasPriorityAction = computed(() => {
    const data = this.data();
    return !!data && !!(data.life.pendingRequests.length || data.life.billable.length || data.life.taskRequests.length || this.unfundedCount());
  });

  scopeText(visibleCount: number, totalCount: number): string {
    return texteDuSite('libelle.projets.liste.section-tous-les-projets-de-la', { nombre: visibleCount, nombreB: totalCount });
  }
  pendingRequestsTitle(count: number): string {
    return texteDuSite('libelle.projets.liste.nombre-accord-nombre-autorisation-autorisations-de', { nombre: count });
  }
  unfundedTitle(count: number): string {
    return texteDuSite('libelle.projets.liste.nombre-accord-nombre-projet-projets-attendent', { nombre: count });
  }
  summaryTitle(visibleCount: number, fundedCount: number): string {
    return texteDuSite('libelle.projets.liste.nombre-accord-nombre-projet-projets-dans', { nombre: visibleCount, nombreB: fundedCount });
  }

  toolbarScope = computed(() => this.scopeText(this.visible().length, this.cards().length));
  pageFocus = computed<BpmPageFocus>(() => {
    const d = this.data();
    if (this.error())
      return {
        title: texteDuSite('libelle.projets.liste.les-projets-nont-pas-pu-etre'),
        detail: this.error()!,
        tone: 'danger',
      };
    if (!d) return { title: texteDuSite('libelle.projets.liste.lecture-des-projets-et-de-leur'), tone: 'info' };
    if (d.life.pendingRequests.length)
      return {
        title: this.pendingRequestsTitle(d.life.pendingRequests.length),
        detail: texteDuSite('libelle.projets.liste.examinez-les-montants-avant-de-poursuivre'),
        tone: 'warning',
      };
    if (d.life.taskRequests.length)
      return {
        title: texteDuSite('libelle.projets.liste.nombre-accord-nombre-demande-demandes-de', { nombre: d.life.taskRequests.length }),
        detail: texteDuSite('libelle.projets.liste.la-gestion-de-projet-permet-daccorder'),
        tone: 'warning',
      };
    if (this.unfundedCount())
      return {
        title: this.unfundedTitle(this.unfundedCount()),
        detail: texteDuSite('libelle.projets.liste.attribuez-un-budget-avant-de-faire'),
        tone: 'warning',
      };
    if (!d.projects.length)
      return {
        title: texteDuSite('libelle.projets.liste.preparez-votre-premier-projet-de-la'),
        detail: 'Créez le projet, puis ses tâches ; le budget peut être attribué ensuite.',
        tone: 'info',
      };
    return {
      title: this.summaryTitle(this.visible().length, d.life.fundedCount),
      detail: texteDuSite('libelle.projets.liste.choisissez-une-priorite-de-suivi-pour'),
      tone: 'success',
    };
  });

  /** Le projet de vie porte l'accueil ; ce tableau rassemble ses projets de la vie. */
  private cards = computed<BpmProjectCard[]>(() => {
    const d = this.data();
    return d?.projects ?? [];
  });
  filterOptions = computed<FilterOption[]>(() => [
    { value: 'all', label: texteDuSite('libelle.projets.liste.tous-les-projets-de-la-vie') },
    ...this.cards().map((p) => ({ value: p.project.id, label: p.project.title })),
  ]);
  visible = computed(() => {
    const q = normalizeSearch(this.search().trim());
    const f = this.filter();
    return this.cards().filter(
      (p) =>
        (f === 'all' || p.project.id === f) &&
        this.matchesAttention(p) &&
        (!q ||
          normalizeSearch(`${p.project.title} ${p.project.description} ${p.project.id}`).includes(
            q,
          )),
    );
  });
  byColumn = computed(() => {
    const groups = Object.fromEntries(COLUMNS.map((c) => [c.id, [] as BpmProjectCard[]])) as Record<
      TaskStatus,
      BpmProjectCard[]
    >;
    for (const p of this.visible()) groups[p.view.column].push(p);
    return groups;
  });
  private readonly bpmRefresh = inject(BpmRefresh);
  private loadSequence = 0;

  constructor() {
    // Rechargement temps réel (SSE / BpmRefresh) sans double lecture au montage (REV-05).
    effect(() => {
      const v = this.bpmRefresh.version();
      if (v > 0) void this.load();
    });
  }

  init() {
    this.load();
  }

  async load() {
    const sequence = ++this.loadSequence;
    this.error.set(null);
    try {
      const next = await this.bpm.projectsOverview();
      if (sequence !== this.loadSequence) return;
      this.data.set(next);
    } catch (err) {
      if (sequence === this.loadSequence) this.error.set(toApiError(err).message);
    } finally {
      if (sequence === this.loadSequence) this.loading.set(false);
    }
  }

  setParams(patch: {
    project?: string | null;
    q?: string | null;
    attention?: string | null;
  }) {
    this.router.navigate([], {
      queryParams: patch,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private matchesAttention(p: BpmProjectCard): boolean {
    const mode = this.attention();
    if (mode === 'open') return p.role === 'standard' && !p.budget?.abandoned && p.view.column !== 'done';
    if (mode === 'unfunded') return p.role === 'standard' && !p.budget?.abandoned && !p.budget?.regime;
    if (mode === 'deficit') return !!p.budget?.deficit;
    if (mode === 'requests')
      return this.hasRequest(p.project.id);
    if (mode === 'late')
      return (
        p.role === 'standard' && !p.budget?.abandoned && p.view.column !== 'done' &&
        !!p.project.dueDate &&
        p.project.dueDate < (this.data()?.context.calculationDate ?? '')
      );
    return true;
  }

  progressLabel(p: BpmProjectCard): string {
    const open = p.view.time.taskCount - p.view.doneCount;
    return `${open} ${open === 1 ? 'tâche' : 'tâches'} à suivre`;
  }
  progressTitle(p: BpmProjectCard): string {
    return texteDuSite('libelle.projets.liste.nombre-nombre2-taches-terminees-pourcentage', { nombre: p.view.doneCount, nombreB: p.view.time.taskCount, pourcentage: percentText(p.view.completionPercent) });
  }

  private async run<T>(action: () => Promise<T>, success: string | ((result: T) => string)) {
    if (this.busy()) return;
    this.busy.set(true);
    this.notice.set(null);
    try {
      const result = await action();
      await this.load();
      this.notice.set({
        text: typeof success === 'function' ? success(result) : success,
        error: false,
      });
    } catch (err) {
      const e = toApiError(err);
      await this.load();
      this.notice.set({
        text: e.isConflict
          ? 'Conflit : la donnée a changé ailleurs. La page a été relue ; recommencez si besoin.'
          : e.message,
        error: true,
      });
    } finally {
      this.busy.set(false);
    }
  }

  decide(o: ProjectOverrun, decision: 'approve' | 'refuse') {
    return this.run(
      () => this.funding.decide(o, decision),
      (r) => `« ${o.budgetName} » · ${r.message}`,
    );
  }

  bill() {
    return this.run(
      () => this.bpm.billOverruns(),
      texteDuSite('libelle.projets.liste.moyens-supplementaires-integres-aux-enveloppes-sans'),
    );
  }

  adopt() {
    const id = this.candidate();
    if (!id || !this.data()?.candidates.some((c) => c.projectId === id)) return;
    const title = this.data()?.candidates.find((c) => c.projectId === id)?.title ?? '';
    return this.run(async () => {
      await this.bpm.adoptProject({ requestKey: newRequestKey(), coreProjectId: id });
      this.candidate.set('');
    }, texteDuSite('libelle.projets.liste.titre-est-maintenant-rattache-au-budget', { titre: title }));
  }
}
