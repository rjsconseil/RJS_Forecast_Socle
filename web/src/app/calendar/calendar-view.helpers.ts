import { inPeriod, type CalendarView } from './calendar-dates';
import type { CalendarData, CalendarEvent, CalendarSourceOffer } from './calendar.models';

export const VIEW_PARAM: Record<CalendarView, string> = { week: 'semaine', month: 'mois', year: 'annee' };
export const PARAM_VIEW: Record<string, CalendarView> = { semaine: 'week', mois: 'month', annee: 'year' };

/** Sources proposées au branchement, rangées par provenance. */
export function groupLibraryByOrigin(
  offers: readonly CalendarSourceOffer[],
): { label: string; sources: CalendarSourceOffer[] }[] {
  const groups = new Map<string, { label: string; sources: CalendarSourceOffer[] }>();
  for (const offer of offers) {
    const key = offer.origin?.calendar ?? '';
    if (!groups.has(key)) groups.set(key, { label: offer.origin ? offer.origin.label : 'Ce calendrier', sources: [] });
    groups.get(key)!.sources.push(offer);
  }
  return [...groups.values()];
}

/** Regroupements présents dans les événements (projets, Budgets…), pour le filtre. */
export function extractEventGroups(events: readonly CalendarEvent[]): { key: string; label: string }[] {
  const out = new Map<string, string>();
  for (const e of events) {
    out.set(e.groupId ?? `__${e.groupLabel ?? ''}`, e.groupLabel ?? 'Sans regroupement');
  }
  return [...out]
    .map(([key, label]) => ({ key, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
}

/** Filtre les repères visibles selon les sources actives, les éléments terminés et le regroupement. */
export function filterCalendarEvents(
  events: readonly CalendarEvent[],
  hidden: ReadonlySet<string>,
  includeDone: boolean,
  group: string,
): CalendarEvent[] {
  return events.filter(
    (e) =>
      !hidden.has(e.element) &&
      (includeDone || !e.done) &&
      (group === 'all' || (e.groupId ?? `__${e.groupLabel ?? ''}`) === group),
  );
}

/** Repères de la période par élément, tous éléments confondus (compteurs de la légende). */
export function countEventsInPeriod(
  events: readonly CalendarEvent[],
  selectedDay: string,
  view: CalendarView,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const e of events) {
    if (inPeriod(e.date, selectedDay, view)) {
      counts.set(e.element, (counts.get(e.element) ?? 0) + 1);
    }
  }
  return counts;
}

/** Jours de la période contenant au moins un événement, triés chronologiquement. */
export function buildPeriodDays(byDay: ReadonlyMap<string, CalendarEvent[]>): { day: string; events: CalendarEvent[] }[] {
  return [...byDay]
    .map(([day, events]) => ({ day, events }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

/** Empreinte des préférences de profil calendrier pour détecter un changement externe. */
export function calendarPreferencesIdentity(profile: string | null | undefined, data: CalendarData): string {
  return JSON.stringify([
    profile,
    data.calendar.id,
    data.parameter?.revision,
    data.interaction,
    data.elements,
    data.display,
    data.preferences,
    (data.formats ?? []).filter((x) => x.own),
  ]);
}
