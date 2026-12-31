// Récurrences [P] : délègue intégralement les calculs de dates, cadences et occurrences au moteur M6 (`m_moteur/shared/m_time.mjs`).
import { CADENCES, CADENCE_LABEL, PER_YEAR, monthlyAverageCents } from '../cycle/api.mjs';
import {
  m_occurrenceKey as occurrenceKey,
  m_occurrenceDates,
  m_isOccurrence as isOccurrence,
  m_nthDate,
  m_parseOccurrenceKey as parseOccurrenceKey,
} from '../../../../m_moteur/shared/m_time.mjs';

export { CADENCES, CADENCE_LABEL, PER_YEAR, monthlyAverageCents, occurrenceKey, parseOccurrenceKey, isOccurrence };

/** n-ième occurrence (n >= 0). */
export const nthOccurrence = (rec, n) => m_nthDate(rec.firstDate, rec.cadence, n);

/** Dates des occurrences comprises dans `[from, to]` (bornes incluses), en respectant `endDate`. */
export const occurrenceDates = (rec, from, to) =>
  m_occurrenceDates({ first: rec.firstDate, last: rec.endDate ?? null, cadence: rec.cadence }, from, to);
