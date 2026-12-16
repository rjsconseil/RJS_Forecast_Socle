import { BpmDrafts, DraftHandle } from '../ui/drafts';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { BpmFormActions } from '../ui/form-actions';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { Api, newRequestKey, toApiError } from '../../../core/api.service';
import { BpmApi } from '../data/bpm-api.service';
import { BpmTaskCard, FundingSource } from '../data/bpm-projects.models';
import { CoreProject, COLUMNS, Priority, TaskStatus } from '../../../core/models';
import { parseAmount } from '../../../core/format';
import { BpmModal } from '../ui/modal';
import { TextePipe } from '../../../core/textes';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-project-editor',
  imports: [TextePipe, BpmFormActions, FormsModule, BpmModal, NgTemplateOutlet],
  template: `
    <ng-template #editorForm>
      <form
        class="bpm-management-form"
        (ngSubmit)="save()"
        (input)="draft?.save()"
        (change)="draft?.save()"
      >
        @if (draft?.restored) {
          <p class="bpm-note" role="status">{{ 'libelle.bpm.project-editors.votre-brouillon-a-ete-repris' | texte }}</p>
        }
        <p class="bpm-note">
          {{ 'libelle.bpm.project-editors.un-projet-de-la-vie-dispose-de-son-propr' | texte }}
        </p>
        @if (error()) {
          <p class="bpm-feedback is-error" role="alert">{{ error() }}</p>
        }
        <label
          >{{ 'libelle.bpm.project-editors.nom-du-projet' | texte }}<input name="title" [(ngModel)]="title" required maxlength="200" autofocus
        /></label>
        <label
          >{{ 'libelle.bpm.project-editors.objectif-et-description' | texte }}<textarea
            name="description"
            [(ngModel)]="description"
            rows="3"
            maxlength="20000"
          ></textarea>
        </label>
        <div class="bpm-form-grid">
          <label
            >{{ 'libelle.commun.priorite' | texte }}<select name="priority" [(ngModel)]="priority">
              <option value="low">{{ 'libelle.bpm.project-editors.basse' | texte }}</option>
              <option value="medium">{{ 'libelle.bpm.project-editors.moyenne' | texte }}</option>
              <option value="high">{{ 'libelle.bpm.project-editors.elevee' | texte }}</option>
            </select></label
          >
          @if (!project()) {
            <label
              >{{ 'libelle.bpm.project-editors.enveloppe-de-moyens-facultative' | texte }}<input
                name="amount"
                inputmode="decimal"
                [(ngModel)]="amount"
                [placeholder]="'libelle.bpm.project-editors.a-definir-plus-tard' | texte"
            /></label>
            <label>{{ 'libelle.commun.enveloppe-financee-par' | texte }}
              <select name="fundingSource" [(ngModel)]="fundingSource">
                <option value="cycle">{{ 'libelle.commun.le-budget-du-quotidien-cycle-en-cours' | texte }}</option>
                <option value="patrimoine">{{ 'libelle.commun.le-patrimoine-hors-cycle' | texte }}</option>
              </select>
            </label>
          }
          @if (!project() || budget()) {
            <label>{{ 'libelle.bpm.project-editors.taux-horaire-du-projet-h-facultatif' | texte }}<input
                name="hourlyRate"
                inputmode="decimal"
                [(ngModel)]="hourlyRate"
                [placeholder]="'libelle.bpm.project-editors.ex-35' | texte"
                aria-describedby="project-rate-help"
            /></label>
          }
          <label>{{ 'libelle.bpm.project-editors.date-de-debut' | texte }}<input name="startDate" type="date" [(ngModel)]="startDate" /></label>
          <label
            >{{ 'libelle.commun.echeance' | texte }}<input name="dueDate" type="date" [(ngModel)]="dueDate" [min]="startDate"
          /></label>
        </div>
        @if (!project() || budget()) {
          <fieldset class="bpm-choice-group">
            <legend>{{ 'libelle.bpm.project-editors.choix-du-calcul-du-budget-restant' | texte }}</legend>
            <label><input type="radio" name="taskCostMode" value="time-left" [(ngModel)]="taskCostMode" /> {{ 'libelle.bpm.project-editors.selon-temps-restant' | texte }}</label>
            <label><input type="radio" name="taskCostMode" value="time-spent" [(ngModel)]="taskCostMode" /> {{ 'libelle.bpm.project-editors.selon-temps-consomme' | texte }}</label>
          </fieldset>
          <label class="bpm-choice-inline"><input type="checkbox" name="essential" [(ngModel)]="essential" /> {{ 'libelle.bpm.project-editors.projet-essentiel' | texte }}</label>
          <p class="bpm-note" id="project-rate-help">
            {{ 'libelle.bpm.project-editors.le-choix-et-le-taux-horaire-valent-pour' | texte }}
          </p>
        }
        @if (!project()) {
          <p class="bpm-note">
            {{ 'libelle.bpm.project-editors.vous-pourrez-ajouter-des-moyens-au-fil-d' | texte }}
          </p>
        }
        <bpm-form-actions
          [busy]="busy()"
          [valid]="!!title.trim()"
          [label]="project() ? 'Enregistrer le projet' : 'Créer le projet'"
          (cancelled)="cancel()"
        />
      </form>
    </ng-template>
    @if (inline()) {
      <section class="bpm-panel bpm-inline-editor" [attr.aria-label]="project() ? 'Modifier le projet de la vie' : 'Créer un projet de la vie'">
        <ng-container *ngTemplateOutlet="editorForm" />
      </section>
    } @else {
      <bpm-modal
        [open]="true"
        [headed]="true"
        [title]="project() ? 'Modifier le projet de la vie' : 'Créer un projet de la vie'"
        [busy]="busy()"
        (closed)="closed.emit()"
      >
        <ng-container *ngTemplateOutlet="editorForm" />
      </bpm-modal>
    }
  `,
})
export class BpmProjectEditor implements OnInit {
  readonly inline = input(false);
  private drafts = inject(BpmDrafts);
  private destroy = inject(DestroyRef);
  protected draft?: DraftHandle;
  protected cancel() {
    this.draft?.clear();
    this.closed.emit();
  }
  readonly project = input<CoreProject | null>(null);
  /** Budget du projet modifié (projet de la vie financé) : son taux horaire se règle ici aussi. */
  readonly budget = input<{ budgetId: string; revision: number; hourlyRateCents: number | null; mode: TaskCostMode; essential?: boolean } | null>(null);
  readonly closed = output<void>();
  readonly saved = output<{ projectId: string; title: string }>();
  private bpm = inject(BpmApi);
  private api = inject(Api);
  private requestKey = newRequestKey();
  protected busy = signal(false);
  protected error = signal('');
  protected title = '';
  protected description = '';
  protected priority: Priority = 'medium';
  protected startDate = '';
  protected dueDate = '';
  protected amount = '';
  protected fundingSource: FundingSource = 'cycle';
  protected hourlyRate = '';
  protected taskCostMode: TaskCostMode = 'time-left';
  /** Projet essentiel (classement des dépenses du budget) : non essentiel par défaut. */
  protected essential = false;

