import { DestroyRef, Injectable, Injector, computed, effect, inject, runInInjectionContext, signal } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { MpvAcces, TamponBrouillons, TamponRafraichissement, newRequestKey } from '../tampon';
import type { BpmBudgetRef, Cadence, CapPreview, Direction, DraftHandle, EntryInput, EntryPreview, RegisterLine } from '../tampon';
import { Api, ApiError } from '../../../core/api.service';
import { localToday } from '../../../calendar/calendar-dates';
import { creerEcriture, traduireErreurTampon, type ErreurTraduite } from '../../../platform/tampon';
import { parseAmount } from '../../../core/format';
import { withCapAlerts } from './caps';

export type CenterOption = { ref: string; label: string; direction: Direction; standard: boolean };

export interface OperationEditorError {
  readonly message: string;
  readonly isConflict: boolean;
  readonly field: string | null;
  readonly code?: string;
  readonly details?: Readonly<Record<string, unknown>> | null;
}

/** Le refus tel que l'éditeur l'affiche : son message, le champ en cause et de quoi proposer une autorisation. */
const enErreurDEditeur = (e: ErreurTraduite): OperationEditorError =>
  ({ message: e.messageUtilisateur, isConflict: e.diagnostic.code === 'STALE_VERSION', field: e.diagnostic.champ ?? null, code: e.diagnostic.code, details: e.diagnostic.details });

/** Relais Zone Tampon de l'éditeur d'opération (`bpm-operation-editor`). */
@Injectable()
export class BpmOperationEditorRelais {
  private readonly drafts = inject(TamponBrouillons);
  private readonly destroy = inject(DestroyRef);
  private readonly bpm = inject(MpvAcces);
  private readonly api = inject(Api);
  private readonly refresh = inject(TamponRafraichissement);
  private readonly injector = inject(Injector);

  draft?: DraftHandle;

  readonly budgetId = signal('');
  readonly direction = signal<Direction>('charge');
  readonly label = signal('');
  readonly amount = signal('');
  readonly center = signal('');
  readonly newCenter = signal('');
  readonly cadence = signal<Cadence>('once');
  readonly date = signal('');
  readonly endDate = signal('');
  readonly note = signal('');
  readonly taskId = signal('');
  readonly realized = signal(false);
  readonly realizedDate = signal('');
  readonly realizedAmount = signal('');
  readonly accountingDate = signal('');
  readonly fundingSource = signal<'cycle' | 'patrimoine'>('cycle');

  readonly centers = signal<CenterOption[]>([]);
  readonly tasks = signal<{ id: string; title: string; projectId: string | null }[]>([]);
  private readonly ecriture = creerEcriture<OperationEditorError | null>(null, enErreurDEditeur);
  readonly busy = this.ecriture.enCours;
  readonly error = this.ecriture.erreur;
  private readonly fundingRefusalSignature = signal<string | null>(null);
  readonly scopeNote = signal<string | null>(null);
  readonly capPreview = signal<CapPreview | null>(null);
  readonly capPreviewError = signal<string | null>(null);
  readonly capConfirmation = signal<string | null>(null);
  readonly previewLoading = signal(false);
  readonly preview = signal<EntryPreview | null>(null);
  readonly previewError = signal<string | null>(null);

  private requestKey = newRequestKey('entry');
  private centerKey = newRequestKey('center');
  private revision: number | null = null;
  private recurrenceRevision: number | null = null;
  /** Refus de la lecture d'ouverture : sans la version de la récurrence, rien ne peut être enregistré. */
  private lectureRefusee: OperationEditorError | null = null;
  private original: { cadence: Cadence; firstDate: string } | null = null;

  private getBudgets!: () => BpmBudgetRef[];
  private getLine!: () => RegisterLine | null;
  private getDefaults!: () => Partial<EntryInput>;
  private getTaskFundingRequired!: () => boolean;

