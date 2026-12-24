// Enveloppes partagées : le financement de ce qu'un groupe paie à plusieurs (un projet de foyer, d'association), tenu dans les
// mêmes tables et par les mêmes gestes que les autres enveloppes. Une application l'ouvre une fois, à son démarrage, avec le
// type de ce qu'elle finance (`targetType`), et compose chaque geste dans sa propre transaction : ses droits, ses messages et
// le lien vers son objet restent chez elle. Les comportements (plusieurs demandes à la fois, départ à 0 €, montants rendus à
// l'arrêt…) viennent de son profil `financement.*`, reçu par l'enveloppe à son ouverture.
import { today } from '../../moteur/m_horloge.mjs';
import { ETATS } from '../../../../shared/produit/etats.mjs';
import { avecApport, isOverrunPending, totalDesSources } from './api.mjs';
import { createBuilders } from './builders.mjs';
import { validateTargetType } from './targets.mjs';

const E = ETATS.statutEnveloppe;

export const ouvrirFinancementPartage = (socle) => ({ targetType }) => {
  const { om } = socle;
  const cible = validateTargetType(targetType, 'targetType');
  const { ownedEnvelope, approvalPatch, builders } = createBuilders(socle, { shared: true });
  const enveloppe = (tx, id, options) => ownedEnvelope(tx.draft, tx.userId, id, options);
  const depassement = (etat, userId, id) => om.owned(etat, 'envelopeOverrun', id, userId, { reserve: true });

  return Object.freeze({
    /** Ouvre une enveloppe ; `sources` : ce que chacune apporte, en euros. */
    ouvrir: (tx, { sources }) => builders.buildEnvelope(tx, { targetType: cible, sources }),

    /** Change ce qu'apportent les sources données ; les autres gardent leur montant. L'application contrôle le résultat avec ses mots. */
    ajuster(tx, id, sources) {
      const env = enveloppe(tx, id);
      const reunies = builders.lireSources(sources, env.sources);
      const change = Object.entries(reunies.sources).some(([source, cents]) => cents !== env.sources?.[source]);
      return change ? builders.patchEnvelope(tx, id, reunies) : env;
    },

    /** Ajoute une somme, en centimes, à ce qu'apporte une source. */
    doter(tx, id, source, cents) {
      const sources = avecApport(enveloppe(tx, id).sources ?? {}, source, cents);
      return builders.patchEnvelope(tx, id, { sources, amountCents: totalDesSources(sources) });
    },

    /** Suit la vie de ce qu'elle finance : `active`, `released` (fini) ou `abandoned`. Ses montants restent écrits pour une reprise. */
    statuer(tx, id, status) {
      const env = enveloppe(tx, id, { allowInactive: true });
      if (env.status === status) return env;
      return om.update(tx, env, { status, abandonedAt: status === E.abandoned ? today() : null });
    },

    /** Demande un dépassement au nom d'un membre du groupe ; `accorder` : accordé dans le même geste par la même personne. */
    demander: (tx, id, { cents, motif, demandeurId, requesterType = null, requesterId = null, accorder = false }) => builders.buildOverrun(tx, enveloppe(tx, id, { allowInactive: true }), {
      requesterType, requesterId, reason: ETATS.raisonDepassement.enveloppe, amountCents: cents, note: motif, approve: accorder, requestedBy: demandeurId,
    }),

    /** Accorde ou refuse une demande en attente, avec la réponse de la personne qui décide. */
    decider(tx, id, { accorder, decideurId, reponse = null }) {
      const demande = depassement(tx.draft, tx.userId, id);
      const env = enveloppe(tx, demande.envelopeId, { allowInactive: true });
      const decision = accorder ? approvalPatch(tx.draft, tx.userId, env) : { status: ETATS.statutDepassement.refused, decidedAt: today() };
      return om.update(tx, demande, { ...decision, decidedBy: decideurId, decisionNote: reponse });
    },

    depassement,
    depassements: (etat, id) => om.by(etat, 'envelopeOverrun', 'envelopeId', id),
    enAttente: isOverrunPending,
    /** Ce que chaque source apporte à l'enveloppe, en centimes. */
    apports: (etat, id) => om.get(etat, 'envelope', id).sources ?? {},
  });
};
