// Politique temporelle générique des cycles (niveau 2, middleware technique — agnostique du schéma métier Budget).
import { fail } from '../../socle/errors.mjs';
import { date, integer } from '../../socle/validation.mjs';
import { today } from './periods.mjs';
import { limiteDeStructure } from '../../socle/seuils.mjs';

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
    frequency: 'monthly',
    anchorDay: day,
    startDate: day === null ? start : (start ?? today()),
    state: day === null ? 'to_configure' : 'active',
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
  if (period.status === 'closed')
    fail('UNIQUENESS_VIOLATION', 'Cette période est déjà close.', {
      periodKey: period.key,
      closureId: period.closureId,
    });
  if (period.status !== 'ended')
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