  ngOnInit() {
    const p = this.project();
    if (p) {
      this.title = p.title;
      this.description = p.description;
      this.priority = p.priority;
      this.startDate = p.startDate ?? '';
      this.dueDate = p.dueDate ?? '';
    }
    const b = this.budget();
    if (b) this.taskCostMode = b.mode;
    if (b) this.essential = b.essential === true;
    if (b?.hourlyRateCents != null) this.hourlyRate = (b.hourlyRateCents / 100).toFixed(2).replace('.', ',');
    this.draft = this.drafts.fields(
      `project:${p?.id ?? 'new'}:${p?.revision ?? 0}`,
      this,
      ['title', 'description', 'priority', 'startDate', 'dueDate', 'amount', 'fundingSource', 'hourlyRate', 'taskCostMode', 'essential', 'requestKey'],
      this.destroy,
    );
  }

  protected async save() {
    if (this.busy()) return;
    const amount = parseAmount(this.amount);
    if (amount === 'invalid' || (amount !== null && amount < 0)) {
      this.error.set(texteDuSite('libelle.bpm.project-editors.indiquez-un-budget-positif-ou-nul'));
      return;
    }
    const rate = parseAmount(this.hourlyRate);
    if (rate === 'invalid' || (rate !== null && rate <= 0)) {
      this.error.set(texteDuSite('libelle.bpm.project-editors.indiquez-un-taux-horaire-positif-en'));
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      const input = {
        title: this.title.trim(),
        description: this.description,
        priority: this.priority,
        startDate: this.startDate || null,
        dueDate: this.dueDate || null,
      };
      const p = this.project();
      const b = this.budget();
      const projectId = p
        ? (await this.api.updateProject(p.id, { ...input, expectedRevision: p.revision })).project
            .id
        : (await this.bpm.createProject({ ...input, amount, fundingSource: this.fundingSource, hourlyRate: rate, taskCostMode: this.taskCostMode, essential: this.essential, requestKey: this.requestKey }))
            .coreProjectId;
      // Modification : le calcul et le taux horaire sont des réglages du budget du projet, enregistrés seulement s'ils ont changé.
      const rateCents = rate === null ? null : Math.round(rate * 100);
      const essentialChanged = this.essential !== (b?.essential === true);
      if (p && b && (rateCents !== b.hourlyRateCents || this.taskCostMode !== b.mode || essentialChanged)) {
        await this.bpm.setTaskCost(b.budgetId, {
          expectedRevision: b.revision,
          ...(rateCents !== b.hourlyRateCents ? { hourlyRate: rate } : {}),
          ...(this.taskCostMode !== b.mode ? { mode: this.taskCostMode } : {}),
          ...(essentialChanged ? { essential: this.essential } : {}),
        });
      }
      this.draft?.clear();
      this.saved.emit({ projectId, title: input.title });
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.busy.set(false);
    }
  }
}

