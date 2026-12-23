import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  Injector,
  computed,
  effect,
  forwardRef,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';
import { TextePipe } from '../core/textes';
import { CalendarAgenda } from './calendar-agenda';
import { CalendarAppearance } from './calendar-appearance';
import { CalendarChoices } from './calendar-choices';
import { CalendarView, validDate } from './calendar-dates';
import { ARROW_STEPS, arrowTarget, daySelector, fallbackDaySelector } from './calendar-grid-keys';
import { CalendarHighlights } from './calendar-highlights';
import { MARKER_LABEL } from './calendar-model';
import { CalendarMonthGrid } from './calendar-month-grid';
import { CalendarPeekPanel } from './calendar-peek-panel';
import { CalendarPeriodState } from './calendar-period-state';
import { CALENDAR } from './calendar-personalization';
import { CalendarPlanner } from './calendar-planner';
import { CalendarReading } from './calendar-reading';
import { CalendarSettings } from './calendar-settings';
import { CalendarSettingsPanel } from './calendar-settings-panel';
import { CalendarToolbar } from './calendar-toolbar';
import { calendarPreferencesIdentity } from './calendar-view.helpers';
import { CalendarYearGrid } from './calendar-year-grid';
import { CalendarData, CalendarDisplayChoice, CalendarEvent, CalendarFormat, CalendarPeriod } from './calendar.models';
import { CalendarRelais } from './calendar.relais';

/**
 * Calendrier du module Calendrier, repris du Calendrier 360 de la référence (`calendar.component.ts`) et rendu
 * générique : il présente les éléments et repères d'une configuration, sans connaître leur domaine.
 * Trois vues (Semaine, Mois, Année) ; aperçu d'une journée au survol avec les indicateurs et les entrées de
 * survol paramétrés ; agenda de la période avec mise en évidence ; déplacement d'un repère (glisser-déposer
 * ou « Replanifier ») quand sa configuration nomme une commande. La vue et le jour sont gardés dans l'URL.
 *
 * Le composant assemble : l'état vit dans des classes (`choices`, `period`, `reading`, `peeks`, `planner`…), l'écran
 * dans des composants sans boîte (`calendar-toolbar`, `-agenda`, `-month-grid`, `-year-grid`…) qui le lisent par `CALENDAR`.
 */
@Component({
  selector: 'rjs-calendar',
  imports: [TextePipe, CalendarSettings, CalendarToolbar, CalendarAgenda, CalendarMonthGrid, CalendarYearGrid],
  providers: [CalendarRelais, { provide: CALENDAR, useExisting: forwardRef(() => CalendarComponent) }],
  styleUrl: './calendar.component.host.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './calendar.component.html',
})
export class CalendarComponent {
  readonly data = input<CalendarData | null>(null);
  /** La page hôte porte les commandes du calendrier dans son propre bandeau (ou sa barre d'outils). */
  readonly externalTools = input(false);
  readonly showSourceSummary = input(true);
  readonly presentation = input<'calendar' | 'agenda' | 'sources'>('calendar');
  readonly loading = input(false);
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly feedback = input('');
  /** Présentation resserrée, quand la page hôte porte déjà titre et commandes. */
  readonly compact = input(false);
  readonly periodChange = output<CalendarPeriod>();
  readonly open = output<CalendarEvent>();
  readonly reschedule = output<{ event: CalendarEvent; date: string }>();
  readonly displayedEventsChange = output<CalendarEvent[]>();
  /** Sources branchées choisies par la personne (nul : revenir à celles de la configuration). */
  readonly sourcesChange = output<string[] | null>();
  /** Préférences d'affichage choisies (nul : revenir à celles du calendrier) ; l'espace les enregistre. */
  readonly preferencesChange = output<CalendarDisplayChoice | null>();
  /** Formats créés par la personne, après création, modification ou suppression ; l'espace les enregistre. */
  readonly formatsChange = output<CalendarFormat[]>();

  private readonly relais = inject(CalendarRelais);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly params = this.relais.params;
  protected readonly markerText = MARKER_LABEL;

