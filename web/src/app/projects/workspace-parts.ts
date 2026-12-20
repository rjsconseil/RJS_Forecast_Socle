import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageFocus, PageResult, PageToolbar } from '../shared/page-toolbar.component';
import { COLUMNS, TaskStatus } from '../core/models';
import { dateHeure, PercentPipe, shortDate } from '../core/format';
import { FigureLabelPipe } from '../core/figure-labels';
import { TextePipe } from '../core/textes';
import { inputValue } from '../shared/dom-events';

/**
 * Pièces de présentation des espaces Projets et Tâches, reprises de la référence
 * (`item-summary`, `item-board-tools`, `project-filter`, `form-status` de rjsconseil/rjs-forecast).
 * Mêmes éléments hôtes et mêmes classes : les feuilles globales `_workspace.scss` et `_forms.scss`
 * les habillent comme dans la référence. Aucune donnée n'est lue ici : les pages fournissent les chiffres.
 */

export type BoardKind = 'project' | 'task';

const SECTION: Record<BoardKind, { singular: string; plural: string }> = {
  project: { singular: 'projet', plural: 'projets' },
  task: { singular: 'tâche', plural: 'tâches' },
};

export interface FilterOption {
  value: string;
  label: string;
}

/** Date AAAA-MM-JJ → « 3 nov. 2026 » ; vide → « Non définie » (comme `displayDate` de la référence). */
export function displayDate(value: string | null | undefined): string {
  if (!value) return 'Non définie';
  return shortDate(value);
}

/** Horodatage ISO → « 3 nov. 2026, 14:05 ». */
export function displayTimestamp(value: string | null | undefined): string {
  if (!value || !Number.isFinite(new Date(value).getTime())) return 'Non définie';
  return dateHeure(value);
}

const DUE_SOON_DAYS = 7;

/** Échéance dépassée ou proche (7 jours) d'un élément non terminé. */
export function dueUrgency(value: string | null | undefined, done: boolean): 'overdue' | 'soon' | null {
  if (!value || done) return null;
  const today = new Date().toISOString().slice(0, 10);
  if (value < today) return 'overdue';
  const limit = new Date(today + 'T12:00:00Z');
  limit.setUTCDate(limit.getUTCDate() + DUE_SOON_DAYS);
  return value <= limit.toISOString().slice(0, 10) ? 'soon' : null;
}

/** Libellé d'une échéance complété par son urgence : infobulle des dates signalées. */
export function dueTitle(value: string | null | undefined, done: boolean): string {
  const urgency = dueUrgency(value, done);
  const date = value ? displayDate(value) : 'Sans échéance';
  if (!urgency) return date;
  return `${date} · ${urgency === 'overdue' ? 'En retard' : `Échéance sous ${DUE_SOON_DAYS} jours`}`;
}

/** Recherche insensible à la casse et aux accents. */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('fr');
}