  readonly editing = computed(() => !!this.getLine());
  readonly isRecurrence = computed(() => !!this.getLine()?.recurrenceId);
  readonly projectBudget = computed(() => this.getBudgets().find(b => b.id === this.budgetId())?.role === 'standard');
  readonly centerOptions = computed(() => this.centers().filter((c) => c.direction === this.direction()));
  readonly branchTasks = computed(() => {
    const b = this.getBudgets().find((x) => x.id === this.budgetId());
    return b && b.role === 'standard' ? this.tasks().filter((t) => t.projectId === b.coreProjectId) : [];
  });
  readonly selectedBudget = computed(() => this.getBudgets().find(b => b.id === this.budgetId()));
  readonly selectedTask = computed(() => this.branchTasks().find(t => t.id === this.taskId()));
  readonly impactAmount = computed(() => {
    const amount = parseAmount(this.realized() && this.realizedAmount() ? this.realizedAmount() : this.amount());
    return typeof amount === 'number' && Number.isFinite(amount) ? Math.round(amount * 100) : null;
  });

  readonly inputData = computed<EntryInput>(() => {
    const amount = parseAmount(this.amount());
    const once = this.cadence() === 'once';
    const realizedAmount = parseAmount(this.realizedAmount());
    return {
      budgetId: this.budgetId() || undefined,
      direction: this.direction(),
      label: this.label().trim(),
      amount: typeof amount === 'number' ? amount : (NaN as number),
      costCenterRef: this.center(),
      cadence: this.cadence(),
      ...(once ? { date: this.date() } : { firstDate: this.date(), endDate: this.endDate() || null }),
      ...(this.projectBudget() ? { fundingSource: this.fundingSource() } : {}),
      ...(once && this.realized() ? {
        status: 'realized' as const,
        realizedDate: this.realizedDate() || this.date(),
        ...(this.projectBudget() ? { accountingDate: this.accountingDate() || this.realizedDate() || this.date() } : {}),
        ...(typeof realizedAmount === 'number' ? { realizedAmount } : {}),
      } : { status: 'planned' as const }),
      note: this.note().trim() || null,
      taskId: this.branchTasks().length ? this.taskId() || null : undefined,
    };
  });

  readonly fundingIssue = computed(() => {
    const e = this.error();
    if (this.editing() || !this.realized() || this.cadence() !== 'once' || this.fundingRefusalSignature() !== this.draftSignature()) return null;
    const details = e?.details as { reason?: string; grantOverrunCents?: number; overrunCents?: number } | undefined;
    return details?.reason === 'task-share' || e?.code === 'OVERRUN_AUTHORIZATION_REQUIRED'
      ? { overrunCents: details?.grantOverrunCents ?? details?.overrunCents ?? 0 }
      : null;
  });

  attacher(sources: {
    budgets: () => BpmBudgetRef[];
    line: () => RegisterLine | null;
    defaults: () => Partial<EntryInput>;
    taskFundingRequired: () => boolean;
  }): void {
    this.getBudgets = sources.budgets;
    this.getLine = sources.line;
    this.getDefaults = sources.defaults;
    this.getTaskFundingRequired = sources.taskFundingRequired;

    runInInjectionContext(this.injector, () => {
      effect((onCleanup) => {
        const input = this.capInput();
        this.capConfirmation.set(null);
        this.capPreview.set(null);
        this.capPreviewError.set(null);
        if (input.direction !== 'charge' || !input.amount || !(input.date || input.firstDate) || input.costCenterRef === '__new__') return;
        let active = true;
        const timer = setTimeout(() => {
          this.bpm.previewCaps(input).then(
            p => { if (active) this.capPreview.set(p); },
            () => { if (active) this.capPreviewError.set(texteDuSite('libelle.bpm.operation-editor.verification-des-plafonds-indisponible')); },
          );
        }, 350);
        onCleanup(() => { active = false; clearTimeout(timer); });
      });

      effect((onCleanup) => {
        if (this.editing()) return;
        const input = this.inputData();
        this.preview.set(null);
        this.previewError.set(null);
        this.previewLoading.set(false);
        if (!input.label || !input.amount || !(input.date || input.firstDate) || input.costCenterRef === '__new__') return;
        this.previewLoading.set(true);
        let active = true;
        const timer = setTimeout(() => {
          this.bpm.previewEntry(input).then(
            p => { if (active) this.preview.set(p); },
            e => { if (active) this.previewError.set(traduireErreurTampon(e).messageUtilisateur); },
          ).finally(() => { if (active) this.previewLoading.set(false); });
        }, 350);
        onCleanup(() => { active = false; clearTimeout(timer); });
      });
    });
  }

