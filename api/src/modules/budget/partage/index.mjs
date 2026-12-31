// Budget partagé : le budget d'un groupe (foyer, colocation, association), tenu à plusieurs dans la partition de celui qui
// l'a ouvert. Même modèle et mêmes tables que les autres budgets, avec en plus ses participants, leurs clés de répartition,
// les versements au pot commun et les remboursements entre eux.
//
// Une application l'ouvre une fois, à son démarrage, avec ce qui lui appartient :
//   nom         préfixe de ses commandes ;
//   droits      acteur(etat, ctx), exiger(etat, ctx, 'gerer' | 'configurer'), voitTout(membre) : qui agit, et ce qu'il peut ;
//   projets     (facultatif) ce qu'elle sait de ses projets : reconnaître un projet ou un lot, garder leurs soldes ;
//   garderTrace (facultatif) ce qu'elle conserve à la clôture d'un cycle ;
//   verser      (facultatif) où va le résultat d'un cycle clos : l'épargne partagée du middleware Patrimoine.
import { fail } from '../../../../../m_moteur/api/m_errors.mjs';
import { createAccesPartage } from './acces.mjs';
import { createCloture } from './cloture.mjs';
import { createMouvements } from './mouvements.mjs';
import { createParticipants } from './participants.mjs';
import { porteePartagee } from './portee.mjs';
import { createStructure } from './structure.mjs';

/** Une application sans projets : aucune désignation n'est admise, aucun solde n'est gardé. */
const SANS_PROJETS = Object.freeze({
  designer: (_etat, _ctx, champ, id) => (id == null || id === '' ? null : fail('REFERENCE_NOT_FOUND', `L'objet référencé par ${champ} n'existe pas.`, { field: champ, id })),
  projetDuLot: () => null,
  garde: () => () => {},
  effets: () => ({}),
});

/** `communs` : ce que le module fait de la même façon pour tous ses budgets. */
export const ouvrirBudgetPartage = (socle, communs) => ({ nom, droits, projets = SANS_PROJETS, garderTrace = () => ({}), verser = () => null }) => {
  const acces = createAccesPartage(socle);
  const kit = { ...communs, nom, droits, projets, garderTrace, verser, portees: porteePartagee(socle, acces, { droits, projets }) };
  return {
    acces,
    foyer: createParticipants(socle, acces, kit),
    structure: createStructure(socle, acces, kit),
    mouvements: createMouvements(socle, acces, kit),
    clotures: createCloture(socle, acces, kit),
  };
};
