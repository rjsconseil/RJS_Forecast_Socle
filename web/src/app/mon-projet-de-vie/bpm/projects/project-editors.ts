import type { BpmTaskCard, DraftHandle, FundingSource } from '../../../platform/connexion';
import { BpmFormActions } from '../ui/form-actions';
import { ChangeDetectionStrategy, Component, inject, input, OnInit, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgTemplateOutlet } from '@angular/common';
import { CoreProject, COLUMNS, Priority, TaskStatus } from '../../../core/models';
import { BpmModal } from '../ui/modal';
import { TextePipe } from '../../../core/textes';
import { MentionPipe } from '../../../core/champs-obligatoires';
import {
  BpmProjectEditorRelais,
  BpmTaskEditorRelais,
  type ProjectEditorBudgetRef,
  type TaskCostMode,
} from './project-editors.relais';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-project-editor',
  imports: [TextePipe, MentionPipe, BpmFormActions, FormsModule, BpmModal, NgTemplateOutlet],
  providers: [BpmProjectEditorRelais],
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
          >{{ 'libelle.bpm.project-editors.objectif-et-description' | texte | mention: 'projet' : 'description' }}<textarea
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
              >{{ 'libelle.bpm.project-editors.enveloppe-de-moyens-facultative' | texte | mention: 'projet' : 'amount' }}<input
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
            <label>{{ 'libelle.bpm.project-editors.taux-horaire-du-projet-h-facultatif' | texte | mention: 'projet' : 'hourlyRate' }}<input
                name="hourlyRate"
                inputmode="decimal"
                [(ngModel)]="hourlyRate"
                [placeholder]="'libelle.bpm.project-editors.ex-35' | texte"
                aria-describedby="project-rate-help"
            /></label>
          }
          <label>{{ 'libelle.bpm.project-editors.date-de-debut' | texte | mention: 'projet' : 'startDate' }}<input name="startDate" type="date" [(ngModel)]="startDate" /></label>
          <label
            >{{ 'libelle.commun.echeance' | texte | mention: 'projet' : 'dueDate' }}<input name="dueDate" type="date" [(ngModel)]="dueDate" [min]="startDate"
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
  private readonly relais = inject(BpmProjectEditorRelais);
  protected draft?: DraftHandle;
  protected cancel() {
    this.relais.clearDraft();
    this.closed.emit();
  }
  readonly project = input<CoreProject | null>(null);
  /** Budget du projet modifié (projet de la vie financé) : son taux horaire se règle ici aussi. */
  readonly budget = input<ProjectEditorBudgetRef | null>(null);
  readonly closed = output<void>();
  readonly saved = output<{ projectId: string; title: string }>();
  protected readonly busy = this.relais.busy;
  protected readonly error = this.relais.error;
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
    this.draft = this.relais.connectDraft(this, p);
  }

  protected async save() {
    const res = await this.relais.save(
      {
        title: this.title,
        description: this.description,
        priority: this.priority,
        startDate: this.startDate,
        dueDate: this.dueDate,
        amount: this.amount,
        fundingSource: this.fundingSource,
        hourlyRate: this.hourlyRate,
        taskCostMode: this.taskCostMode,
        essential: this.essential,
      },
      this.project(),
      this.budget(),
    );
    if (res) this.saved.emit(res);
  }
}

export interface TaskProjectOption {
  projectId: string;
  title: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'bpm-task-editor',
  imports: [TextePipe, MentionPipe, BpmFormActions, FormsModule, BpmModal, NgTemplateOutlet],
  providers: [BpmTaskEditorRelais],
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
          >{{ 'libelle.bpm.project-editors.description' | texte | mention: 'tache' : 'description' }}<textarea
            name="description"
            [(ngModel)]="description"
            rows="2"
            maxlength="20000"
          ></textarea>
        </label>
        <label
          >{{ 'libelle.bpm.project-editors.projet-de-la-vie' | texte | mention: 'tache' : 'projectId' }}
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
            >{{ 'libelle.bpm.project-editors.temps-prevu-h' | texte | mention: 'tache' : 'plannedHours' }}<input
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
          <label>{{ 'libelle.commun.date-prevue' | texte | mention: 'tache' : 'startDate' }}<input name="startDate" type="date" [(ngModel)]="startDate" /></label>
          <label
            >{{ 'libelle.commun.echeance' | texte | mention: 'tache' : 'dueDate' }}<input name="dueDate" type="date" [(ngModel)]="dueDate" [min]="startDate"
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
  private readonly relais = inject(BpmTaskEditorRelais);
  protected draft?: DraftHandle;
  protected cancel() {
    this.relais.clearDraft();
    this.closed.emit();
  }
  readonly task = input<BpmTaskCard | null>(null);
  readonly projects = input<TaskProjectOption[]>([]);
  readonly defaultProjectId = input('');
  readonly closed = output<void>();
  readonly saved = output<string>();
  protected columns = COLUMNS;
  protected readonly busy = this.relais.busy;
  protected readonly error = this.relais.error;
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
    this.draft = this.relais.connectDraft(this, this.task(), this.defaultProjectId());
  }

  protected async save() {
    const msg = await this.relais.save(
      {
        title: this.title,
        description: this.description,
        projectId: this.projectId,
        status: this.status,
        plannedHours: this.plannedHours,
        spentHours: this.spentHours,
        startDate: this.startDate,
        dueDate: this.dueDate,
      },
      this.task(),
      this.defaultProjectId(),
    );
    if (msg !== null) this.saved.emit(msg);
  }
}
