// MOTEUR DE FINANCEMENT F7 — Ce qu'est une enveloppe : son état, d'où vient son argent, et les règles qu'elle suit.
import { f_fieldProblem, f_initialValue } from '../../shared/f_fields.mjs';

/** Somme de montants, en centimes : une liste, ou ce que chaque source apporte. */
export const f_totalOf = (amounts) => Object.values(amounts).reduce((total, cents) => total + cents, 0);

export function f_createRules({ vocabulary, catalog }) {
  const { envelopeStatus, source } = vocabulary.codeOf;
  const ruleFields = catalog.kinds.envelope.details.rules.fields;
  const statusIn = (envelope, group) => vocabulary.is('envelopeStatus', envelope?.status, group);
  const isKnown = (value) => value !== null && value !== undefined;

  const isAbandoned = (envelope) => envelope?.status === envelopeStatus.abandoned || Boolean(envelope?.abandonedAt);
  const isMultiSource = (envelope) => envelope?.fundingSource === source.multiple;

  return {
    isActive: (envelope) => statusIn(envelope, 'active') && !envelope.abandonedAt,
    isAbandoned,
    isReleased: (envelope) => envelope?.status === envelopeStatus.released,
    /** Libérée ou abandonnée : elle n'accepte plus de changement, et peut être reprise. */
    isStopped: (envelope) => statusIn(envelope, 'stopped') || isAbandoned(envelope),
    isClosed: (envelope) => statusIn(envelope, 'finished'),
    /** En régime : un montant et une date d'attribution. */
    inRegime: (envelope) => isKnown(envelope?.amountCents) && isKnown(envelope.allocationDate),
    isMultiSource,
    /** D'où vient son argent ; le cycle quand rien de connu ne le dit. */
    sourceOf: (envelope) => (isMultiSource(envelope) || vocabulary.is('source', envelope?.fundingSource, 'single') ? envelope.fundingSource : source.cycle),
    /** Toutes les règles d'une enveloppe ; celle qu'elle n'a pas garde sa valeur d'origine. Accepte aussi des règles posées à plat sur l'enveloppe. */
    rulesOf(envelope) {
      const given = envelope?.rules ?? envelope ?? {};
      return Object.fromEntries(ruleFields.map((field) => {
        const value = given[field.name];
        return [field.name, isKnown(value) && !f_fieldProblem(field, value, vocabulary) ? value : f_initialValue(field, vocabulary)];
      }));
    },
  };
}
