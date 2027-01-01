import { accord } from '../../../core/rjsf-texte';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { injectPageWorkspace } from '../../../plan/page-workspace';
import { projectBudgetTiles } from './project-budget-tiles';
import { chargeState, defaultDate, timeTone } from './project-labels';
import { PageObjectLabels, PageTabsNote } from '../../../plan/plan-context';
import { projectLink } from '../mpv-ecrans';
import { TamponContextePage, TamponRafraichissement, MpvAcces, type BpmProjectDetail, type BpmTaskCard, type ProjectOverrun, type ReturnCadence } from '../tampon';
import type { BpmBudgetRef } from '../tampon';
import { ProjectTaskWindow } from './project-task-window';
import type { BpmPageFocus } from '../ui/page-focus';
import { computed, DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { BPM_CORE_LINKS, BPM_PAGE_PATH } from '../ui/bpm-page-path';
import { Api, toApiError } from '../../../core/api.service';
import { creerDerniereLecture } from '../../../platform/tampon';
import { COLUMNS, TASK_STATUS_LABEL, type TaskStatus } from '../../../core/models';
import { cents, percentText } from '../../../core/format';
import { FUNDING, FUNDING_ACTIONS, ProjectFunding } from '../ui/project-funding';
import type { MetricTile } from '../../../shared/metric-tiles.component';
import { displayDate, dueUrgency, dueTitle } from '../../../projects/workspace-parts';
import { ProjectWriteFlow } from './project-write-flow';
import { ProjectTaskFunding } from './project-task-funding';
import { type ProjectFocusInput, projectNextActionLabel, projectPageFocus } from './project-focus';
import { RETURN_CADENCES, projectTaskTimeWidth } from './project-view.helpers';
import { ProjectEnvelope } from './project-envelope';
import { ProjectReveal } from './project-reveal';
import { ProjectSelection } from './project-selection';
import { ProjectTaskCommands } from './project-task-commands';
import { ProjectWindows } from './project-windows';
import { localToday } from '../../../calendar/calendar-dates';

/**
 * Contrôleur headless de la fiche projet BPM (DEC-04) : partagé par l'interface standard (BPM-Astra)
 * et les interfaces spécifiques (Mon projet de vie), via `bpm/contrat-interface/`.
 */
@Injectable()
export class BpmProjectController {
  readonly modulePath = inject(BPM_PAGE_PATH);
  projectsBasePath(): string {
    return this.modulePath('/app/gestion-projet');
  }
  projectScopeText(title: string, visibleCount: number, totalCount: number): string {
    return texteDuSite('libelle.projets.fiche.projet-titre-selection-nombre-nombre2-accord', { titre: title, nombre: visibleCount, nombreB: totalCount });
  }
  readonly coreLinks = inject(BPM_CORE_LINKS);
  readonly workspace = injectPageWorkspace();
  readonly workspaceKey = computed(() => this.workspace()?.key);
  ctx = inject(TamponContextePage);
  private api = inject(Api);
  private bpm = inject(MpvAcces);
  /** Gestes de financement partagés avec la fiche d'échéance et la page projet de vie. */
  private funding = inject(ProjectFunding);
  readonly L = FUNDING;
  readonly act = FUNDING_ACTIONS;
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private reveal = new ProjectReveal();
  private objectLabels = inject(PageObjectLabels);
  private tabsNote = inject(PageTabsNote);
  private pendingSection: string | null = null;
  private readonly lire = creerDerniereLecture();
  columns = COLUMNS;
  cadences = RETURN_CADENCES;
  readonly today = localToday();
  data = signal<BpmProjectDetail | null>(null);
  error = signal<string | null>(null);
  readonly writes = new ProjectWriteFlow({ load: () => this.load(), reveal: (id) => this.reveal.control(id), funding: this.funding });
  readonly taskFunding = new ProjectTaskFunding({
    run: (action, success, label) => this.writes.run(action, success, label),
    notice: this.writes.notice,
    bpm: this.bpm,
    funding: this.funding,
    budgetRevision: () => this.data()?.budget?.revision,
    requestSent: () => this.taskWindow.fundingTask.set(null),
    returnSaved: () => this.taskWindow.returnEditor.set(null),
  });
  readonly busy = this.writes.busy;
  readonly notice = this.writes.notice;
  toolbarResult = computed(() => {
    const notice = this.notice();
    return notice ? { message: notice.text, tone: notice.error ? 'danger' as const : 'success' as const } : null;
  });
  toolbarScope = computed(() => {
    const d = this.data();
    return d?.role === 'standard'
      ? this.projectScopeText(d.project.project.title, this.selection.visible().length, d.tasks.length)
      : texteDuSite('libelle.projets.fiche.section-projet-de-vie-et-financement');
  });
  /** Recherche, tâches visibles et décisions attendues (project-selection.ts). */
  readonly selection = new ProjectSelection(this.data);
  /** Fenêtres ouvertes par l'adresse : saisies, éditeurs, décisions (project-windows.ts). */
  readonly windows = new ProjectWindows(this.data, () => this.projectId);
  /** Enveloppe du projet : saisie et enregistrement (project-envelope.ts). */
  readonly envelope = new ProjectEnvelope({
    data: this.data, load: () => this.load(), busy: this.busy, notice: this.notice, bpm: this.bpm,
    reveal: (id) => this.reveal.control(id), openElsewhere: () => this.openBudgetView(),
  });
  /** Fenêtre de la tâche ouverte : son état d'adresse et ses lectures (project-task-window.ts). */
  readonly taskWindow = new ProjectTaskWindow({ data: this.data, history: this.selection.requestHistory, handledRequestId: () => this.writes.flow()?.request?.id });
  /** Gestes sur les tâches et leurs dépenses (project-task-commands.ts). */
  readonly commands = new ProjectTaskCommands({
    data: this.data, projectId: () => this.projectId, load: () => this.load(), writes: this.writes, api: this.api, bpm: this.bpm,
    settled: () => this.taskWindow.settling.set(null),
  });
  private projectId = '';
  projectLead = computed(() => {
    const d = this.data();
    const description = d?.project.project.description?.trim();
    if (!description)
      return texteDuSite('libelle.projets.fiche.precisez-le-but-de-ce-projet');
    return description.length > 240 ? `${description.slice(0, 237).trimEnd()}…` : description;
  });
  private focusInput(): ProjectFocusInput {
    return {
      data: this.data(),
      error: this.error(),
      hasSelection: this.selection.active(),
      visibleCount: this.selection.visible().length,
      pendingCount: this.selection.pendingCount(),
      nextCharge: this.selection.nextCharge(),
      nextTask: this.selection.nextTask(),
      isLate: (t) => this.selection.isLate(t),
      doneCount: this.selection.doneCount(),
    };
  }
  nextActionLabel = computed(() => projectNextActionLabel(this.focusInput()));
  pageFocus = computed<BpmPageFocus>(() => projectPageFocus(this.focusInput()));
  /** Contexte de retour uniquement : la fiche du projet reste lue sur toute sa durée. */
  lifePeriod = signal<string | null>(null);
  /** Tâche ouverte dans sa fenêtre : la carte du tableau garde une taille fixe. */
  readonly openTask = this.taskWindow.task;
  readonly date = displayDate;
  readonly urgency = dueUrgency;
  readonly dueTitle = dueTitle;
  readonly timeTone = timeTone;
  readonly chargeState = chargeState;
  readonly defaultDate = defaultDate;
  budgetTiles = computed<MetricTile[]>(() => {
    const b = this.data()?.budget;
    return b ? projectBudgetTiles(b) : [];
  });

  runNextAction() {
    if (this.data()?.budget?.abandoned) {
      void this.resumeProject();
      return;
    }
    if (this.busy()) return;
    const d = this.data();
    if (!d) return;
    if (!d.budget?.regime) {
      this.envelope.edit();
      return;
    }
    if (this.selection.pendingCount()) {
      this.windows.decisions.set(true);
      return;
    }
    const charge = this.selection.nextCharge();
    if (charge) {
      const task = d.tasks.find((t) => t.task.id === charge.taskId);
      if (task) this.showTask(task, 'charges');
      else {
        this.taskWindow.close();
        // Les dépenses sans tâche se traitent sur « Budget du projet » (la fiche n'en montre plus la liste).
        if (this.workspaceKey() !== 'project-budget') {
          this.router.navigate([this.projectsBasePath(), this.projectId, 'budget'], { queryParamsHandling: 'preserve', fragment: 'charges-title' });
          return;
        }
        this.reveal.section('charges-title');
      }
      this.windows.openCharge(charge);
      this.reveal.control(`charge-${charge.id}`);
      return;
    }
    if (this.selection.active() && !this.selection.visible().length) {
      this.selection.reset();
      return;
    }
    const task = this.selection.nextTask();
    if (task) {
      this.showTask(task);
      return;
    }
    if (d.tasks.length && this.workspaceKey() !== 'project-budget')
      this.router.navigate([this.projectsBasePath(), this.projectId, 'budget'], { queryParamsHandling: 'preserve', fragment: 'cycle-title' });
    else if (d.tasks.length) this.reveal.section('cycle-title');
    else this.windows.createTask();
  }
  statusLabel(s: TaskStatus) {
    return TASK_STATUS_LABEL[s];
  }
  /** Ouvre la fenêtre de la tâche, au besoin sur sa part (demande) ou ses dépenses. */
  showTask(t: BpmTaskCard, section: 'funding' | 'charges' | null = null) {
    // La vue Budget ne monte pas la fenêtre de tâche : la tâche s'ouvre dans la sous-page Tâches (audit A05).
    if (this.workspaceKey() === 'project-budget') {
      void this.router.navigate([this.projectsBasePath(), this.projectId, 'taches'], { queryParams: { task: t.task.id }, queryParamsHandling: 'merge' });
      return;
    }
    this.taskWindow.open(t, section === 'funding');
    if (section) this.reveal.section(`task-panel-${section}`);
  }
  timeWidth(t: BpmTaskCard) {
    return projectTaskTimeWidth(t);
  }
  async shareSaved(message: string) {
    this.windows.share.set(null);
    await this.load();
    this.notice.set({ text: message, error: false });
  }
  addExpense(taskId: string | null) {
    if (!taskId) this.notice.set({ text: texteDuSite('libelle.projets.fiche.choisissez-une-tache-pour-saisir-sa'), error: true });
    else this.windows.openExpense(taskId, 'charge');
  }
  async closeCharge() {
    this.windows.lineId.set(null);
    await this.load();
  }
  /** La vue Tâches ne montre pas l'enveloppe : sa saisie s'ouvre sur « Budget du projet ». */
  private openBudgetView() {
    if (this.workspaceKey() !== 'project-tasks') return false;
    void this.router.navigate([this.projectsBasePath(), this.projectId, 'budget'], { queryParams: { task: null }, queryParamsHandling: 'merge', fragment: 'enveloppe' });
    return true;
  }
  attach(taskId: string) {
    return this.commands.attach(this.selection.available().find((x) => x.task.id === taskId));
  }

  budgetRef = computed<BpmBudgetRef | null>(() => {
    const b = this.data()?.budget;
    return b
      ? {
          id: b.budgetId,
          name: b.name,
          role: 'standard',
          fundingSource: b.fundingSource,
          coreProjectId: b.coreProjectId,
          capsCents: {},
          revision: b.revision,
        }
      : null;
  });
  private readonly bpmRefresh = inject(TamponRafraichissement);
  /** Version déjà couverte par la lecture d'ouverture. */
  private versionLue = this.bpmRefresh.version();

  constructor() {
    // Rechargement temps réel (SSE / TamponRafraichissement) : aligné avec les autres écrans BPM (REV-05).
    effect(() => {
      const v = this.bpmRefresh.version();
      if (v === this.versionLue) return;
      this.versionLue = v;
      if (this.projectId) void this.load();
    });
    // L'avancement des tâches, au bout droit de la barre d'onglets du cadre (fiche et tâches du projet).
    effect(() => {
      const d = this.data();
      this.tabsNote.note.set(d && this.workspaceKey() !== 'project-budget' ? `${this.selection.doneCount()} ${accord(this.selection.doneCount(), 'terminée', 'terminées')} · ${percentText(this.selection.progress())}` : null);
    });
    inject(DestroyRef).onDestroy(() => this.tabsNote.note.set(null));
    this.route.queryParamMap?.pipe(takeUntilDestroyed()).subscribe((p) => {
      const key = p.get('lifePeriod') ?? p.get('period');
      this.lifePeriod.set(key && /^\d{4}-\d{2}$/.test(key) ? key : null);
    });
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((p) => {
      this.projectId = p.get('id') ?? '';
      this.selection.sync();
      this.windows.sync();
      this.data.set(null);
      this.writes.flow.set(null);
      this.notice.set(null);
      this.envelope.reset();
      // Une confirmation d'abandon ou un partage ouverts ne passent pas au projet suivant.
      this.abandonOpen.set(false);
      this.abandonReason.set('');
      this.windows.share.set(null);
      this.taskWindow.sync();
      this.taskFunding.requestKeys.clear();
      this.load();
    });
    this.route.fragment.pipe(takeUntilDestroyed()).subscribe((fragment) => {
      this.pendingSection = fragment;
      if (this.data()) this.scrollToSection();
    });
  }

  load() {
    return this.lire(() => this.bpm.projectDetail(this.projectId), {
      recu: (d) => this.show(d),
      echec: (err) => this.error.set(toApiError(err).message),
    });
  }

  /** Affiche la fiche lue et remet à jour ce qui en dépend. */
  private show(d: BpmProjectDetail) {
    this.data.set(d);
    // Le cadre (fil d'Ariane, menu, parcours) nomme la fiche ouverte par son titre ; sans titre, il garde « Fiche du projet ».
    const title = d.project?.project?.title;
    if (title) this.objectLabels.set(projectLink(this.projectId), title);
    for (const request of d.requests ?? []) {
      if (request.status !== 'pending' && request.status !== 'awaiting-life') continue;
      for (const signature of this.taskFunding.requestKeys.keys()) {
        const [budgetId, taskId] = JSON.parse(signature);
        if (budgetId === request.budgetId && taskId === request.taskId)
          this.taskFunding.requestKeys.delete(signature);
      }
    }
    this.envelope.refresh(d);
    this.error.set(null);
    this.scrollToSection();
  }

  private scrollToSection() {
    const section = this.pendingSection;
    this.pendingSection = null;
    // Raccourci depuis le projet de vie : #enveloppe ouvre directement l'attribution du budget du projet.
    if (section === 'enveloppe') {
      this.taskWindow.close();
      if (this.data()?.role === 'standard' && !this.envelope.editing()) this.envelope.edit();
      return;
    }
    if (section && ['requests-title', 'budget-title', 'shares-title', 'charges-title', 'cycle-title'].includes(section))
      this.reveal.section(section === 'requests-title' ? 'shares-title' : section);
  }

  cadenceLabel(c: ReturnCadence) {
    return RETURN_CADENCES.find((x) => x.id === c)?.label.toLowerCase() ?? c;
  }

  /** Calcul du budget restant des tâches (réglage du projet). */
  readonly taskCostMode = computed(() => this.data()?.budget?.taskCost?.mode ?? 'time-left');
  decide(o: ProjectOverrun, decision: 'approve' | 'refuse') {
    return this.writes.run(
      () => this.funding.decide(o, decision),
      (r) => r.message,
    );
  }

  /** Abandon en deux temps : l'aperçu dit ce qui revient au budget de vie et ce qui s'arrête, puis confirmation. */
  abandonOpen = signal(false);
  abandonReason = signal('');
  abandonProject() {
    const d = this.data();
    if (!d?.budget) return;
    const { budgetId, revision } = d.budget;
    return this.writes.run(
      () => this.bpm.abandonProject(budgetId, { expectedRevision: revision, reason: this.abandonReason().trim() || undefined }),
      (r) => {
        this.abandonOpen.set(false);
        this.abandonReason.set('');
        return r.abandonment.releasedCents
          ? texteDuSite('libelle.projets.fiche.projet-abandonne-montant-reviennent-au-budget', { montant: cents(r.abandonment.releasedCents) })
          : texteDuSite('libelle.projets.fiche.projet-abandonne-ses-depenses-reglees-restent');
      },
    );
  }
  resumeProject() {
    const d = this.data();
    if (!d?.budget) return;
    return this.writes.run(() => this.bpm.resumeProject(d.budget!.budgetId, d.budget!.revision), 'Projet repris : il reçoit de nouveau des dépenses ; réattribuez son enveloppe au besoin.');
  }

  async taskSaved(text: string) {
    this.windows.taskId.set('');
    await this.load();
    this.notice.set({ text, error: false });
  }
  async projectSaved() {
    this.windows.project.set(false);
    await this.load();
    this.notice.set({ text: texteDuSite('libelle.projets.fiche.projet-enregistre'), error: false });
  }

  bill(budgetId?: string) {
    return this.writes.run(
      () => this.bpm.billOverruns(budgetId),
      texteDuSite('libelle.projets.fiche.moyens-supplementaires-integres-a-lenveloppe-sans'),
    );
  }

  async onSaved(message: string) {
    this.windows.closeExpense();
    await this.load();
    this.notice.set({ text: message, error: false });
  }
}
