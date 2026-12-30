// Patrimoine — les gestes sur un patrimoine, ses capitalisations et ses objectifs. Chacun existe une seule fois, pour le
// patrimoine d'une personne comme pour l'épargne partagée d'un groupe : mêmes tables, mêmes colonnes écrites.
//
// Ce qui dépend de l'application lui est donné par sa « portée » (objectives.mjs pour une personne, partage.mjs pour un groupe) :
//   patrimoine(tx)               le patrimoine que reçoivent ses objectifs ;
//   lire.objectif(tx, g, input)  les colonnes que porte une saisie ; `g` : l'objectif modifié, ou `null` à la création.
import { date, integer, text } from '../../../../m_moteur/api/m_validation.mjs';

/** Le patrimoine d'un compte : le sien, ou l'épargne partagée qu'il héberge (`shared`). Un seul de chaque. */
export const patrimoineDe = (om, etat, userId, shared = false) => om.by(etat, 'patrimoine', 'userId', userId).find((p) => Boolean(p.shared) === shared) ?? null;

export function gestesDuPatrimoine(om) {
  return {
    /** Ouvre un patrimoine. Son point de départ peut rester inconnu. */
    ouvrir: (tx, colonnes) => om.create(tx, 'patrimoine', { openingStockCents: null, openingDate: null, objectiveCents: null, ...colonnes }),

    /** Inscrit une somme signée dans le stock d'un patrimoine ; `sourceKind` et `sourceId` désignent l'objet d'où elle vient. */
    capitaliser(tx, patrimoine, { amountCents, date: jour, label, ...colonnes }) {
      integer('amountCents', amountCents);
      return om.create(tx, 'capitalization', {
        sourceKind: null, sourceId: null, ...colonnes, patrimoineId: patrimoine.id, amountCents, date: date('date', jour, { required: true }), label: text('label', label, { required: true }),
      });
    },

    /** Crée un objectif daté. Il ne crée ni budget, ni tâche, ni paiement. */
    saisirObjectif(tx, portee, input) {
      const patrimoine = portee.patrimoine(tx);
      return om.create(tx, 'lifeGoal', { ...portee.lire.objectif(tx, null, input), patrimoineId: patrimoine.id, coreProjectId: patrimoine.coreProjectId, removed: false });
    },
    /** Colonnes que change la modification d'un objectif. */
    modifierObjectif: (tx, portee, objectif, input) => portee.lire.objectif(tx, objectif, input),
  };
}
