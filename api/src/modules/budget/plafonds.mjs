// Budget Management — plafonds des postes d'un budget (table M_budget_caps, une ligne par budget et par poste). Le plafond
// d'un poste personnel et celui d'un poste partagé s'écrivent et se lisent ici, de la même façon.
import { M_EXT_L_plafond, m_cartePlafondsActifs, m_indexPlafondsParRef } from '../../moteur/m_services/m_plafonds.mjs';
import { ETATS, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';

const E = ETATS.statutPlafond;

/** Carte `{ [costCenterRef]: capCents }` des plafonds actifs d'un budget. */
export const capsMapOf = (state, budgetId) => m_cartePlafondsActifs(state?.budgetCaps, budgetId, { estActif: (row) => PREDICATS_ETATS.estPlafondActif(row.state) });

/** Lignes de plafond d'un budget par référence de poste, quel que soit leur état. */
export const capRowsByRef = (state, budgetId) => m_indexPlafondsParRef(state?.budgetCaps, budgetId);

/** Écritures d'un plafond dans une commande ; chacune rend vrai si la ligne a changé. */
export function plafondCommands(om) {
  const ecrire = (tx, budgetId, ref, state, capCents, rows = capRowsByRef(tx.draft, budgetId)) => M_EXT_L_plafond(tx, om, rows, { budgetId, costCenterRef: ref, state, capCents });
  return {
    /** Fixe le plafond d'un poste. */
    poser: (tx, budgetId, ref, capCents, rows) => ecrire(tx, budgetId, ref, E.active, capCents, rows),
    /** Garde la place d'un plafond qui se calculera au premier revenu saisi. */
    attendre: (tx, budgetId, ref, rows) => ecrire(tx, budgetId, ref, E.pending, null, rows),
    /** Retire le plafond d'un poste qui en a un ; un poste qui n'en a jamais eu n'a pas de ligne. */
    retirer: (tx, budgetId, ref, rows = capRowsByRef(tx.draft, budgetId)) => rows.has(ref) && ecrire(tx, budgetId, ref, E.removed, null, rows),
  };
}
