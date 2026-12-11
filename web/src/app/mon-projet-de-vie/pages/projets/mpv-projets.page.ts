import { BpmEnvelopeDialog } from '../../../bpm/contrat-interface/ecrans';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { BpmAmount } from '../../../bpm/contrat-interface/ecrans';
import { BPM_CORE_LINKS } from '../../../bpm/contrat-interface/ecrans';
import { BpmCompass } from '../../../bpm/contrat-interface/ecrans';
import { injectPageWorkspace } from '../../../plan/page-workspace';
import { BpmPageBanner, BpmPageContext, BpmPageFocus, bpmQueryState } from '../../../bpm/contrat-interface/ecrans';
import { BpmProjectEditor, BpmTaskEditor } from '../../../bpm/contrat-interface/ecrans';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { BpmRouterLink } from '../../../bpm/contrat-interface/ecrans';
import { newRequestKey, toApiError } from '../../../core/api.service';
import { BpmApi } from '../../../bpm/contrat-interface/ecrans';
import { ProjectFunding } from '../../../bpm/contrat-interface/ecrans';
import {
  BpmProjectCard,
  BpmProjectsOverview,
  ProjectBudget,
  ProjectOverrun,
} from '../../../bpm/contrat-interface/ecrans';
import { COLUMNS, PRIORITY_LABEL, TaskStatus } from '../../../core/models';
import { CentsPipe, percentText } from '../../../core/format';
import {
  displayDate,
  dueTitle,
  dueUrgency,
  FilterOption,
  normalizeSearch,
} from '../../../projects/workspace-parts';
import { BpmProjectOverviewSummaryComponent } from '../../../bpm/contrat-interface/ecrans';
import { BpmModal } from '../../../bpm/contrat-interface/ecrans';
import { BpmBudgetMeterComponent, BpmOverrunRequestComponent } from '../../../bpm/contrat-interface/ecrans';
import { TextePipe } from '../../../core/textes';

/**
 * Projets de la vie : réimplémentation, dans Budget/Patrimoine, du tableau des projets du noyau (mêmes colonnes,
 * mêmes cartes, état calculé depuis les tâches), limitée au projet de vie et aux projets de la vie du user, et
 * enrichie du budget que le budget de vie attribue à chacun. Les projets viennent du noyau : la création y reste.
 */
