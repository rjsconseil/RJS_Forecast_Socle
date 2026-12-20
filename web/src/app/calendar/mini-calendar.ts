import { ChangeDetectionStrategy, Component, computed, input, output, signal, ViewEncapsulation } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalComponent } from '../shared/modal.component';
import {
  CalendarRange,
  CalendarView,
  localToday,
  monthDays,
  monthTitle,
  periodLabel,
  shiftPeriod,
  validDate,
  weekDays,
  yearMonths,
} from './calendar-dates';
import { BoardKind, displayDate } from '../projects/workspace-parts';
import { dateEnClair } from '../core/format';
import { TextePipe } from '../core/textes';

const SECTION: Record<BoardKind, { name: string; plural: string }> = {
  project: { name: 'Projets', plural: 'projets' },
  task: { name: 'Tâches', plural: 'tâches' },
};

/**
 * Calendrier miniature de la référence (`mini-calendar.component.ts`) : vues année / mois / semaine,
 * retour au jour courant, et choix d'un créneau de lecture depuis un jour. Le créneau n'est qu'un
 * paramètre de consultation : le composant l'émet, la page le garde dans son URL ; aucune date source
 * n'est réécrite. Mêmes classes que la référence (`_workspace.scss`, `_calendar.scss`).
 */
@Component({
  selector: 'rjs-mini-calendar',
  imports: [TextePipe, FormsModule, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  styleUrls: ['./styles/site/_grid.scss', './styles/site/_grid-views.scss'],
  host: { '[class.is-year]': "view() === 'year'" },
  template: `
    <section class="mini-calendar" [attr.aria-label]="'Calendrier · ' + section().name">
      <div class="mini-calendar-frame">
        <div class="calendar-view-switch" role="group" [attr.aria-label]="'libelle.commun.vue-du-calendrier' | texte">
          <button type="button" [attr.aria-pressed]="view() === 'year'" [attr.aria-label]="'libelle.site.mini-calendar.vue-annuelle' | texte" [title]="'libelle.commun.annee' | texte" (click)="view.set('year')">
            {{ 'libelle.site.mini-calendar.a' | texte }}
          </button>
          <button type="button" [attr.aria-pressed]="view() === 'month'" [attr.aria-label]="'libelle.site.mini-calendar.vue-mensuelle' | texte" [title]="'libelle.commun.mois' | texte" (click)="view.set('month')">
            {{ 'libelle.site.mini-calendar.m' | texte }}
          </button>
          <button type="button" [attr.aria-pressed]="view() === 'week'" [attr.aria-label]="'libelle.site.mini-calendar.vue-hebdomadaire' | texte" [title]="'libelle.commun.semaine' | texte" (click)="view.set('week')">
            {{ 'libelle.site.mini-calendar.s' | texte }}
          </button>
        </div>
        <div class="mini-calendar-content">
          <div class="mini-calendar-heading">
            <h2 aria-live="polite">{{ periodName() }}</h2>
            <div class="mini-calendar-controls">
              <button type="button" [attr.aria-label]="previousLabel()" (click)="move(-1)">‹</button>
              <button type="button" [attr.aria-label]="nextLabel()" (click)="move(1)">›</button>
            </div>
          </div>
          @if (view() === 'year') {
            <div class="calendar-year-grid mini-calendar-year-grid">
              @for (yearMonth of months(); track yearMonth.key) {
                <section class="calendar-year-month" [attr.aria-label]="monthName(yearMonth.key)">
                  <h3>{{ monthName(yearMonth.key) }}</h3>
                  <div class="calendar-year-weekdays" aria-hidden="true">
                    @for (label of weekdays; track $index) {
                      <span>{{ label }}</span>
                    }
                  </div>
                  <div class="calendar-year-days">
                    @for (day of yearMonth.days; track day) {
                      @if (day.startsWith(yearMonth.key)) {
                        <button
                          type="button"
                          [class.is-today]="day === currentDay"
                          [attr.aria-current]="day === currentDay ? 'date' : null"
                          [attr.aria-label]="dayLabel(day)"
                          (click)="openRangeEditor(day)"
                        >
                          {{ +day.slice(-2) }}
                        </button>
                      } @else {
                        <span aria-hidden="true"></span>
                      }
                    }
                  </div>
                </section>
              }
            </div>
          } @else {
            <div class="mini-calendar-weekdays" aria-hidden="true">
              @for (label of weekdays; track $index) {
                <span>{{ label }}</span>
              }
            </div>
            <div class="mini-calendar-days">
              @for (day of days(); track day) {
                <button
                  type="button"
                  [class.outside-month]="view() === 'month' && !day.startsWith(month())"
                  [class.is-today]="day === currentDay"
                  [attr.aria-current]="day === currentDay ? 'date' : null"
                  [attr.aria-label]="dayLabel(day)"
                  (click)="openRangeEditor(day)"
                >
                  {{ +day.slice(-2) }}
                </button>
              }
            </div>
          }
          <div class="mini-calendar-footer">
            <button type="button" (click)="reset()">{{ 'libelle.commun.aujourdhui' | texte }}</button>
            @if (selectedRange(); as range) {
              <span class="mini-calendar-range" role="status">{{ 'libelle.site.mini-calendar.creneau' | texte: { debut: date(range.start), fin: date(range.end) } }}</span>
              <button type="button" (click)="rangeChange.emit(null)">{{ 'libelle.site.mini-calendar.effacer-le-creneau' | texte }}</button>
            }
          </div>
        </div>
      </div>
    </section>
    <rjs-modal [open]="rangeEditorOpen()" [title]="'libelle.site.mini-calendar.definir-le-creneau' | texte" (closed)="closeRangeEditor()">
      <form class="editor-form calendar-range-editor" (ngSubmit)="saveRange()">
        <div class="modal-head">
          <div>
            <p class="eyebrow">{{ 'libelle.site.mini-calendar.filtrer-les' | texte: { elements: section().plural } }}</p>
            <h2>{{ 'libelle.site.mini-calendar.definir-le-creneau' | texte }}</h2>
          </div>
          <button class="modal-close" type="button" [attr.aria-label]="'libelle.commun.fermer' | texte" (click)="closeRangeEditor()">{{ 'libelle.commun.x' | texte }}</button>
        </div>
        <p>{{ 'libelle.site.mini-calendar.seuls-les-elements-dont-la-date-de-demar' | texte }}</p>
        <label class="field">
          {{ 'libelle.commun.debut' | texte }}
          <input type="date" name="rangeStart" required [(ngModel)]="rangeStart" />
        </label>
        <label class="field">
          {{ 'libelle.site.mini-calendar.fin' | texte }}
          <input type="date" name="rangeEnd" required [(ngModel)]="rangeEnd" />
        </label>
        @if (rangeError()) {
          <p class="import-issues" role="alert">{{ rangeError() }}</p>
        }
        <div class="form-actions">
          <button class="btn btn-secondary" type="button" (click)="closeRangeEditor()">{{ 'libelle.commun.annuler' | texte }}</button>
          <button class="btn btn-primary" type="submit" [disabled]="!valid(rangeStart) || !valid(rangeEnd)">
            {{ 'libelle.site.mini-calendar.appliquer-le-creneau' | texte }}
          </button>
        </div>
      </form>
    </rjs-modal>
  `,
})
export class MiniCalendarComponent {
  readonly kind = input.required<BoardKind>();
  readonly selectedRange = input<CalendarRange | null>(null);
  readonly rangeChange = output<CalendarRange | null>();
  protected readonly section = computed(() => SECTION[this.kind()]);
  protected readonly currentDay = localToday();
  protected readonly anchor = signal(this.currentDay);
  protected readonly view = signal<CalendarView>('month');
  protected readonly month = computed(() => this.anchor().slice(0, 7));
  protected readonly periodName = computed(() => periodLabel(this.anchor(), this.view()));
  protected readonly previousLabel = computed(() =>
    this.view() === 'month' ? 'Mois précédent' : this.view() === 'year' ? 'Année précédente' : 'Semaine précédente',
  );
  protected readonly nextLabel = computed(() =>
    this.view() === 'month' ? 'Mois suivant' : this.view() === 'year' ? 'Année suivante' : 'Semaine suivante',
  );
  protected readonly days = computed(() => (this.view() === 'week' ? weekDays(this.anchor()) : monthDays(this.month())));
  protected readonly months = computed(() => yearMonths(this.anchor()));
  protected readonly weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  protected readonly rangeEditorOpen = signal(false);
  protected readonly rangeError = signal('');
  protected readonly date = displayDate;
  protected readonly valid = validDate;
  protected rangeStart = this.currentDay;
  protected rangeEnd = this.currentDay;

  protected dayLabel(day: string): string {
    return dateEnClair(day, 'complete');
  }
  protected monthName(month: string): string {
    return monthTitle(month);
  }
  protected move(step: number): void {
    this.anchor.update((day) => shiftPeriod(day, this.view(), step));
  }
  protected reset(): void {
    this.anchor.set(this.currentDay);
  }
  /** Un jour choisi propose un créneau de ce seul jour, que l'utilisateur étend avant de l'appliquer. */
  protected openRangeEditor(day: string): void {
    if (!validDate(day)) return;
    this.rangeStart = day;
    this.rangeEnd = day;
    this.rangeError.set('');
    this.rangeEditorOpen.set(true);
  }
  protected closeRangeEditor(): void {
    this.rangeEditorOpen.set(false);
    this.rangeError.set('');
  }
  protected saveRange(): void {
    if (!validDate(this.rangeStart) || !validDate(this.rangeEnd)) return;
    if (this.rangeEnd < this.rangeStart) {
      this.rangeError.set('La date de fin doit être égale ou postérieure à la date de début.');
      return;
    }
    this.rangeChange.emit({ start: this.rangeStart, end: this.rangeEnd });
    this.closeRangeEditor();
  }
}
