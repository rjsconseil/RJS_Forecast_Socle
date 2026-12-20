import { texteDuSite } from '../../../core/rjsf-texte/textes';
import type { RegisterLine } from '../../../platform/connexion';
import { shortDate } from '../../../core/format';

/** Avertissement propre à la ligne : une date réelle très antérieure à la date prévue est rarement voulue. */
export function settleDateWarnings(line: RegisterLine, realDate: string): string[] {
  if (!realDate || line.direction !== 'charge') return [];
  const gap = (Date.parse(line.plannedDate) - Date.parse(realDate)) / 86400000;
  return gap > 90 ? [texteDuSite('libelle.bpm.settlement.la-date-reelle-precede-de-plus', { date: shortDate(line.plannedDate) })] : [];
}