  private capInput() {
    const l = this.getLine();
    return { ...this.inputData(), ...(l ? { replaceId: l.recurrenceId ?? l.operationId ?? l.id } : {}) };
  }

  private draftSignature() {
    return JSON.stringify({
      input: this.inputData(),
      amount: this.amount(),
      realizedAmount: this.realizedAmount(),
      ...(this.center() === '__new__' ? { newCenter: this.newCenter() } : {}),
    });
  }

  setRealized(value: boolean) {
    this.realized.set(value);
    if (value && !this.realizedDate()) this.realizedDate.set(this.date());
  }

  /** Refus d'autorisation écarté : la dépense reste prévue. */
  keepPlanned() {
    this.realized.set(false);
    this.ecriture.signaler(null);
  }

  toggleCadence() {
    if (this.editing()) return;
    this.cadence.set(this.cadence() === 'once' ? 'monthly' : 'once');
  }

  setDirection(d: Direction) {
    this.direction.set(d);
    if (!this.centerOptions().some((c) => c.ref === this.center())) this.center.set(this.centerOptions()[0]?.ref ?? '__new__');
  }

  selectBudget(id: string) {
    this.budgetId.set(id);
    this.taskId.set('');
    this.fundingSource.set(this.getBudgets().find(b => b.id === id)?.fundingSource ?? 'cycle');
    this.accountingDate.set('');
  }

  fieldErr(name: string) {
    const e = this.error();
    return e && e.field === name ? e.message : null;
  }

  clearDraft(): void {
    this.draft?.clear();
  }

  async init(): Promise<void> {
    const d = this.getDefaults();
    const l = this.getLine();
    const budgets = this.getBudgets();
    const life = budgets.find((b) => b.role === 'life');
    this.budgetId.set(l?.budgetId ?? d.budgetId ?? life?.id ?? budgets[0]?.id ?? '');
    this.fundingSource.set(l?.fundingSource ?? d.fundingSource ?? budgets.find(b => b.id === this.budgetId())?.fundingSource ?? 'cycle');
    this.direction.set(l?.direction ?? d.direction ?? 'charge');
    this.label.set(l?.label ?? d.label ?? '');
    this.amount.set(l ? String(l.plannedCents / 100).replace('.', ',') : d.amount ? String(d.amount) : '');
    this.cadence.set(l?.cadence ?? d.cadence ?? 'once');
    this.date.set(l ? (l.recurrenceId ? (l.firstDate ?? l.plannedDate) : l.plannedDate) : (d.date ?? localToday()));
    this.endDate.set(l?.endDate ?? '');
    this.note.set(l?.note ?? d.note ?? '');
    this.taskId.set(l?.taskId ?? d.taskId ?? '');
    if (!l && d.status === 'realized') this.setRealized(true);
    this.revision = l?.revision ?? null;
    try {
      const [centers, tasks] = await Promise.all([this.bpm.costCenters(), this.api.tasks().catch(() => [])]);
      this.centers.set(centers);
      this.tasks.set(tasks.map((t) => ({ id: t.task.id, title: t.task.title, projectId: t.task.projectId })));
      const wanted = l?.costCenterRef ?? d.costCenterRef;
      this.center.set(wanted && centers.some((c) => c.ref === wanted) ? wanted : (this.centerOptions()[0]?.ref ?? '__new__'));
      if (l?.recurrenceId) {
        const detail = await this.bpm.line(l.id);
        this.recurrenceRevision = detail.definition?.revision ?? null;
        if (detail.definition) {
          this.fundingSource.set(detail.definition.plannedFundingSource ?? this.selectedBudget()?.fundingSource ?? 'cycle');
          this.amount.set(String(detail.definition.amountCents / 100).replace('.', ','));
          this.date.set(detail.definition.firstDate);
          this.endDate.set(detail.definition.endDate ?? '');
          this.label.set(detail.definition.label);
          this.note.set(detail.definition.note ?? '');
          this.cadence.set(detail.definition.cadence);
          this.original = { cadence: detail.definition.cadence, firstDate: detail.definition.firstDate };
        }
      }
    } catch (e) {
      this.lectureRefusee = enErreurDEditeur(traduireErreurTampon(e));
      this.ecriture.signaler(this.lectureRefusee);
    }
    this.draft = this.drafts.fields(
      `entry:${l?.id ?? 'new'}:${l?.revision ?? 0}:${d.budgetId ?? life?.id ?? ''}:${d.taskId ?? ''}:${d.direction ?? 'charge'}:${d.costCenterRef ?? ''}`,
      this,
      ['budgetId', 'direction', 'label', 'amount', 'center', 'newCenter', 'cadence', 'date', 'endDate', 'note', 'taskId', 'realized', 'realizedDate', 'realizedAmount', 'accountingDate', 'fundingSource', 'requestKey', 'centerKey'],
      this.destroy,
    );
  }

