// Calendrier : lecture des repères de la période affichée. Rangement par jour, compteurs, et ce que chaque repère ou
// chaque journée montre à l'écran (élément, couleur, montant, bilan). Rien ici ne change l'état du calendrier.
import { computed } from '@angular/core';
import { dateEnClair } from '../core/format';
import type { CalendarChoices } from './calendar-choices';
import { inPeriod, monthTitle } from './calendar-dates';
import { dayMostlyDone, dayNeedsAttention, dayNetAmount, dominantElement } from './calendar-day-summary';
import type { CalendarHighlights } from './calendar-highlights';
import { DayStat, MARKER_SYMBOL, dayStats, detailRows, formatAmount, groupByDay, toneColor } from './calendar-model';
import type { CalendarPeriodState } from './calendar-period-state';
import { CalendarData, CalendarElement, CalendarEvent, CalendarIndicatorKey } from './calendar.models';
import { buildPeriodDays, countEventsInPeriod } from './calendar-view.helpers';

/** Ce que la lecture reçoit du composant. */
export interface ReadingHost {
  data(): CalendarData | null;
  choices: CalendarChoices;
  period: CalendarPeriodState;
  highlights: CalendarHighlights;
}

export class CalendarReading {
  private readonly elementsById = computed(() => new Map(this.host.choices.elements().map((el) => [el.id, el])));
  readonly periodEvents = computed(() =>
    this.host.choices.events().filter((e) => inPeriod(e.date, this.host.period.selectedDay(), this.host.period.view())));
  private readonly byDay = computed(() => groupByDay(this.periodEvents()));
  readonly periodDays = computed(() => buildPeriodDays(this.byDay()));
  /** Repères de la période par élément, tous éléments confondus (compteurs de la légende). */
  private readonly periodCounts = computed(() =>
    countEventsInPeriod(this.host.data()?.events ?? [], this.host.period.selectedDay(), this.host.period.view()));
  readonly perPeek = computed(() => this.host.data()?.display.perPeek ?? 4);
  readonly reschedulingAvailable = computed(() => this.host.choices.elements().some((el) => el.reschedulable));
  readonly gridHint = computed(() =>
    this.reschedulingAvailable()
      ? 'Déplacez un repère pour replanifier sa date.'
      : 'Survolez un jour pour lire ses repères.',
  );

  constructor(private readonly host: ReadingHost) {}

  // ---------- journées ----------
  hasDay(day: string) {
    return this.byDay().has(day);
  }
  eventDays() {
    return this.byDay().keys();
  }
  eventsOf(day: string): CalendarEvent[] {
    return this.byDay().get(day) ?? [];
  }
  countInPeriod(elementId: string) {
    return this.periodCounts().get(elementId) ?? 0;
  }
  date(day: string) {
    return dateEnClair(day, 'jourMoisAnnee');
  }
  monthName(month: string) {
    return monthTitle(month);
  }
  statsOf(events: CalendarEvent[]): DayStat[] {
    return dayStats(events, this.host.choices.elements(), this.host.choices.indicators());
  }
  statRows(events: CalendarEvent[], stat: CalendarIndicatorKey) {
    return detailRows(events, this.host.choices.elements(), stat);
  }
  statLabel(stat: CalendarIndicatorKey) {
    return this.host.choices.indicators().find((i) => i.key === stat)?.label ?? stat;
  }
  /** Total signé des flux du jour (montants avec un sens), affiché dans la case. */
  dayAmount(events: CalendarEvent[]) {
    return this.host.choices.showField('total') ? dayNetAmount(events) : null;
  }
  readonly hasAttention = dayNeedsAttention;
  readonly hasProgress = dayMostlyDone;
  /** Couleur dominante d'une journée (vue annuelle) : celle de l'élément le plus présent. */
  dominantTone(events: CalendarEvent[]) {
    const top = dominantElement(events);
    return this.tone(top ? this.elementsById().get(top)?.tone : undefined);
  }
  yearDayLabel(day: string, count: number) {
    const highlighted = this.host.highlights.countIn(day);
    return `Voir les repères du ${this.date(day)} · ${count} ${count === 1 ? 'repère' : 'repères'}${highlighted ? ` · ${highlighted} mis en évidence` : ''}`;
  }

  // ---------- repères ----------
  element(event: CalendarEvent): CalendarElement | undefined {
    return this.elementsById().get(event.element);
  }
  marker(event: CalendarEvent) {
    return this.element(event)?.marker ?? 'point';
  }
  symbol(event: CalendarEvent) {
    return MARKER_SYMBOL[this.marker(event)];
  }
  tone(name: string | undefined) {
    return toneColor(name);
  }
  amount(event: CalendarEvent) {
    return event.amountCents === null ? '' : formatAmount(event.amountCents, event.direction);
  }
}