@Component({
  selector: 'mpv-projets',
  providers: [BpmPageContext],
  imports: [TextePipe, BpmAmount, BpmCompass,
    BpmProjectEditor, BpmTaskEditor,
    BpmPageBanner,
    BpmProjectOverviewSummaryComponent,
    BpmRouterLink,
    CentsPipe,
    BpmModal,
    BpmBudgetMeterComponent,
    BpmEnvelopeDialog,
    BpmOverrunRequestComponent,
  ],
  styleUrls: ['./mpv-projets.page.scss', './mpv-projets-cockpit.scss'],
  templateUrl: './mpv-projets.page.html',
})
export class MpvProjetsPage implements OnInit {
  /** Enveloppe ouverte en fenêtre depuis la carte d'un projet (montant ou « À attribuer »). */
  protected readonly envelopeFor = signal<ProjectBudget | null>(null);
  protected async envelopeSaved(message: string) {
    this.envelopeFor.set(null);
    await this.load();
    this.notice.set({ text: message, error: false });
  }
  protected readonly workspace = injectPageWorkspace();
  protected readonly steeringProject = signal('');
  protected readonly steeredProject = computed(() => this.data()?.projects.find(p => p.project.id === this.steeringProject()) ?? this.data()?.projects[0] ?? null);
  protected readonly envelopeScale = signal(0);
  protected readonly envelopeDraft = signal<{ projectId: string; budgetId: string; revision: number; amount: number } | null>(null);
  protected readonly envelopeValue = computed(() => this.envelopeDraft()?.projectId === this.steeredProject()?.project.id ? this.envelopeDraft()!.amount : (this.steeredProject()?.budget?.allocationCents ?? 0) / 100);
  protected readonly envelopeMaximum = computed(() => Math.max(1000, this.envelopeScale(), (this.steeredProject()?.budget?.allocationCents ?? 0) / 50, this.envelopeValue()));
  protected selectSteeringProject(id: string) { this.steeringProject.set(id); this.envelopeDraft.set(null); this.envelopeScale.set(0); }
  protected prepareEnvelope(amount: number) {
    const project = this.steeredProject();
    if (!project?.budget || project.budget.abandoned || this.busy() || this.loading() || this.error()) return;
    const draft = this.envelopeDraft();
    this.envelopeDraft.set(draft?.projectId === project.project.id ? { ...draft, amount } : { projectId: project.project.id, budgetId: project.budget.budgetId, revision: project.budget.revision, amount });
  }
  protected async applyEnvelope() {
    const draft = this.envelopeDraft();
    if (!draft || draft.projectId !== this.steeredProject()?.project.id || this.steeredProject()?.budget?.abandoned || this.busy() || this.loading() || this.error() || !Number.isFinite(draft.amount) || draft.amount <= 0) return;
    await this.run(async () => {
      await this.bpm.allocate(draft.budgetId, draft.amount, draft.revision);
      this.envelopeDraft.set(null);
    }, texteDuSite('libelle.mpv.projets.projets.enveloppe-enregistree-aucun-debit-du-cycle'));
  }
  protected readonly reviewProjects = computed(() => this.visible().filter((p) => p.role === 'standard').sort((a, b) => this.reviewPriority(b) - this.reviewPriority(a)));
  private reviewPriority(p: BpmProjectCard) {
    return (p.budget?.pendingOverrun ? 100 : 0) + (!p.budget?.regime ? 80 : 0) +
      (p.budget?.deficit ? 60 : 0) + (p.project.dueDate && p.project.dueDate < (this.data()?.context.calculationDate ?? '') && p.view.column !== 'done' ? 40 : 0) +
      (p.view.time.taskCount === 0 ? 20 : 0);
  }
  protected reviewStep(p: BpmProjectCard): { page: string; label: string } {
    if (p.budget?.abandoned) return { page: 'budget', label: texteDuSite('libelle.mpv.projets.projets.ouvrir-le-bilan-du-projet') };
    if (!p.budget?.regime) return { page: 'budget', label: 'Attribuer l’enveloppe' };
    if (p.budget.pendingOverrun || (this.data()?.life.taskRequests.some((r) => r.coreProjectId === p.project.id))) return { page: 'budget', label: texteDuSite('libelle.mpv.projets.projets.accorder-ou-refuser-le-financement') };
    if (p.budget.deficit) return { page: 'budget', label: texteDuSite('libelle.mpv.projets.projets.revoir-le-budget') };
    if (p.view.column === 'done') return { page: 'budget', label: texteDuSite('libelle.mpv.projets.projets.controler-la-fin-du-projet') };
    return { page: 'taches', label: p.view.time.taskCount ? texteDuSite('libelle.mpv.projets.projets.poursuivre-les-taches') : texteDuSite('libelle.mpv.projets.projets.preparer-la-premiere-tache') };
  }
  protected readonly coreLinks = inject(BPM_CORE_LINKS);
  private bpm = inject(BpmApi);
  /** Décisions de financement communes à toutes les pages (mêmes gestes, mêmes messages). */
  private funding = inject(ProjectFunding);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  protected columns = COLUMNS;
  protected priority = PRIORITY_LABEL;
  protected readonly date = displayDate;
  protected readonly urgency = dueUrgency;
  protected readonly dueTitle = dueTitle;
  protected data = signal<BpmProjectsOverview | null>(null);
  protected loading = signal(true);
  protected error = signal<string | null>(null);
  protected busy = signal(false);
  protected notice = signal<{ text: string; error: boolean } | null>(null);
  protected toolbarResult = computed(() => {
    const notice = this.notice();
    return notice ? { message: notice.text, tone: notice.error ? 'danger' as const : 'success' as const } : null;
  });
  protected candidate = signal('');
  /** « Autorisations et fin de cycle » : s'ouvre aussi depuis un lien (`?cycle=open`). */
  protected cycleOpen = signal(this.route.snapshot.queryParamMap.get('cycle') === 'open');
  /** Éditeur de projet par-dessus le tableau : `editProject=new` ou l'identifiant du projet. */
  protected projectEditor = bpmQueryState('editProject', '', { overlay: true });
  protected readonly taskEditor = bpmQueryState('editTask', '', { overlay: true });
  private readonly taskProject = bpmQueryState('taskProject', '');
  protected readonly taskProjectOptions = computed(() => (this.data()?.projects ?? []).filter(p => !p.budget?.abandoned).map(p => ({ projectId: p.project.id, title: p.project.title })));
  protected readonly taskProjectId = computed(() => this.taskProjectOptions().some(p => p.projectId === this.taskProject()) ? this.taskProject() : '');
  protected openTask(projectId = '') {
    this.taskProject.set(projectId);
    this.taskEditor.set('new');
  }
  protected async taskSaved(message: string) {
    this.taskEditor.set('');
    await this.load();
    this.notice.set({ text: message, error: false });
  }
  protected readonly cockpitPriorities = computed(() => {
    const projects = this.data()?.projects ?? [];
    const today = this.data()?.context.calculationDate ?? '';
    return [
      { key: 'open', label: 'Projets à poursuivre', count: projects.filter(p => !p.budget?.abandoned && p.view.column !== 'done').length, hint: texteDuSite('libelle.mpv.projets.projets.organiser-les-prochaines-taches') },
      { key: 'unfunded', label: texteDuSite('libelle.mpv.projets.projets.sans-enveloppe'), count: this.unfundedCount(), hint: texteDuSite('libelle.mpv.projets.projets.preparer-leurs-moyens') },
      { key: 'requests', label: texteDuSite('libelle.mpv.projets.projets.projets-avec-demandes'), count: projects.filter(p => this.hasRequest(p.project.id)).length, hint: texteDuSite('libelle.bpm.projects.accorder-ou-refuser') },
      { key: 'late', label: texteDuSite('libelle.mpv.projets.projets.echeances-depassees'), count: projects.filter(p => !p.budget?.abandoned && p.view.column !== 'done' && p.project.dueDate && p.project.dueDate < today).length, hint: texteDuSite('libelle.mpv.projets.projets.revoir-les-dates-et-les-taches') },
    ];
  });
  private hasRequest(projectId: string) { return !!this.data()?.life.taskRequests.some(r => r.coreProjectId === projectId) || !!this.data()?.life.pendingRequests.some(r => r.coreProjectId === projectId); }
  protected focusProjects(attention: string) { this.setParams({ attention, project: null, q: null }); }
  protected editingProject = computed(() => this.data()?.projects.find((p) => p.project.id === this.projectEditor())?.project ?? null);
  /** Budget du projet modifié (projet de la vie financé) : son taux horaire se règle dans la même fenêtre. */
  protected editingBudget = computed(() => {
    const b = this.data()?.projects.find((p) => p.project.id === this.projectEditor())?.budget;
    return b && b.kind === 'standard' ? { budgetId: b.budgetId, revision: b.revision, hourlyRateCents: b.taskCost?.hourlyRateCents ?? null, mode: b.taskCost?.mode ?? 'time-left', essential: b.essential === true } : null;
  });
  protected projectSaved(project: { projectId: string; title: string }) {
    const created = !this.editingProject();
    this.projectEditor.set('');
    void this.load();
    this.notice.set({ text: created ? texteDuSite('libelle.mpv.projets.projets.projet-titre-cree-attribuez-lui-une', { titre: project.title }) : texteDuSite('libelle.mpv.projets.projet.projet-enregistre'), error: false });
  }
  private params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  protected search = computed(() => this.params().get('q') ?? '');
  protected filter = computed(() => this.params().get('project') || 'all');
  protected attention = computed(() => this.params().get('attention') || 'all');
  protected unfundedCount = computed(
    () => (this.data()?.projects ?? []).filter((p) => !p.budget?.abandoned && !p.budget?.regime).length,
  );
  protected hasPriorityAction = computed(() => {
    const data = this.data();
    return !!data && !!(data.life.pendingRequests.length || data.life.billable.length || data.life.taskRequests.length || this.unfundedCount());
  });
  protected toolbarScope = computed(() => texteDuSite('libelle.mpv.projets.projets.section-tous-les-projets-de-la', { nombre: this.visible().length, nombre2: this.cards().length }));
  protected pageFocus = computed<BpmPageFocus>(() => {
    const d = this.data();
    if (this.error())
      return {
        title: texteDuSite('libelle.mpv.projets.projets.les-projets-nont-pas-pu-etre'),
        detail: this.error()!,
        tone: 'danger',
      };
    if (!d) return { title: texteDuSite('libelle.mpv.projets.projets.lecture-des-projets-et-de-leur'), tone: 'info' };
    if (d.life.pendingRequests.length)
      return {
        title: texteDuSite('libelle.mpv.projets.projets.nombre-autorisation-autorisations-de', { nombre: d.life.pendingRequests.length }),
        detail: texteDuSite('libelle.mpv.projets.projets.examinez-les-montants-avant-de-poursuivre'),
        tone: 'warning',
      };
    if (d.life.taskRequests.length)
      return {
        title: texteDuSite('libelle.mpv.projets.projets.nombre-demande-demandes-de', { nombre: d.life.taskRequests.length }),
        detail:
          texteDuSite('libelle.mpv.projets.projets.la-gestion-de-projet-permet-daccorder'),
        tone: 'warning',
      };
    if (this.unfundedCount())
      return {
        title: texteDuSite('libelle.mpv.projets.projets.nombre-projet-projets-attendent', { nombre: this.unfundedCount() }),
        detail: texteDuSite('libelle.mpv.projets.projets.attribuez-un-budget-avant-de-faire'),
        tone: 'warning',
      };
    if (!d.projects.length)
      return {
        title: texteDuSite('libelle.mpv.projets.projets.preparez-votre-premier-projet-de-la'),
        detail: 'Créez le projet, puis ses tâches ; le budget peut être attribué ensuite.',
        tone: 'info',
      };
    return {
      title: texteDuSite('libelle.mpv.projets.projets.nombre-projet-projets-dans', { nombre: this.visible().length, nombre2: d.life.fundedCount }),
      detail:
        texteDuSite('libelle.mpv.projets.projets.choisissez-une-priorite-de-suivi-pour'),
      tone: 'success',
    };
  });

