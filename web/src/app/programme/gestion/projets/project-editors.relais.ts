import { DestroyRef, Injectable, inject } from '@angular/core';
import { MpvAcces, TamponBrouillons } from '../tampon';
import type { BpmTaskCard, DraftHandle, FundingSource } from '../tampon';
import { Api, newRequestKey } from '../../../core/api.service';
import { creerEcriture } from '../../../platform/tampon';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import type { CoreProject, Priority, TaskStatus } from '../../../core/models';
import { parseAmount } from '../../../core/format';

export type TaskCostMode = 'time-left' | 'time-spent';

export interface ProjectEditorForm {
  title: string;
  description: string;
  priority: Priority;
  startDate: string;
  dueDate: string;
  amount: string;
  fundingSource: FundingSource;
  hourlyRate: string;
  taskCostMode: TaskCostMode;
  essential: boolean;
  requestKey?: string;
}

export interface ProjectEditorBudgetRef {
  budgetId: string;
  revision: number;
  hourlyRateCents: number | null;
  mode: TaskCostMode;
  essential?: boolean;
}

/** Relais Zone Tampon de l'éditeur de projet (`bpm-project-editor`). */
@Injectable()
export class BpmProjectEditorRelais {
  private readonly drafts = inject(TamponBrouillons);
  private readonly destroy = inject(DestroyRef);
  private readonly bpm = inject(MpvAcces);
  private readonly api = inject(Api);

  draft?: DraftHandle;
  requestKey = newRequestKey();
  private readonly ecriture = creerEcriture('', (e) => e.messageUtilisateur);
  readonly busy = this.ecriture.enCours;
  readonly error = this.ecriture.erreur;

  connectDraft(target: object, p: CoreProject | null): DraftHandle {
    const holder = target as Record<string, unknown>;
    holder['requestKey'] = this.requestKey;
    this.draft = this.drafts.fields(
      `project:${p?.id ?? 'new'}:${p?.revision ?? 0}`,
      target,
      ['title', 'description', 'priority', 'startDate', 'dueDate', 'amount', 'fundingSource', 'hourlyRate', 'taskCostMode', 'essential', 'requestKey'],
      this.destroy,
    );
    if (typeof holder['requestKey'] === 'string') this.requestKey = holder['requestKey'];
    return this.draft;
  }

  private ecrite: { id: string; revision: number } | null = null;

  clearDraft(): void {
    this.draft?.clear();
  }

  async save(
    form: ProjectEditorForm,
    p: CoreProject | null,
    b: ProjectEditorBudgetRef | null,
  ): Promise<{ projectId: string; title: string } | null> {
    if (this.busy()) return null;
    const amount = parseAmount(form.amount);
    if (amount === 'invalid' || (amount !== null && amount < 0)) {
      this.ecriture.signaler(texteDuSite('libelle.bpm.project-editors.indiquez-un-budget-positif-ou-nul'));
      return null;
    }
    const rate = parseAmount(form.hourlyRate);
    if (rate === 'invalid' || (rate !== null && rate <= 0)) {
      this.ecriture.signaler(texteDuSite('libelle.bpm.project-editors.indiquez-un-taux-horaire-positif-en'));
      return null;
    }
    return this.ecriture.lancer(async () => {
      const input = {
        title: form.title.trim(),
        description: form.description,
        priority: form.priority,
        startDate: form.startDate || null,
        dueDate: form.dueDate || null,
      };
      const key = form.requestKey || this.requestKey;
      const modifier = async (projet: CoreProject) => {
        // Le projet est écrit avant son financement : si celui-ci est refusé, le nouvel essai repart de la version déjà écrite.
        const ecrite = this.ecrite?.id === projet.id ? Math.max(this.ecrite.revision, projet.revision) : projet.revision;
        const { project } = await this.api.updateProject(projet.id, { ...input, expectedRevision: ecrite });
        this.ecrite = { id: project.id, revision: project.revision };
        return project.id;
      };
      const projectId = p
        ? await modifier(p)
        : (await this.bpm.createProject({ ...input, amount, fundingSource: form.fundingSource, hourlyRate: rate, taskCostMode: form.taskCostMode, essential: form.essential, requestKey: key })).coreProjectId;
      const rateCents = rate === null ? null : Math.round(rate * 100);
      const essentialChanged = form.essential !== (b?.essential === true);
      if (p && b && (rateCents !== b.hourlyRateCents || form.taskCostMode !== b.mode || essentialChanged)) {
        await this.bpm.setTaskCost(b.budgetId, {
          expectedRevision: b.revision,
          ...(rateCents !== b.hourlyRateCents ? { hourlyRate: rate } : {}),
          ...(form.taskCostMode !== b.mode ? { mode: form.taskCostMode } : {}),
          ...(essentialChanged ? { essential: form.essential } : {}),
        });
      }
      this.draft?.clear();
      return { projectId, title: input.title };
    });
  }
}

export interface TaskEditorForm {
  title: string;
  description: string;
  projectId: string;
  status: TaskStatus;
  plannedHours: number | null;
  spentHours: number;
  startDate: string;
  dueDate: string;
  requestKey?: string;
}

/** Relais Zone Tampon de l'éditeur de tâche (`bpm-task-editor`). */
@Injectable()
export class BpmTaskEditorRelais {
  private readonly drafts = inject(TamponBrouillons);
  private readonly destroy = inject(DestroyRef);
  private readonly bpm = inject(MpvAcces);
  private readonly api = inject(Api);

  draft?: DraftHandle;
  requestKey = newRequestKey();
  private readonly ecriture = creerEcriture('', (e) => e.messageUtilisateur);
  readonly busy = this.ecriture.enCours;
  readonly error = this.ecriture.erreur;

  connectDraft(target: object, task: BpmTaskCard | null, defaultProjectId: string): DraftHandle {
    const holder = target as Record<string, unknown>;
    holder['requestKey'] = this.requestKey;
    const t = task?.task;
    this.draft = this.drafts.fields(
      `task:${t?.id ?? 'new'}:${t?.revision ?? 0}:${defaultProjectId}`,
      target,
      ['title', 'description', 'projectId', 'status', 'plannedHours', 'spentHours', 'startDate', 'dueDate', 'requestKey'],
      this.destroy,
    );
    if (typeof holder['requestKey'] === 'string') this.requestKey = holder['requestKey'];
    return this.draft;
  }

  clearDraft(): void {
    this.draft?.clear();
  }

  async save(form: TaskEditorForm, task: BpmTaskCard | null, defaultProjectId: string): Promise<string | null> {
    return this.ecriture.lancer(async () => {
      const input = {
        title: form.title.trim(),
        description: form.description,
        status: form.status,
        plannedHours: form.plannedHours,
        spentHours: form.spentHours,
        startDate: form.startDate || null,
        dueDate: form.dueDate || null,
      };
      const t = task?.task;
      const key = form.requestKey || this.requestKey;
      if (t) await this.api.updateTask(t.id, { ...input, expectedRevision: t.revision });
      else
        await this.bpm.createTask({
          ...input,
          projectId: defaultProjectId || form.projectId || null,
          requestKey: key,
        });
      this.draft?.clear();
      return `Tâche « ${input.title} » enregistrée${!t && !form.projectId ? ' ; vous pourrez la rattacher à un projet plus tard' : ''}.`;
    });
  }
}
