// États et listes fermées du budget partagé et de l'épargne partagée (middlewares Budget et Patrimoine, niveau 2). Un budget
// partagé est tenu à plusieurs : ses participants, leur clé de répartition, qui paie, qui verse, qui rembourse. Ses lignes
// vivent dans les mêmes tables que le budget de vie et les budgets de projet, avec `shared` à vrai.
// Une liste sans table décrit le vocabulaire du contrat : elle se déduit de plusieurs colonnes (sens, statut, `skipped`).
import { m_state as etat } from '../../m_moteur/shared/m_states.mjs';

const liste = (cleListe, entite, tables, valeurs) => Object.freeze({
  cleListe, entite, listeSysteme: null,
  tables: Object.freeze(tables.map(([table, champ]) => ({ table, champ }))),
  valeurs: Object.freeze(valeurs),
});

export const ETATS_PARTAGE = Object.freeze([
  liste('partageStatutParticipant', 'budgetParticipant', [['MB_budget_participants', 'status']], [
    etat('invite', 'Invitation envoyée', { groupes: ['invite'], initial: true }),
    etat('actif', 'Participe au budget', { groupes: ['actif'], initial: true }),
    etat('retire', 'A quitté le budget', { groupes: ['retire'] }),
  ]),
  liste('partageCle', 'budget', [['MB_budgets', 'sharingRule'], ['MB_cost_centers', 'sharingRule'], ['MQ_operations', 'sharingRule']], [
    etat('parts_egales', 'Parts égales'),
    etat('prorata', 'Selon les revenus déclarés'),
    etat('montant_fixe', 'Montant fixe chaque mois'),
    etat('pourcentages', 'Pourcentages choisis'),
    etat('personnel', 'À la charge d’un seul membre'),
  ]),
  liste('partageSens', 'costCenter', [], [
    etat('recette', 'Revenu'),
    etat('depense', 'Dépense', { groupes: ['depense'] }),
  ]),
  liste('partageCadence', 'recurrence', [], [
    etat('weekly', 'Chaque semaine'),
    etat('monthly', 'Chaque mois'),
    etat('quarterly', 'Chaque trimestre'),
    etat('yearly', 'Chaque année'),
  ]),
  liste('partageNature', 'operation', [['MQ_operations', 'nature']], [
    etat('recette', 'Revenu', { groupes: ['revenu', 'budget'] }),
    etat('depense', 'Dépense', { groupes: ['depense', 'budget'] }),
    etat('versement', 'Versement au pot commun', { groupes: ['versement', 'interne'] }),
    etat('remboursement', 'Remboursement entre membres', { groupes: ['remboursement', 'interne'] }),
  ]),
  liste('partageStatutMouvement', 'operation', [], [
    etat('prevu', 'Prévu', { groupes: ['compte', 'ouvert'], initial: true }),
    etat('regle', 'Réglé', { groupes: ['compte', 'regle'], initial: true }),
    etat('ecarte', 'Écarté', { groupes: ['ecarte'], initial: true }),
    etat('annule', 'Annulé', { groupes: ['annule'], terminal: true }),
  ]),
  liste('partageSource', 'operation', [['MQ_operations', 'fundingSource'], ['MQ_operations', 'plannedFundingSource']], [
    etat('cycle', 'Budget du cycle', { groupes: ['cycle'] }),
    etat('patrimoine', 'Patrimoine familial', { groupes: ['patrimoine'] }),
    etat('cagnotte', 'Cagnotte du projet', { groupes: ['cagnotte'] }),
  ]),
  liste('partageTypePiece', 'operationAttachment', [['MB_operation_attachments', 'type']], [
    etat('note', 'Note'),
    etat('lien', 'Lien'),
  ]),
  liste('partageOrigine', 'capitalization', [['PT_capitalizations', 'origin']], [
    etat('depart', 'Épargne de départ', { groupes: ['depart'] }),
    etat('cloture', 'Résultat d’un cycle clos', { groupes: ['cloture'] }),
    etat('apport', 'Apport'),
    etat('retrait', 'Retrait', { groupes: ['sortie'] }),
  ]),
  liste('partageStatutObjectif', 'lifeGoal', [['PT_life_goals', 'status']], [
    etat('actif', 'En cours', { groupes: ['actif'], initial: true }),
    etat('atteint', 'Atteint', { groupes: ['atteint'] }),
    etat('abandonne', 'Abandonné', { groupes: ['abandonne'] }),
  ]),
]);

const passages = (table, champ, chemins) => chemins.flatMap(([depuis, vers, condition]) =>
  vers.map((v) => Object.freeze({ table, champ, depuis, vers: v, condition })));

export const TRANSITIONS_PARTAGE = Object.freeze([
  ...passages('MB_budget_participants', 'status', [
    ['invite', ['actif', 'retire'], 'invitation acceptée ou retirée'],
    ['actif', ['retire'], 'départ du budget partagé'],
    ['retire', ['invite'], 'nouvelle invitation'],
  ]),
  ...passages('PT_life_goals', 'status', [
    ['actif', ['atteint', 'abandonne'], 'suivi de l’objectif'],
    ['atteint', ['actif'], 'reprise de l’objectif'],
    ['abandonne', ['actif'], 'reprise de l’objectif'],
  ]),
]);

/** Une liste du partage prête pour un écran : code et libellé de chaque valeur. */
export const listePartage = (cleListe) => ETATS_PARTAGE.find((l) => l.cleListe === cleListe).valeurs.map(({ code, libelle }) => ({ code, libelle }));
