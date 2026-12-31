// Enveloppes partagées : le financement de ce qu'un groupe paie à plusieurs (un projet de foyer, d'association). Le moteur de
// Financement les tient (`envelopes.openShared`) ; ce relais les présente avec les mots des partages de Budget et de Patrimoine
// (`ouvrir`, `ajuster`, `doter`, `etaler`…), pour qu'une application compose les trois de la même façon. Les comportements (plusieurs
// demandes à la fois, départ à 0 €, montants rendus à l'arrêt, étalement multi-cycles…) viennent de son profil `financement.*`,
// reçu par l'enveloppe à son ouverture.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { limiteDeStructure } from '../../../../m_moteur/api/m_settings/m_thresholds.mjs';
import { integer, money, text } from '../../../../m_moteur/api/m_validation.mjs';

const PERIODES_ETALEMENT = limiteDeStructure('objectif.periodesSurplus');

export const ouvrirFinancementPartage = (enveloppes, { dotationParPeriode }) => ({ targetType }) => {
  let ouvert = null;
  const p = () => (ouvert ??= enveloppes().openShared({ targetType }));

  /** Valide et applique un plan d'étalement sur une enveloppe partagée (ou le supprime avec `null`). */
  function etaler(tx, id, spreadInput) {
    const env = tx.draft.envelopes?.[id];
    if (!env) fail('NOT_FOUND', 'Enveloppe introuvable.', { id });
    if (spreadInput === null) {
      return enveloppes().patchEnvelope(tx, id, {
        provisionPeriods: null, provisionPerPeriodCents: null, provisionStartKey: null, provisionedCents: null,
      }, { shared: true });
    }
    if (typeof spreadInput !== 'object' || Array.isArray(spreadInput)) {
      fail('VALIDATION', 'Le plan d’étalement doit indiquer un nombre de cycles.', { field: 'etalement' });
    }
    if (!(env.amountCents > 0)) {
      fail('FORBIDDEN_BY_RULE', 'Attribue d’abord un montant positif à l’enveloppe avant de l’étaler.', { field: 'etalement' });
    }
    const periods = integer('etalement.periodes', spreadInput.periods, { min: PERIODES_ETALEMENT.min, max: PERIODES_ETALEMENT.max });
    const perPeriodCents = spreadInput.perPeriod !== undefined && spreadInput.perPeriod !== null
      ? money('etalement.parPeriode', spreadInput.perPeriod, { positive: true })
      : dotationParPeriode(env.amountCents, periods);
    const startKey = spreadInput.startKey !== undefined
      ? (spreadInput.startKey ? text('etalement.debut', spreadInput.startKey, { max: 32 }) : null)
      : (env.provisionStartKey ?? null);
    return enveloppes().patchEnvelope(tx, id, {
      provisionPeriods: periods,
      provisionPerPeriodCents: perPeriodCents,
      provisionStartKey: startKey,
      provisionedCents: env.provisionedCents ?? 0,
    }, { shared: true });
  }

  return Object.freeze({
    /** Ouvre une enveloppe ; `sources` : ce que chacune apporte, en euros ; `spread` : étalement multi-cycles optionnel. */
    ouvrir: (tx, entree) => {
      const env = p().open(tx, entree);
      if (entree?.spread !== undefined && entree.spread !== null) etaler(tx, env.id, entree.spread);
      return env;
    },
    /** Change ce qu'apportent les sources données ; les autres gardent leur montant. Recalcule la dotation si étalée. */
    ajuster: (tx, id, sources) => {
      const updated = p().adjust(tx, id, sources);
      if (updated?.provisionPeriods && updated.amountCents > 0) {
        const nextPerPeriod = dotationParPeriode(updated.amountCents, updated.provisionPeriods);
        if (nextPerPeriod !== updated.provisionPerPeriodCents) {
          enveloppes().patchEnvelope(tx, id, { provisionPerPeriodCents: nextPerPeriod }, { shared: true });
        }
      }
      return updated;
    },
    /** Configure, modifie ou supprime (`null`) l'étalement multi-cycles d'une enveloppe partagée. */
    etaler,
    /** Ajoute une somme, en centimes, à ce qu'apporte une source. */
    doter: (tx, id, source, cents) => p().endow(tx, id, source, cents),
    /** Suit la vie de ce qu'elle finance : `active`, `released` (fini) ou `abandoned`. */
    statuer: (tx, id, status) => p().setStatus(tx, id, status),
    /** Demande un dépassement au nom d'un membre du groupe ; `accorder` : accordé dans le même geste par la même personne. */
    demander: (tx, id, { cents, motif, demandeurId, requesterType = null, requesterId = null, accorder = false }) => p().requestOverrun(tx, id, {
      amountCents: cents, note: motif, requestedBy: demandeurId, requesterType, requesterId, approve: accorder,
    }),
    /** Accorde ou refuse une demande en attente, avec la réponse de la personne qui décide. */
    decider: (tx, id, { accorder, decideurId, reponse = null }) => p().decideOverrun(tx, id, { approve: accorder, decidedBy: decideurId, note: reponse }),
    depassement: (etat, userId, id) => p().overrun(etat, userId, id),
    depassements: (etat, id) => p().overruns(etat, id),
    enAttente: (depassement) => p().isPending(depassement),
    /** Ce que chaque source apporte à l'enveloppe, en centimes. */
    apports: (etat, id) => p().sources(etat, id),
  });
};
