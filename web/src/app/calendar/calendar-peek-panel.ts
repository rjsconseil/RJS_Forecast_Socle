// Calendrier : les aperçus d'un jour vus d'ensemble. Réunit celui de la grille (mois, semaine) et celui de l'année
// (calendar-peeks.ts), ouvre le détail d'un indicateur à côté, et referme ou replace le tout quand l'écran bouge.
import { signal } from '@angular/core';
import type { CalendarView } from './calendar-dates';
import { peekDetailsPlacement } from './calendar-grid-keys';
import type { CalendarHighlights } from './calendar-highlights';
import { MonthPeek, PeekHost, YearPeek } from './calendar-peeks';
import { CalendarEvent, CalendarIndicatorKey } from './calendar.models';

/** Ce que les aperçus lisent du composant. */
export interface PeekPanelHost {
  readonly element: HTMLElement;
  readonly highlights: CalendarHighlights;
  hasDay(day: string): boolean;
  selectDay(day: string): void;
  closeDelay(): number;
  view(): CalendarView;
}

export class CalendarPeekPanel {
  private readonly pointer: PeekHost['pointer'] = { at: null };
  readonly month: MonthPeek;
  readonly year: YearPeek;
  /** Indicateur dont le détail est ouvert, et le jour concerné. */
  readonly activeDay = signal<string | null>(null);
  readonly activeStat = signal<CalendarIndicatorKey | null>(null);
  readonly detailsPosition = signal({ left: 0, top: 0, maxHeight: 0 });

  constructor(private readonly host: PeekPanelHost) {
    const shared: PeekHost = {
      hasDay: (day) => host.hasDay(day),
      selectDay: (day) => host.selectDay(day),
      closeDelay: () => host.closeDelay(),
      view: () => host.view(),
      closeDetails: () => this.closeDetails(),
      pointer: this.pointer,
    };
    this.month = new MonthPeek(shared);
    this.year = new YearPeek(shared);
  }

  trackPointer(event: PointerEvent) {
    this.pointer.at = { x: event.clientX, y: event.clientY };
  }
  isPinned(day: string, year: boolean) {
    return (year ? this.year.pinnedYearDay() : this.month.pinnedMonthDay()) === day;
  }
  /** Met un repère en évidence depuis un aperçu : l'aperçu reste ouvert tant que le repère l'est. */
  toggleHighlight(event: CalendarEvent, click: MouseEvent, year: boolean) {
    const wasPinned = this.host.highlights.isPinned(event.key);
    this.host.highlights.toggle(event.key);
    if (year) {
      this.year.pinnedYearDay.set(wasPinned && this.year.pinnedYearDay() === event.date ? null : event.date);
      return;
    }
    const target = click.currentTarget;
    const day = target instanceof Element ? target.closest<HTMLElement>('.calendar-day') : null;
    if (!wasPinned && day) this.month.setGridDayPin(event.date, day);
    else if (wasPinned && this.month.pinnedMonthDay() === event.date) {
      this.month.pinnedMonthDay.set(null);
      this.month.expandedDay.set(null);
    }
  }
  toggleExpansion(day: string, year: boolean) {
    if (year) this.year.cancelYearPeekClose();
    const expanded = year ? this.year.expandedYearPeekDay : this.month.expandedDay;
    expanded.update((current) => (current === day ? null : day));
  }

  // ---------- détail d'un indicateur ----------
  openDetails(event: Event, day: string, stat: CalendarIndicatorKey) {
    const target = event.currentTarget;
    if (!(target instanceof HTMLElement)) return;
    const peek = target.closest('.calendar-day-peek');
    if (!(peek instanceof HTMLElement)) return;
    // La fenêtre suit l'échelle du texte : sa largeur réelle sert au placement, pour ne pas mordre sur l'aperçu.
    const scale = Number.parseFloat(getComputedStyle(peek).getPropertyValue('--text-scale')) || 1;
    this.detailsPosition.set(
      peekDetailsPlacement(peek.getBoundingClientRect(), scale, { width: window.innerWidth, height: window.innerHeight }),
    );
    this.activeDay.set(day);
    this.activeStat.set(stat);
  }
  closeDetails() {
    this.activeDay.set(null);
    this.activeStat.set(null);
  }

  // ---------- fermeture et placement ----------
  /** Défilement ou nouvelle taille de fenêtre : l'aperçu ouvert suit son jour. */
  reposition() {
    this.closeDetails();
    const day = this.month.visibleMonthDay();
    if (day) {
      const target = this.host.element.querySelector<HTMLElement>(`.calendar-grid .calendar-day[data-day="${day}"]`);
      if (target) this.month.positionMonthPeek(target, this.month.monthPeekSide);
    }
    const yearDay = this.year.visibleYearDay();
    if (yearDay) {
      const target = this.host.element.querySelector<HTMLElement>(`.calendar-year-day[data-day="${yearDay}"]`);
      if (target) this.year.setYearPeekPosition(target);
    }
  }
  release() {
    this.month.pinnedMonthDay.set(null);
    this.year.pinnedYearDay.set(null);
    this.month.expandedDay.set(null);
    this.year.expandedYearPeekDay.set(null);
    this.month.hoveredMonthDay.set(null);
    this.year.hoveredYearDay.set(null);
    this.month.focusedMonthDay.set(null);
    this.year.focusedYearDay.set(null);
    this.closeDetails();
  }
  cancelTimers() {
    this.year.cancelYearPeekClose();
    this.month.cancelMonthPeekClose();
  }
  /** Changement de vue : plus d'aperçu ni de geste en cours. */
  reset() {
    this.release();
    this.cancelTimers();
    this.month.resetGesture();
    this.year.resetGesture();
  }
}