  async save(fund = false): Promise<string | null> {
    if (this.busy()) return null;
    if (this.getLine()?.recurrenceId && this.recurrenceRevision === null && this.lectureRefusee) {
      this.ecriture.signaler(this.lectureRefusee);
      return null;
    }
    const authorizedSignature = fund ? this.fundingRefusalSignature() : null;
    if (fund && !this.fundingIssue()) {
      this.fundingRefusalSignature.set(null);
      this.ecriture.signaler({ message: texteDuSite('libelle.bpm.operation-editor.la-saisie-a-change-enregistrez-a'), isConflict: false, field: null, code: 'VALIDATION' });
      return null;
    }
    if ((this.projectBudget() || this.getTaskFundingRequired()) && !this.branchTasks().some(t => t.id === this.taskId())) {
      const movement = this.direction() === 'income' ? texteDuSite('libelle.bpm.operation-editor.cette-entree') : texteDuSite('libelle.bpm.operation-editor.cette-depense');
      this.ecriture.signaler({ message: texteDuSite('libelle.bpm.operation-editor.choisissez-la-tache-qui-porte-nombre', { nombre: movement }), isConflict: false, field: 'taskId', code: 'VALIDATION' });
      return null;
    }
    const amount = parseAmount(this.amount());
    if (typeof amount !== 'number' || amount <= 0) {
      this.ecriture.signaler({ message: texteDuSite('libelle.bpm.operation-editor.montant-positif-attendu-ex-120-50'), isConflict: false, field: 'amount', code: 'VALIDATION' });
      return null;
    }
    this.fundingRefusalSignature.set(null);
    let sentSignature: string | null = null;
    const message = await this.ecriture.lancer(async () => {
      let centerRef = this.center();
      if (centerRef === '__new__') {
        if (!this.newCenter().trim()) {
          throw new ApiError(400, { code: 'VALIDATION', action: null, message: texteDuSite('libelle.bpm.operation-editor.nom-du-nouveau-centre-requis'), details: { field: 'costCenterRef' } });
        }
        const r = await this.bpm.addCostCenter({ requestKey: this.centerKey, label: this.newCenter().trim(), direction: this.direction() });
        centerRef = r.costCenterId;
        this.centers.set(await this.bpm.costCenters());
        this.center.set(centerRef);
      }
      const submittedInput = { ...this.inputData(), costCenterRef: centerRef };
      const submittedSignature = this.draftSignature();
      const l = this.getLine();
      if (fund && authorizedSignature !== submittedSignature) {
        throw new ApiError(400, { code: 'VALIDATION', action: null, message: texteDuSite('libelle.bpm.operation-editor.la-saisie-a-change-enregistrez-a') });
      }
      if (submittedInput.direction === 'charge') {
        const input = { ...submittedInput, ...(l ? { replaceId: l.recurrenceId ?? l.operationId ?? l.id } : {}) };
        let signature: string | null = null;
        try {
          const cp = await this.bpm.previewCaps(input);
          this.capPreview.set(cp);
          this.capPreviewError.set(null);
          if (cp.alerts.length) signature = JSON.stringify({ input, alerts: cp.alerts });
        } catch {
          this.capPreviewError.set(texteDuSite('libelle.bpm.operation-editor.verification-des-plafonds-indisponible'));
          signature = JSON.stringify({ input, unavailable: true });
        }
        if (this.draftSignature() !== submittedSignature) {
          this.capPreview.set(null);
          this.capPreviewError.set(null);
          this.capConfirmation.set(null);
          throw new ApiError(400, { code: 'VALIDATION', action: null, message: texteDuSite('libelle.bpm.operation-editor.la-saisie-a-change-pendant-la') });
        }
        if (signature && this.capConfirmation() !== signature) {
          this.capConfirmation.set(signature);
          return null;
        }
      }
      let compteRendu: string;
      if (!l) {
        sentSignature = submittedSignature;
        const r = await this.bpm.createEntry({ ...submittedInput, requestKey: this.requestKey, ...(fund ? { fund: true } : {}) });
        compteRendu = withCapAlerts(r.recurrence ? texteDuSite('libelle.bpm.operation-editor.operation-recurrente-libelle-enregistree-libelle2', { libelle: r.recurrence.label, libelleB: r.recurrence.cadenceLabel }) : `Opération « ${r.operation?.label} » enregistrée.`, r.capAlerts);
      } else if (l.recurrenceId) {
        const body = { expectedRevision: this.recurrenceRevision ?? 0, label: this.label().trim(), amount, costCenterRef: centerRef, note: this.note().trim() || null, endDate: this.endDate() || null, ...(this.cadence() !== this.original?.cadence ? { cadence: this.cadence() } : {}), ...(this.date() !== this.original?.firstDate ? { firstDate: this.date() } : {}), ...(this.branchTasks().length ? { taskId: this.taskId() || null } : {}) };
        const r = await this.bpm.updateRecurrence(l.recurrenceId, { ...body, ...(this.projectBudget() ? { fundingSource: this.fundingSource() } : {}) });
        compteRendu = withCapAlerts(texteDuSite('libelle.bpm.operation-editor.definition-modifiee-valeur', { valeur: r.scope.appliesTo }) + (r.scope.settledUntouched ? texteDuSite('libelle.bpm.operation-editor.valeur-reglement-deja-effectue-inchange', { valeur: r.scope.settledUntouched }) : ''), r.capAlerts);
      } else {
        const body = { expectedRevision: this.revision ?? 0, label: this.label().trim(), amount, date: this.date(), costCenterRef: centerRef, note: this.note().trim() || null, ...(this.branchTasks().length ? { taskId: this.taskId() || null } : {}) };
        const r = await this.bpm.updateOperation(l.operationId ?? l.id, { ...body, ...(this.projectBudget() && !l.settled ? { fundingSource: this.fundingSource() } : {}) });
        compteRendu = withCapAlerts(texteDuSite('libelle.bpm.operation-editor.operation-modifiee'), r.capAlerts);
      }
      this.refresh.bump();
      this.draft?.clear();
      return compteRendu;
    });
    // Un refus après envoi vaut pour cette saisie seulement : c'est elle qu'une autorisation pourra reprendre.
    if (this.error()) this.fundingRefusalSignature.set(sentSignature);
    return message;
  }
}
