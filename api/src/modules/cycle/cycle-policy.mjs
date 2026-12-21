// Politique temporelle générique des cycles (niveau 2, middleware technique — agnostique du schéma métier Budget).
import { fail } from '../../moteur/m_erreurs.mjs';
import { date, integer } from '../../moteur/m_validation.mjs';
import { today } from './periods.mjs';
import { limiteDeStructure } from '../../moteur/m_reglages/m_seuils.mjs';
import { CODES_LISTES } from '../../../../shared/moteur/m_listes.mjs';
import { ETATS } from '../../../../shared/moteur/m_etats.mjs';

const STATUTS_BILAN = CODES_LISTES['bilans.statut'];

const ANCRAGE = limiteDeStructure('cycle.jourDAncrage');

export function cycleFields(
  { anchorDay, startDate },
  startField = 'cycleStartDate',
) {
  // Limite de structure (montrée dans Réglages) : un jour d'ancrage existe dans tous les mois.
  const day = integer('anchorDay', anchorDay, {
    min: ANCRAGE.min,
    max: ANCRAGE.max,
    nullable: true,
  });
  const start = date(startField, startDate);
  return {
    frequency: ETATS.frequenceCycle.monthly,
    anchorDay: day,
    startDate: day === null ? start : (start ?? today()),
    state: day === null ? ETATS.statutCycle.to_configure : ETATS.statutCycle.active,
  };
}

export function assertCycleChange(
  current,
  next,
  closures,
  field = 'anchorDay',
) {
  if (
    closures.length &&
    (next.anchorDay !== current.anchorDay ||
      next.startDate !== current.startDate)
  ) {
    fail(
      'FORBIDDEN_BY_RULE',
      'Des périodes sont déjà closes : le jour d’ancrage et la date de début sont figés [P].',
      { field },
    );
  }
}

/**
 * Vérifie qu'aucune date de `dates` ne tombe dans une période close (`closures`).
 * `sinceDate` (optionnel) ignore les dates antérieures à une date d'entrée en vigueur ;
 * `subjectLabel` (optionnel) qualifie le refus dans le message d'erreur `PERIOD_CLOSED`.
 */
export function assertOpenDates({
  closures,
  dates,
  sinceDate = null,
  subjectLabel = 'opération refusée',
}) {
  for (const c of closures) {
    const d = dates.find(
      (x) =>
        x >= c.periodStart &&
        x <= c.periodEnd &&
        (!sinceDate || x >= sinceDate),
    );
    if (d) {
      fail(
        'PERIOD_CLOSED',
        `La période ${c.periodLabel} est close : ${subjectLabel} (${d}). Datez-le dans une période ouverte.`,
        { periodKey: c.periodKey, closureId: c.id, date: d },
      );
    }
  }
}

export function assertClosable(period, firstOpen) {
  if (period.status === STATUTS_BILAN.closed)
    fail('UNIQUENESS_VIOLATION', 'Cette période est déjà close.', {
      periodKey: period.key,
      closureId: period.closureId,
    });
  if (period.status !== STATUTS_BILAN.ended)
    fail('FORBIDDEN_BY_RULE', 'Seule une période terminée peut être close.', {
      periodKey: period.key,
      end: period.end,
    });
  if (firstOpen.key !== period.key)
    fail(
      'FORBIDDEN_BY_RULE',
      `Les périodes se clôturent dans l'ordre : clôturer d'abord ${firstOpen.label} [P].`,
      { periodKey: firstOpen.key },
    );
}
