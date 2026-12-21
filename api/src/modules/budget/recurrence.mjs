// Récurrences [P] : délègue intégralement les calculs de dates, cadences et occurrences au moteur M6 (`shared/moteur/m_temps.mjs`).
import { CADENCES, CADENCE_LABEL, PER_YEAR, monthlyAverageCents } from '../cycle/api.mjs';
import {
  m_cleOccurrence as occurrenceKey,
  m_datesOccurrences,
  m_estOccurrence as isOccurrence,
  m_niemeDate,
  m_parserCleOccurrence as parseOccurrenceKey,
} from '../../../../shared/moteur/m_temps.mjs';

export { CADENCES, CADENCE_LABEL, PER_YEAR, monthlyAverageCents, occurrenceKey, parseOccurrenceKey, isOccurrence };

/** n-ième occurrence (n >= 0). */
export const nthOccurrence = (rec, n) => m_niemeDate(rec.firstDate, rec.cadence, n);

/** Dates des occurrences comprises dans `[from, to]` (bornes incluses), en respectant `endDate`. */
export const occurrenceDates = (rec, from, to) =>
  m_datesOccurrences({ first: rec.firstDate, last: rec.endDate ?? null, cadence: rec.cadence }, from, to);
