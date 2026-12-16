// Libellés et tons de la fiche projet : fonctions pures, sans état de page.
import type { BpmTaskCard, ProjectChargeLine } from '../data/bpm-projects.models';
import { texteDuSite } from '../../../core/rjsf-texte/textes';

const today = () => new Date().toISOString().slice(0, 10);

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
  return c.plannedDate <= today() ? c.plannedDate : today();
}