  /** Le projet de vie porte l'accueil ; ce tableau rassemble ses projets de la vie. */
  private cards = computed<BpmProjectCard[]>(() => {
    const d = this.data();
    return d?.projects ?? [];
  });
  protected filterOptions = computed<FilterOption[]>(() => [
    { value: 'all', label: texteDuSite('libelle.mpv.projets.projets.tous-les-projets-de-la-vie') },
    ...this.cards().map((p) => ({ value: p.project.id, label: p.project.title })),
  ]);
  protected visible = computed(() => {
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
  protected byColumn = computed(() => {
    const groups = Object.fromEntries(COLUMNS.map((c) => [c.id, [] as BpmProjectCard[]])) as Record<
      TaskStatus,
      BpmProjectCard[]
    >;
    for (const p of this.visible()) groups[p.view.column].push(p);
    return groups;
  });
  ngOnInit() {
    this.load();
  }

  async load() {
    this.error.set(null);
    try {
      this.data.set(await this.bpm.projectsOverview());
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.loading.set(false);
    }
  }

  protected setParams(patch: {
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

  protected progressLabel(p: BpmProjectCard): string {
    const open = p.view.time.taskCount - p.view.doneCount;
    return `${open} ${open === 1 ? 'tâche' : 'tâches'} à suivre`;
  }
  protected progressTitle(p: BpmProjectCard): string {
    return texteDuSite('libelle.mpv.projets.projets.nombre-nombre2-taches-terminees-pourcentage', { nombre: p.view.doneCount, nombre2: p.view.time.taskCount, pourcentage: percentText(p.view.completionPercent) });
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

  protected decide(o: ProjectOverrun, decision: 'approve' | 'refuse') {
    return this.run(
      () => this.funding.decide(o, decision),
      (r) => `« ${o.budgetName} » · ${r.message}`,
    );
  }

  protected bill() {
    return this.run(
      () => this.bpm.billOverruns(),
      texteDuSite('libelle.mpv.projets.projets.moyens-supplementaires-integres-aux-enveloppes-sans'),
    );
  }

  protected adopt() {
    const id = this.candidate();
    if (!id || !this.data()?.candidates.some((c) => c.projectId === id)) return;
    const title = this.data()?.candidates.find((c) => c.projectId === id)?.title ?? '';
    return this.run(async () => {
      await this.bpm.adoptProject({ requestKey: newRequestKey(), coreProjectId: id });
      this.candidate.set('');
    }, texteDuSite('libelle.mpv.projets.projets.titre-est-maintenant-rattache-au-budget', { titre: title }));
  }
}
