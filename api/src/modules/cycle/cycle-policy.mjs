// Politique temporelle générique des cycles (niveau 2, middleware technique — agnostique du schéma métier Budget).
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { date, integer, oneOf } from '../../../../m_moteur/api/m_validation.mjs';
import { today } from './periods.mjs';
import { limiteDeStructure } from '../../../../m_moteur/api/m_settings/m_thresholds.mjs';
import { CODES_LISTES } from '../../../../shared/produit/listes.mjs';
import { ETATS, codesDe } from '../../../../shared/produit/etats.mjs';

const STATUTS_BILAN = CODES_LISTES['bilans.statut'];
const FREQUENCES_CYCLE = codesDe('frequenceCycle');

const ANCRAGE = limiteDeStructure('cycle.jourDAncrage');

export function cycleFields(
  { anchorDay, startDate, frequency },
  startField = 'cycleStartDate',
  { defaultFrequency = ETATS.frequenceCycle.monthly } = {},
) {
  // Limite de structure (montrée dans Réglages) : un jour d'ancrage existe dans tous les mois.
  const day = integer('anchorDay', anchorDay, {
    min: ANCRAGE.min,
    max: ANCRAGE.max,
    nullable: true,
  });
  const start = date(startField, startDate);
  const freq = frequency === undefined || frequency === null || frequency === ''
    ? defaultFrequency
    : oneOf('frequency', frequency, FREQUENCES_CYCLE, defaultFrequency);
  return {
    frequency: freq,
    anchorDay: day,
    startDate: day === null ? start : (start ?? today()),
    state: day === null ? ETATS.statutCycle.to_configure : ETATS.statutCycle.active,
  };
}

/** Le cadre d'un cycle ne change plus dès qu'une de ses périodes est close ; une application peut dire ce refus avec ses mots. */
export function assertCycleChange(
  current,
  next,
  closures,
  field = 'anchorDay',
  message = 'Des périodes sont déjà closes : le jour d’ancrage, la cadence et la date de début sont figés [P].',
) {
  if (
    closures.length &&
    (next.anchorDay !== current.anchorDay ||
      next.startDate !== current.startDate ||
      (next.frequency ?? ETATS.frequenceCycle.monthly) !== (current.frequency ?? ETATS.frequenceCycle.monthly))
  ) {
    fail('FORBIDDEN_BY_RULE', message, { field });
  }
}

/** La clôture dont la période contient ce jour, ou `null` : plus rien ne s'écrit dans une période close. */
export const periodeClose = (closures, jour) => closures.find((c) => jour >= c.periodStart && jour <= c.periodEnd) ?? null;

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
    const d = dates.find((x) => periodeClose([c], x) && (!sinceDate || x >= sinceDate));
    if (d) {
      fail(
        'PERIOD_CLOSED',
        `La période ${c.periodLabel} est close : ${subjectLabel} (${d}). Datez-le dans une période ouverte.`,
        { periodKey: c.periodKey, closureId: c.id, date: d },
      );
    }
  }
}

/** Ce que dit un refus de clôture ; une application peut le dire avec ses mots. */
const REFUS_DE_CLOTURE = Object.freeze({
  close: (period) => fail('UNIQUENESS_VIOLATION', 'Cette période est déjà close.', { periodKey: period.key, closureId: period.closureId }),
  enCours: (period) => fail('FORBIDDEN_BY_RULE', 'Seule une période terminée peut être close.', { periodKey: period.key, end: period.end }),
  avant: (_period, firstOpen) => fail('FORBIDDEN_BY_RULE', `Les périodes se clôturent dans l'ordre : clôturer d'abord ${firstOpen.label} [P].`, { periodKey: firstOpen.key }),
});

/** Une période se clôture une seule fois, une fois terminée, et après toutes celles qui la précèdent. */
export function assertClosable(period, firstOpen, refus = REFUS_DE_CLOTURE) {
  if (period.status === STATUTS_BILAN.closed) refus.close(period);
  if (period.status !== STATUTS_BILAN.ended) refus.enCours(period);
  if (firstOpen.key !== period.key) refus.avant(period, firstOpen);
}

/** Le montant que la personne a confirmé est encore celui que la base calcule ; sinon `perime` refuse et rien ne s'écrit. */
export function exigerRelecture(confirme, calcule, perime) {
  if (confirme !== undefined && confirme !== calcule) perime();
}