type TaskCostMode = 'time-left' | 'time-spent';

export interface TaskProjectOption {
  projectId: string;
  title: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-task-editor',
  imports: [TextePipe, BpmFormActions, FormsModule, BpmModal, NgTemplateOutlet],
  template: `
    <ng-template #editorForm>
      <form
        class="bpm-management-form"
        (ngSubmit)="save()"
        (input)="draft?.save()"
        (change)="draft?.save()"
      >
        @if (draft?.restored) {
          <p class="bpm-note" role="status">{{ 'libelle.bpm.project-editors.votre-brouillon-a-ete-repris' | texte }}</p>
        }
        @if (error()) {
          <p class="bpm-feedback is-error" role="alert">{{ error() }}</p>
        }
        <label
          >{{ 'libelle.bpm.project-editors.nom-de-la-tache' | texte }}<input
            name="title"
            [(ngModel)]="title"
            required
            maxlength="200"
            autofocus
        /></label>
        <label
          >{{ 'libelle.bpm.project-editors.description' | texte }}<textarea
            name="description"
            [(ngModel)]="description"
            rows="2"
            maxlength="20000"
          ></textarea>
        </label>
        <label
          >{{ 'libelle.bpm.project-editors.projet-de-la-vie' | texte }}
          <select
            name="projectId"
            [(ngModel)]="projectId"
            [disabled]="!!task() || !!defaultProjectId()"
          >
            <option value="">{{ 'libelle.bpm.project-editors.sans-projet-rattacher-plus-tard' | texte }}</option>
            @for (p of projects(); track p.projectId) {
              <option [value]="p.projectId">{{ p.title }}</option>
            }
          </select>
        </label>
        <p class="bpm-note">
          @if (defaultProjectId() && !task()) {
            {{ 'libelle.bpm.project-editors.cette-tache-sera-creee-directement-dans' | texte }}
          } @else {
            {{ 'libelle.bpm.project-editors.une-tache-peut-etre-preparee-seule-son-m' | texte }}
          }
        </p>
        <div class="bpm-form-grid">
          <label
            >{{ 'libelle.commun.etat' | texte }}<select name="status" [(ngModel)]="status">
              @for (c of columns; track c.id) {
                <option [value]="c.id">{{ c.label }}</option>
              }
            </select></label
          >
          <label
            >{{ 'libelle.bpm.project-editors.temps-prevu-h' | texte }}<input
              name="plannedHours"
              type="number"
              min="0"
              max="100000"
              step="0.01"
              [(ngModel)]="plannedHours"
              [placeholder]="'libelle.bpm.project-editors.non-estime' | texte"
          /></label>
          <label
            >{{ 'libelle.bpm.project-editors.temps-consomme-h' | texte }}<input
              name="spentHours"
              type="number"
              min="0"
              max="100000"
              step="0.01"
              [(ngModel)]="spentHours"
              required
          /></label>
          <label>{{ 'libelle.commun.date-prevue' | texte }}<input name="startDate" type="date" [(ngModel)]="startDate" /></label>
          <label
            >{{ 'libelle.commun.echeance' | texte }}<input name="dueDate" type="date" [(ngModel)]="dueDate" [min]="startDate"
          /></label>
        </div>
        <bpm-form-actions
          [busy]="busy()"
          [valid]="!!title.trim()"
          [label]="task() ? 'Enregistrer la tâche' : 'Créer la tâche'"
          (cancelled)="cancel()"
        />
      </form>
    </ng-template>
    @if (inline()) {
      <section class="bpm-panel bpm-inline-editor" [attr.aria-label]="task() ? 'Modifier la tâche' : 'Créer une tâche'">
        <ng-container *ngTemplateOutlet="editorForm" />
      </section>
    } @else {
      <bpm-modal
        [open]="true"
        [headed]="true"
        [title]="task() ? 'Modifier la tâche' : 'Créer une tâche'"
        [busy]="busy()"
        (closed)="closed.emit()"
      >
        <ng-container *ngTemplateOutlet="editorForm" />
      </bpm-modal>
    }
  `,
})
export class BpmTaskEditor implements OnInit {
  readonly inline = input(false);
  private drafts = inject(BpmDrafts);
  private destroy = inject(DestroyRef);
  protected draft?: DraftHandle;
  protected cancel() {
    this.draft?.clear();
    this.closed.emit();
  }
  readonly task = input<BpmTaskCard | null>(null);
  readonly projects = input<TaskProjectOption[]>([]);
  readonly defaultProjectId = input('');
  readonly closed = output<void>();
  readonly saved = output<string>();
  private bpm = inject(BpmApi);
  private api = inject(Api);
  private requestKey = newRequestKey();
  protected columns = COLUMNS;
  protected busy = signal(false);
  protected error = signal('');
  protected title = '';
  protected description = '';
  protected projectId = '';
  protected status: TaskStatus = 'todo';
  protected plannedHours: number | null = null;
  protected spentHours = 0;
  protected startDate = '';
  protected dueDate = '';

