// Enveloppes partagées : le financement de ce qu'un groupe paie à plusieurs (un projet de foyer, d'association). Le moteur de
// Financement les tient (`envelopes.openShared`) ; ce relais les présente avec les mots des partages de Budget et de Patrimoine
// (`ouvrir`, `ajuster`, `doter`…), pour qu'une application compose les trois de la même façon. Les comportements (plusieurs
// demandes à la fois, départ à 0 €, montants rendus à l'arrêt…) viennent de son profil `financement.*`, reçu par l'enveloppe à son ouverture.
export const ouvrirFinancementPartage = (enveloppes) => ({ targetType }) => {
  let ouvert = null;
  const p = () => (ouvert ??= enveloppes().openShared({ targetType }));

  return Object.freeze({
    /** Ouvre une enveloppe ; `sources` : ce que chacune apporte, en euros. */
    ouvrir: (tx, entree) => p().open(tx, entree),
    /** Change ce qu'apportent les sources données ; les autres gardent leur montant. */
    ajuster: (tx, id, sources) => p().adjust(tx, id, sources),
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