  /** Mise en évidence des repères : voir calendar-highlights.ts. */
  readonly highlights: CalendarHighlights = new CalendarHighlights((day) => this.reading.eventsOf(day));
  /** Sources, format et indicateurs choisis : voir calendar-choices.ts. */
  readonly choices = new CalendarChoices({
    data: () => this.data(),
    initialGroup: this.relais.initialGroup(),
    syncGroup: (group) => this.relais.syncFilters(group),
    releasePeeks: () => this.peeks.release(),
    saveSources: (ids) => this.sourcesChange.emit(ids),
    savePreferences: (choice) => this.preferencesChange.emit(choice),
    saveFormats: (formats) => this.formatsChange.emit(formats),
  });
  /** Couche de présentation (design et effets) : voir calendar-appearance.ts. */
  readonly appearance = new CalendarAppearance({
    data: () => this.data(),
    preferences: () => this.choices.preferences(),
    allowed: () => this.choices.controlAllowed('appearance'),
    save: (change) => this.choices.save(change),
  });
  /** Vue, jour et période affichés : voir calendar-period-state.ts. */
  readonly period = new CalendarPeriodState({
    initialView: this.relais.initialView(),
    initialDay: this.relais.initialDay(),
    appearance: this.appearance,
    dayLeaving: (day) => this.leaveDay(day),
    viewLeaving: () => this.peeks.reset(),
    syncUrl: (day, view) => this.relais.syncUrl(day, view),
    announce: (period) => this.periodChange.emit(period),
  });
  /** Repères de la période, rangés et traduits pour l'écran : voir calendar-reading.ts. */
  readonly reading: CalendarReading = new CalendarReading({
    data: () => this.data(),
    choices: this.choices,
    period: this.period,
    highlights: this.highlights,
  });
  /** Aperçus d'un jour au survol, au focus ou épinglés : voir calendar-peek-panel.ts. */
  readonly peeks = new CalendarPeekPanel({
    element: this.element,
    highlights: this.highlights,
    hasDay: (day) => this.reading.hasDay(day),
    selectDay: (day) => this.period.selectDay(day),
    closeDelay: () => this.data()?.display.peekCloseDelayMs ?? 260,
    view: () => this.period.view(),
  });
  /** Replanification (saisie et glisser-déposer) : voir calendar-planner.ts. */
  readonly planner = new CalendarPlanner({
    router: this.relais.router,
    route: this.relais.route,
    injector: this.injector,
    element: this.element,
    params: this.params,
    data: () => this.data(),
    busy: () => this.busy(),
    reschedule: (event, date) => this.reschedule.emit({ event, date }),
  });
  /** Volet « Sources et affichage » : voir calendar-settings-panel.ts. */
  readonly settings = new CalendarSettingsPanel({
    injector: this.injector,
    element: this.element,
    fragment: this.relais.fragment,
    data: () => this.data(),
  });
  private initialized = false;
  private preferenceProfile: string | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.appearance.dispose();
      this.peeks.cancelTimers();
    });
    // Première lecture : la vue d'ouverture et les éléments masqués viennent du paramétrage du calendrier.
    effect(() => {
      const data = this.data();
      if (!data || this.initialized) return;
      this.initialized = true;
      untracked(() => {
        this.choices.hideByDefault(data);
        if (!this.period.viewChosen && data.display.view !== this.period.view())
          this.period.setView(data.display.view, { chosen: false });
      });
    });
    effect(() => {
      const data = this.data(),
        profile = this.relais.userId();
      if (!data) return;
      // Les préférences enregistrées (`data.preferences`, `formats` à soi) sont reprises quand elles changent
      // ailleurs (autre onglet, autre appareil) ; un choix fait ici est déjà à l'écran.
      const identity = calendarPreferencesIdentity(profile, data);
      if (this.preferenceProfile === identity) return;
      const previousIdentity = this.preferenceProfile;
      this.preferenceProfile = identity;
      untracked(() => {
        if (previousIdentity !== undefined && data.display.view !== this.period.view())
          this.period.setView(data.display.view, { chosen: false });
        this.choices.restore(data, this.params().get('calGroup') || 'all');
      });
    });
    effect(() => {
      this.displayedEventsChange.emit(this.choices.events());
    });
    effect(() => {
      const params = this.params();
      untracked(() => this.choices.group.set(params.get('calGroup') || 'all'));
    });
    // Un lien vers un autre jour (`?jour=`) déplace la période affichée.
    effect(() => {
      const requested = this.params().get('jour');
      if (requested && validDate(requested) && requested !== untracked(this.period.selectedDay))
        untracked(() => this.period.followLink(requested));
    });
    queueMicrotask(() => this.period.announce());
  }

  // ---------- commandes de la page hôte ----------
  /** État unique des commandes : le bandeau et la grille lisent les mêmes signaux. */
  readonly toolbarState = computed(() => ({
    day: this.period.selectedDay(),
    view: this.period.view(),
    period: this.period.name(),
    previous: this.period.previousLabel(),
    next: this.period.nextLabel(),
    groups: this.choices.groups(),
    group: this.choices.group(),
    includeDone: this.choices.includeDone(),
    sourceSummary: {
      visible: this.choices.visibleSourceCount(),
      total: this.choices.elements().length,
      events: this.reading.periodEvents().length,
    },
  }));
  readonly settingsOpen = this.settings.open.asReadonly();
  readonly settingsAvailable = this.settings.available;
  toggleSettings(open?: boolean) { this.settings.toggle(open); }
  goToday() { this.period.goToday(); }
  selectDay(day: string) { this.period.selectDay(day); }
  movePeriod(step: number) { this.period.move(step); }
  setView(view: CalendarView) { this.period.setView(view); }
  selectGroup(group: string) { this.choices.selectGroup(group); }
  setIncludeDone(includeDone: boolean) { this.choices.setIncludeDone(includeDone); }
  /** La saisie quitte le parcours après la réussite, ou sur annulation explicite. */
  finishPlan() { this.planner.finish(); }

  /** Retrouve dans la grille et dans l’agenda le repère choisi depuis le bandeau fixe. */
  focusEvent(event: CalendarEvent) {
    if (!this.choices.events().some((item) => item.key === event.key)) return;
    this.period.selectDay(event.date);
    this.highlights.only(event.key);
    setTimeout(() => {
      const entry = Array.from(this.element.querySelectorAll<HTMLElement>('.calendar-agenda-item'))
        .find((item) => item.dataset['eventKey'] === event.key);
      entry?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      entry?.querySelector<HTMLButtonElement>('.calendar-agenda-select')?.focus({ preventScroll: true });
    });
  }

  // ---------- grille : souris, défilement et clavier ----------
  /** Un aperçu épinglé hors de la nouvelle période se referme. */
  private leaveDay(day: string) {
    const view = this.period.view();
    if (view === 'month' && day.slice(0, 7) !== this.period.month()) this.peeks.month.pinnedMonthDay.set(null);
    if (view === 'year' && day.slice(0, 4) !== this.period.selectedDay().slice(0, 4)) this.peeks.year.pinnedYearDay.set(null);
    this.highlights.hover(null);
  }
  @HostListener('window:scroll')
  @HostListener('window:resize')
  protected repositionPeeks() {
    this.peeks.reposition();
  }
  @HostListener('window:pointermove', ['$event'])
  protected trackPointer(event: PointerEvent) {
    this.peeks.trackPointer(event);
  }
  protected focusCalendarGrid() {
    const target =
      this.element.querySelector<HTMLElement>(daySelector(this.period.view(), this.period.selectedDay())) ??
      this.element.querySelector<HTMLElement>(fallbackDaySelector(this.period.view()));
    (target ?? this.element.querySelector<HTMLElement>('.calendar-month-wrap'))?.focus();
  }
  onDayKeydown(event: KeyboardEvent, day: string) {
    if (event.key === 'Escape') {
      this.peeks.release();
      event.preventDefault();
      return;
    }
    if (!ARROW_STEPS[event.key]) return;
    event.preventDefault();
    const next = arrowTarget(event.key, day, this.period.view(), () => this.reading.eventDays());
    if (!next) return;
    this.period.selectDay(next);
    requestAnimationFrame(() => this.element.querySelector<HTMLElement>(daySelector(this.period.view(), next))?.focus());
  }
}