  ngOnInit() {
    this.projectId = this.defaultProjectId();
    const t = this.task()?.task;
    if (t) {
      this.title = t.title;
      this.description = t.description;
      this.projectId = t.projectId ?? '';
      this.status = t.status;
      this.plannedHours = t.plannedHours;
      this.spentHours = t.spentHours;
      this.startDate = t.startDate ?? '';
      this.dueDate = t.dueDate ?? '';
    }
    this.draft = this.drafts.fields(
      `task:${t?.id ?? 'new'}:${t?.revision ?? 0}:${this.defaultProjectId()}`,
      this,
      [
        'title',
        'description',
        'projectId',
        'status',
        'plannedHours',
        'spentHours',
        'startDate',
        'dueDate',
        'requestKey',
      ],
      this.destroy,
    );
  }

  protected async save() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const input = {
        title: this.title.trim(),
        description: this.description,
        status: this.status,
        plannedHours: this.plannedHours,
        spentHours: this.spentHours,
        startDate: this.startDate || null,
        dueDate: this.dueDate || null,
      };
      const t = this.task()?.task;
      if (t) await this.api.updateTask(t.id, { ...input, expectedRevision: t.revision });
      else
        await this.bpm.createTask({
          ...input,
          projectId: this.defaultProjectId() || this.projectId || null,
          requestKey: this.requestKey,
        });
      this.draft?.clear();
      this.saved.emit(
        `Tâche « ${input.title} » enregistrée${!t && !this.projectId ? ' ; vous pourrez la rattacher à un projet plus tard' : ''}.`,
      );
    } catch (err) {
      this.error.set(toApiError(err).message);
    } finally {
      this.busy.set(false);
    }
  }
}
