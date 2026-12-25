// MOTEUR DE FINANCEMENT F7 — Enveloppes partagées : le financement de ce qu'un groupe paie à plusieurs (un foyer, une association), dans les
// mêmes tables et avec les mêmes règles que les autres, mais hors de portée des gestes personnels.
//
// Une application ouvre ce partage une fois, avec le type de ce qu'elle finance, puis compose chaque geste dans sa propre écriture (`tx`) :
// ses droits, ses messages et le lien vers son objet restent chez elle.
import { f_totalOf } from './f_rules.mjs';

/** @param {{ registry: any, objects: any, time: any, targets: any, builders: any, organs: any }} parts */
export function f_createShared({ registry: { codes }, objects, time, targets, builders, organs }) {
  const { envelopeStatus, overrunStatus, overrunReason } = codes;
  const { viewOf, userOf } = objects;

  return function openShared({ targetType }) {
    const type = targets.checkType(targetType);
    const envelopeOf = (tx, id, options) => builders.ownedEnvelope(viewOf(tx), id, userOf(tx), { ...options, shared: true });
    const overrun = (view, userId, id) => objects.owned(view, 'envelopeOverrun', id, userId, { shared: true });
    const setSources = (tx, id, sources) => builders.patchEnvelope(tx, id, { sources, amountCents: f_totalOf(sources) }, { shared: true });

    return Object.freeze({
      /** Ouvre une enveloppe ; `sources` : ce que chacune apporte, dans l'unité monétaire. */
      open: (tx, { sources }) => builders.buildEnvelope(tx, { targetType: type, sources }, { shared: true }),

      /** Change ce qu'apportent les sources données ; les autres gardent leur montant. */
      adjust(tx, id, given) {
        const envelope = envelopeOf(tx, id);
        const sources = builders.readSources(given, envelope.sources);
        return builders.sameSources(sources, envelope.sources) ? envelope : setSources(tx, id, sources);
      },

      /** Ajoute une somme, en centimes, à ce qu'apporte une source. */
      endow(tx, id, source, cents) {
        const { sources } = envelopeOf(tx, id);
        return setSources(tx, id, { ...sources, [source]: f_totalOf([sources?.[source] ?? 0, cents]) });
      },

      /** Suit la vie de ce que l'enveloppe finance. Ses montants restent écrits pour une reprise. */
      setStatus(tx, id, status) {
        const envelope = envelopeOf(tx, id, { allowInactive: true });
        if (envelope.status === status) return envelope;
        return objects.update(tx, envelope, { status, abandonedAt: status === envelopeStatus.abandoned ? time.today() : null });
      },

      /** Demande un dépassement au nom d'un membre du groupe ; `approve` : accordé dans le même geste par la même personne. */
      requestOverrun: (tx, id, { amountCents, note = null, requestedBy, requesterType = null, requesterId = null, approve = false }) => organs.decisions.buildOverrun(
        tx, envelopeOf(tx, id, { allowInactive: true }), { requesterType, requesterId, reason: overrunReason.envelope, amountCents, note, approve, requestedBy },
      ),

      /** Accorde ou refuse une demande en attente, avec la réponse de la personne qui décide. */
      decideOverrun(tx, id, { approve, decidedBy, note = null }) {
        const asked = overrun(viewOf(tx), userOf(tx), id);
        const envelope = envelopeOf(tx, asked.envelopeId, { allowInactive: true });
        const decision = approve ? organs.decisions.approvalPatch(viewOf(tx), userOf(tx), envelope) : { status: overrunStatus.refused, decidedAt: time.today() };
        return objects.update(tx, asked, { ...decision, decidedBy, decisionNote: note });
      },

      overrun,
      overruns: (view, id) => objects.by(view, 'envelopeOverrun', 'envelopeId', id),
      isPending: organs.decisions.isOverrunPending,
      /** Ce que chaque source apporte à l'enveloppe, en centimes. */
      sources: (view, id) => objects.get(view, 'envelope', id).sources ?? {},
    });
  };
}
