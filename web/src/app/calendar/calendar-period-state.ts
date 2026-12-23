// Calendrier : la période affichée. Vue (semaine, mois, année), jour choisi, bornes et libellés, et les gestes qui
// en changent. Un changement de période passe par le fondu de l'effet choisi, puis s'annonce à la page hôte.
import { computed, signal } from '@angular/core';
import { dateEnClair } from '../core/format';
import type { CalendarAppearance } from './calendar-appearance';
import {
  CalendarView,
  gridWindow,
  localToday,
  monthDays,
  periodBounds,
  periodLabel,
  shiftPeriod,
  validDate,
  weekDays,
  yearMonths,
} from './calendar-dates';
import { CalendarPeriod } from './calendar.models';

const PREVIOUS: Record<CalendarView, string> = { month: 'Mois précédent', year: 'Année précédente', week: 'Semaine précédente' };
const NEXT: Record<CalendarView, string> = { month: 'Mois suivant', year: 'Année suivante', week: 'Semaine suivante' };

/** Ce que la période lit du composant et lui rend. */
export interface PeriodHost {
  initialView: CalendarView | null;
  initialDay: string | null;
  appearance: CalendarAppearance;
  /** Le jour va changer (l'ancien est encore affiché) : aperçus et survol se règlent dessus. */
  dayLeaving(day: string): void;
  viewLeaving(): void;
  syncUrl(day: string, view: CalendarView): void;
  announce(period: CalendarPeriod): void;
}

export class CalendarPeriodState {
  readonly today = localToday();
  readonly view = signal<CalendarView>('month');
  readonly selectedDay = signal(this.today);
  /** Vue choisie par la personne (URL ou bouton) : la vue d'ouverture paramétrée ne s'applique plus. */
  viewChosen = false;

  readonly month = computed(() => this.selectedDay().slice(0, 7));
  /** Bornes de la période affichée (jour, semaine, mois ou année). */
  readonly range = computed(() => periodBounds(this.selectedDay(), this.view()));
  readonly name = computed(() => periodLabel(this.selectedDay(), this.view()));
  readonly monthButtonLabel = computed(() => dateEnClair(this.month(), 'moisCourtAnnee'));
  readonly previousLabel = computed(() => PREVIOUS[this.view()]);
  readonly nextLabel = computed(() => NEXT[this.view()]);
  /** Cases de la grille (semaine ou mois), et mois de la vue annuelle. */
  readonly days = computed(() => (this.view() === 'week' ? weekDays(this.selectedDay()) : monthDays(this.month())));
  readonly months = computed(() => yearMonths(this.selectedDay()));

  constructor(private readonly host: PeriodHost) {
    this.viewChosen = host.initialView !== null;
    if (host.initialView) this.view.set(host.initialView);
    if (validDate(host.initialDay)) this.selectedDay.set(host.initialDay);
  }

  selectDay(day: string) {
    if (!validDate(day)) return;
    const now = gridWindow(this.selectedDay(), this.view());
    const next = gridWindow(day, this.view());
    if ((now.start !== next.start || now.end !== next.end) && this.host.appearance.periodFadeMs()) {
      this.host.appearance.fadePeriod(() => this.applyDay(day));
      return;
    }
    this.applyDay(day);
  }
  private applyDay(day: string) {
    const before = gridWindow(this.selectedDay(), this.view());
    this.host.dayLeaving(day);
    this.selectedDay.set(day);
    const after = gridWindow(day, this.view());
    if (after.start !== before.start || after.end !== before.end) this.announce();
    this.host.syncUrl(day, this.view());
  }
  /** Un lien vers un autre jour déplace la période, sans réécrire l'adresse. */
  followLink(day: string) {
    this.selectedDay.set(day);
    this.announce();
  }
  goToday() {
    this.selectDay(this.today);
  }
  move(step: number) {
    this.selectDay(shiftPeriod(this.selectedDay(), this.view(), step));
  }
  chooseMonth(month: string) {
    if (validDate(month + '-01')) {
      this.setView('month');
      this.selectDay(month + '-01');
    }
  }
  setView(view: CalendarView, { chosen = true } = {}) {
    if (chosen && view !== this.view() && this.host.appearance.periodFadeMs()) {
      this.host.appearance.fadePeriod(() => this.applyView(view, chosen));
      return;
    }
    this.applyView(view, chosen);
  }
  private applyView(view: CalendarView, chosen: boolean) {
    if (chosen) this.viewChosen = true;
    this.host.viewLeaving();
    this.view.set(view);
    this.announce();
    if (chosen) this.host.syncUrl(this.selectedDay(), view);
  }
  announce() {
    const day = this.selectedDay();
    const view = this.view();
    const { start, end } = gridWindow(day, view);
    this.host.announce({ day, view, from: start, to: end });
  }
}
