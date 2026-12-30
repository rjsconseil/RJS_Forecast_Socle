import { m_state as etat } from '../../../../m_moteur/shared/m_states.mjs';

export const etats = Object.freeze([Object.freeze({
  cleListe: 'carnetStatutVisite', entite: 'visite', listeSysteme: null, tables: Object.freeze([{ table: 'CS_visites', champ: 'statut' }]),
  valeurs: Object.freeze([etat('prevue', 'Prévue', { groupes: ['a_venir'], initial: true }), etat('faite', 'Faite')]),
})]);

const passage = (depuis, vers, condition) => Object.freeze({ table: 'CS_visites', champ: 'statut', depuis, vers, condition });
export const transitions = Object.freeze([passage('prevue', 'faite', 'visite passée'), passage('faite', 'prevue', 'visite reportée')]);
