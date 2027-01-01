// Libellés et tons de la fiche projet : fonctions pures, sans état de page.
import type { BpmTaskCard, ProjectChargeLine } from '../tampon';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { localToday } from '../../../calendar/calendar-dates';

export function timeTone(t: BpmTaskCard) {
  const p = t.budget?.timeConsumptionPercent;
  return p === null || p === undefined
    ? 'unknown'
    : p >= 100
      ? 'green'
      : p >= 50
        ? 'yellow'
        : 'blue';
}

export function chargeState(c: ProjectChargeLine) {
  if (c.refund)
    return c.validated
      ? c.fundingSource === 'patrimoine' ? texteDuSite('libelle.bpm.project-labels.entree-recue-patrimoine') : texteDuSite('libelle.bpm.project-labels.entree-recue-cycle')
      : c.settled
        ? texteDuSite('libelle.bpm.project-labels.entree-recue-historique-du-projet')
        : texteDuSite('libelle.bpm.project-labels.entree-attendue');
  if (c.validated) return c.fundingSource === 'patrimoine' ? 'Réglée · patrimoine' : 'Réglée · cycle';
  if (c.beforeAllocation) return 'Réglée · avant l’enveloppe';
  if (c.settled) return texteDuSite('libelle.bpm.project-labels.reglee-hors-budget-de-vie');
  return c.kind === 'occurrence' ? 'Échéance à régler' : 'À régler';
}

export function defaultDate(c: ProjectChargeLine) {
  const today = localToday();
  return c.plannedDate <= today ? c.plannedDate : today;
}