@Component({
  selector: 'rjs-item-summary',
  imports: [TextePipe, FigureLabelPipe, PercentPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host { display: block; }'],
  template: `
    <section
      class="summary-band"
      [class.summary-band-compact]="kind() === 'project'"
      [attr.aria-label]="'Résumé des ' + section().plural"
    >
      <div class="summary-band-total">
        <span class="eyebrow">{{ kind() === 'project' ? 'Projets non terminés' : 'Tâches non terminées' }}</span>
        <strong>{{ remaining() }}</strong><span>{{ remaining() === 1 ? section().singular : section().plural }}</span>
      </div>
      @for (status of statuses; track status.id) {
        @if (status.id !== 'done') {
          <div class="summary-band-stat">
            <span class="status-dot" [attr.data-status]="status.id"></span>
            <strong>{{ counts()[status.id] ?? 0 }}</strong><span class="status-heading">{{ status.label }}</span>
          </div>
        }
      }
      <div class="summary-band-meter">
        <span>{{ 'champ.progress' | chiffre }}</span><strong>{{ progress() | pct }}</strong>
        <div
          class="progress-track"
          role="progressbar"
          [attr.aria-valuenow]="progress()"
          aria-valuemin="0"
          aria-valuemax="100"
          [attr.aria-label]="'libelle.site.workspace-parts.progression-globale' | texte"
        >
          <span [style.width.%]="progress()"></span>
        </div>
      </div>
    </section>
  `,
})
export class ItemSummaryComponent {
  protected readonly inputValue = inputValue;
  readonly kind = input.required<BoardKind>();
  readonly remaining = input(0);
  readonly counts = input<Partial<Record<TaskStatus, number>>>({});
  readonly progress = input(0);
  protected readonly statuses = COLUMNS;
  protected readonly section = computed(() => SECTION[this.kind()]);
}

@Component({
  selector: 'rjs-project-filter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="project-select">
      {{ label() }}
      <select (change)="value.set(inputValue($event))">
        @for (option of options(); track option.value) {
          <option [value]="option.value" [selected]="option.value === value()">{{ option.label }}</option>
        }
      </select>
    </label>
  `,
})
export class ProjectFilterComponent {
  protected readonly inputValue = inputValue;
  readonly kind = input.required<BoardKind>();
  readonly options = input<FilterOption[]>([]);
  readonly value = model('all');
  protected readonly label = computed(() => (this.kind() === 'task' ? 'Afficher les tâches' : 'Projet'));
}

@Component({
  selector: 'rjs-item-board-tools',
  imports: [TextePipe, RouterLink, ProjectFilterComponent, PageToolbar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host { display: block; }'],
  template: `
    <rjs-page-toolbar [label]="'Tableau des ' + section().plural" [compact]="compact()"
      [scope]="scope()" [focus]="focus()" [result]="result()">
      <a toolbarPrimary class="btn btn-primary" [routerLink]="createLink()" [queryParams]="createQuery()"
        ><span class="btn-plus">+</span>{{ createLabel() }}</a>
      <div toolbarFilters class="board-tools-filters">
        @if (showFilter()) { <rjs-project-filter [kind]="kind()" [options]="filterOptions()" [(value)]="filter" /> }
        <label class="board-search">
          {{ 'libelle.site.workspace-parts.rechercher-dans-les' | texte: { elements: section().plural } }}
          <input type="search" [placeholder]="'libelle.site.workspace-parts.nom-description-ou-reference' | texte" [value]="search()" (input)="search.set(inputValue($event))" />
        </label>
        @if (search()) {
          <button class="btn btn-secondary" type="button" (click)="search.set('')">{{ 'libelle.site.workspace-parts.effacer-la-recherche' | texte }}</button>
        }
        <ng-content select="[boardExtra]" />
      </div>
    </rjs-page-toolbar>
  `,
})
export class ItemBoardToolsComponent {
  protected readonly inputValue = inputValue;
  readonly kind = input.required<BoardKind>();
  readonly filterOptions = input<FilterOption[]>([]);
  readonly showFilter = input(true);
  readonly createLink = input.required<string>();
  readonly createQuery = input<Record<string, string> | null>(null);
  readonly createLabel = input.required<string>();
  readonly compact = input(false);
  readonly scope = input('');
  readonly focus = input<PageFocus | null>(null);
  readonly result = input<PageResult | null>(null);
  readonly filter = model('all');
  readonly search = model('');
  protected readonly section = computed(() => SECTION[this.kind()]);
}

/** Retour d'état commun des formulaires (référence `shared/form-status.component.ts`). */
@Component({
  imports: [TextePipe],
  selector: 'rjs-form-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (busy()) {
      <p class="form-feedback" data-state="busy" role="status">{{ 'libelle.site.workspace-parts.enregistrement-en-cours' | texte }}</p>
    } @else if (error()) {
      <p class="form-feedback" data-state="error" role="alert">{{ error() }}</p>
    } @else if (invalid() && touched()) {
      <p class="form-feedback" data-state="error" role="status">
        {{ 'libelle.site.workspace-parts.completez-les-champs-obligatoires-et-ver' | texte }}
      </p>
    } @else if (dirty()) {
      <p class="form-feedback" data-state="draft" role="status">{{ 'libelle.site.workspace-parts.modifications-en-cours-enregistrez-pour' | texte }}</p>
    } @else {
      <p class="form-feedback">{{ 'libelle.site.workspace-parts.les-changements-sont-appliques-a-lenregi' | texte }}</p>
    }
  `,
})
export class FormStatusComponent {
  protected readonly inputValue = inputValue;
  readonly busy = input(false);
  readonly dirty = input<boolean | null>(false);
  readonly touched = input<boolean | null>(false);
  readonly invalid = input<boolean | null>(false);
  readonly error = input('');
}
