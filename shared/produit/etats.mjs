// Catalogue produit RJS Forecast des états, transitions et prédicats (enregistré dans le moteur pur `m_moteur/shared/m_states.mjs`).
import {
  ETATS,
  LISTES_ETATS,
  CATALOGUE_ETATS,
  CATALOGUE_TRANSITIONS,
  champsTransitionDe,
  codesDe,
  construireIndexEtats,
  enregistrerSourceEtats,
  estDansGroupe,
  indexerTransitions,
  libellesDe,
  lignesParamEtats,
  lignesParamTransitions,
  m_registerStateCatalog,
  predicatDeGroupe,
  transitionPermise,
  valeursDeGroupe,
  valeursListeSysteme,
} from '../../m_moteur/shared/m_states.mjs';
import { ETATS_PARTAGE, TRANSITIONS_PARTAGE } from './etats-partage.mjs';
import { FICHES, chargerFichier } from '../../m_moteur/shared/m_registrations.mjs';

export {
  ETATS,
  LISTES_ETATS,
  CATALOGUE_ETATS,
  CATALOGUE_TRANSITIONS,
  champsTransitionDe,
  codesDe,
  construireIndexEtats,
  enregistrerSourceEtats,
  estDansGroupe,
  indexerTransitions,
  libellesDe,
  lignesParamEtats,
  lignesParamTransitions,
  predicatDeGroupe,
  transitionPermise,
  valeursDeGroupe,
  valeursListeSysteme,
};

const etat = (code, libelle, { groupes = [], initial = false, terminal = false } = {}) =>
  Object.freeze({ code, libelle, groupes: Object.freeze([...groupes]), initial, terminal });

/**
 * Catalogue canonique des listes fermées et états d'entités du socle.
 * Chaque entrée porte :
 *  - `cleListe`     : clé canonique (reprise par `LISTES_GARANTIES`) ;
 *  - `entite`       : nom fonctionnel de l'entité ou du domaine ;
 *  - `tables`       : couples `{ table, champ }` PostgreSQL gouvernés par cette liste ;
 *  - `listeSysteme` : clé optionnelle dans `LISTES_SYSTEME` (Réglages › Listes système) ;
 *  - `valeurs`      : états ordonnés `{ code, libelle, groupes, initial, terminal }`.
 */
const CATALOGUE_ETATS_PRODUIT = Object.freeze([
  Object.freeze({
    cleListe: 'sens',
    entite: 'flux',
    listeSysteme: 'postes.sens',
    tables: Object.freeze([
      { table: 'MQ_operations', champ: 'direction' },
      { table: 'MB_recurrences', champ: 'direction' },
      { table: 'MB_cost_centers', champ: 'direction' },
      { table: 'MB_charge_categories', champ: 'direction' },
    ]),
    valeurs: Object.freeze([
      etat('income', 'Revenu'),
      etat('charge', 'Charge'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutMouvement',
    entite: 'operation',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'MQ_operations', champ: 'status' }]),
    valeurs: Object.freeze([
      etat('planned', 'Prévu', { groupes: ['compte', 'ouvert'], initial: true }),
      etat('realized', 'Réglé', { groupes: ['compte', 'regle'], initial: true }),
      etat('cancelled', 'Annulé', { groupes: ['annule'] }),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutSaisie',
    entite: 'operation',
    listeSysteme: null,
    tables: Object.freeze([
      { table: 'MQ_operations', champ: 'entryStatus' },
      { table: 'MQ_operations', champ: 'cancelledFrom' },
    ]),
    valeurs: Object.freeze([
      etat('planned', 'Prévu'),
      etat('realized', 'Réglé'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutTache',
    entite: 'task',
    listeSysteme: 'taches.statut',
    tables: Object.freeze([{ table: 'MP_tasks', champ: 'status' }]),
    valeurs: Object.freeze([
      etat('todo', 'À faire', { groupes: ['ouverte'], initial: true }),
      etat('blocked', 'À prioriser', { groupes: ['ouverte', 'bloquee'] }),
      etat('doing', 'En cours', { groupes: ['ouverte'] }),
      etat('done', 'Terminée', { groupes: ['terminee'] }),
    ]),
  }),
  Object.freeze({
    cleListe: 'cadence',
    entite: 'recurrence',
    listeSysteme: null,
    tables: Object.freeze([
      { table: 'MB_recurrences', champ: 'cadence' },
      { table: 'PT_patrimoines', champ: 'contributionCadence' },
    ]),
    valeurs: Object.freeze([
      etat('weekly', 'Hebdomadaire'),
      etat('monthly', 'Mensuelle'),
      etat('yearly', 'Annuelle'),
    ]),
  }),
  Object.freeze({
    cleListe: 'cadenceRetour',
    entite: 'envelopeReturn',
    listeSysteme: 'recurrences.cadence',
    tables: Object.freeze([{ table: 'M_envelope_returns', champ: 'cadence' }]),
    valeurs: Object.freeze([
      etat('once', 'Ponctuelle'),
      etat('weekly', 'Hebdomadaire'),
      etat('monthly', 'Mensuelle'),
      etat('yearly', 'Annuelle'),
    ]),
  }),
  Object.freeze({
    cleListe: 'source',
    entite: 'financement',
    listeSysteme: null,
    tables: Object.freeze([
      { table: 'M_envelopes', champ: 'fundingSource' },
    ]),
    valeurs: Object.freeze([
      etat('cycle', 'Cycle', { groupes: ['seule'] }),
      etat('patrimoine', 'Patrimoine', { groupes: ['seule'] }),
      etat('multi', 'Plusieurs sources', { groupes: ['multiple'] }),
    ]),
  }),
  Object.freeze({
    cleListe: 'roleBudget',
    entite: 'budget',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'MB_budgets', champ: 'role' }]),
    valeurs: Object.freeze([
      etat('life', 'Projet de vie', { groupes: ['vie'] }),
      etat('standard', 'Projet de la vie', { groupes: ['projet'] }),
      etat('shared', 'Budget partagé', { groupes: ['partage'] }),
    ]),
  }),
  Object.freeze({
    cleListe: 'roleCompte',
    entite: 'credential',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'SY_credentials', champ: 'role' }]),
    valeurs: Object.freeze([
      etat('admin', 'Administrateur'),
      etat('member', 'Membre'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutEnveloppe',
    entite: 'envelope',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'M_envelopes', champ: 'status' }]),
    valeurs: Object.freeze([
      etat('active', 'Active', { groupes: ['active'], initial: true }),
      etat('abandoned', 'Abandonnée', { groupes: ['inactive', 'arretee'] }),
      etat('released', 'Libérée', { groupes: ['inactive', 'arretee', 'liberee'] }),
      etat('closed', 'Clôturée', { groupes: ['inactive', 'terminee'], terminal: true }),
    ]),
  }),
  Object.freeze({
    cleListe: 'modeCoutTache',
    entite: 'envelope',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'M_envelopes', champ: 'taskCostMode' }]),
    valeurs: Object.freeze([
      etat('time-left', 'Temps restant'),
      etat('time-spent', 'Temps passé'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutDepassement',
    entite: 'envelopeOverrun',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'M_envelope_overruns', champ: 'status' }]),
    valeurs: Object.freeze([
      etat('pending', 'En attente de décision', { groupes: ['en_attente', 'ouverte'], initial: true }),
      etat('approved', 'Autorisé · moyens réservés, sans dépense', { groupes: ['accorde', 'engage'] }),
      etat('refused', 'Refusé', { groupes: ['clos'], terminal: true }),
      etat('billed', 'Consolidé dans l’enveloppe, sans dépense', { groupes: ['facture', 'engage', 'clos'], terminal: true }),
      etat('cancelled', 'Annulé · enveloppe abandonnée ou clôturée', { groupes: ['annule', 'clos'], terminal: true }),
    ]),
  }),
  Object.freeze({
    cleListe: 'raisonDepassement',
    entite: 'envelopeOverrun',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'M_envelope_overruns', champ: 'reason' }]),
    valeurs: Object.freeze([
      etat('ventilation', 'Part de budget d’un sous-élément'),
      etat('reglement', 'Règlement d’une dépense'),
      etat('enveloppe', 'Demande d’ajustement d’enveloppe'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutDemande',
    entite: 'envelopeRequest',
    listeSysteme: 'demandes.statut',
    tables: Object.freeze([{ table: 'M_envelope_requests', champ: 'status' }]),
    valeurs: Object.freeze([
      etat('pending', 'À valider par le projet', { groupes: ['ouverte'], initial: true }),
      etat('awaiting-life', 'Autorisation du budget du projet de vie attendue', { groupes: ['ouverte'] }),
      etat('approved', 'Montant accordé', { groupes: ['clos'], terminal: true }),
      etat('refused', 'Demande refusée', { groupes: ['clos'], terminal: true }),
      etat('cancelled', 'Demande annulée', { groupes: ['annule', 'clos'], terminal: true }),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutPlafond',
    entite: 'budgetCap',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'M_budget_caps', champ: 'state' }]),
    valeurs: Object.freeze([
      etat('active', 'Actif', { groupes: ['actif'], initial: true }),
      etat('pending', 'En attente', { groupes: ['en_attente'], initial: true }),
      etat('removed', 'Retiré', { groupes: ['retire'] }),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutDecisionCloture',
    entite: 'closingDecision',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'M_closing_decisions', champ: 'state' }]),
    valeurs: Object.freeze([
      etat('active', 'Active', { groupes: ['actif'], initial: true }),
      etat('cancelled', 'Annulée', { groupes: ['annule'] }),
      etat('applied', 'Appliquée', { groupes: ['applique'], terminal: true }),
    ]),
  }),
  Object.freeze({
    cleListe: 'typeObjectif',
    entite: 'lifeGoal',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'PT_life_goals', champ: 'type' }]),
    valeurs: Object.freeze([
      etat('etudes', 'Études'),
      etat('retraite', 'Retraite'),
      etat('achat', 'Achat'),
      etat('securite', 'Sécurité'),
      etat('transmission', 'Transmission'),
      etat('autre', 'Autre'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutCycle',
    entite: 'cycleLink',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'M_cycle_links', champ: 'state' }]),
    valeurs: Object.freeze([
      etat('active', 'Actif', { groupes: ['actif'], initial: true }),
      etat('to_configure', 'À configurer', { groupes: ['a_configurer'], initial: true }),
    ]),
  }),
  Object.freeze({
    cleListe: 'frequenceCycle',
    entite: 'cycleLink',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'M_cycle_links', champ: 'frequency' }]),
    valeurs: Object.freeze([
      etat('monthly', 'Mensuelle'),
      etat('weekly', 'Hebdomadaire'),
      etat('biweekly', 'Bimensuelle (14 jours)'),
      etat('quarterly', 'Trimestrielle'),
    ]),
  }),
  Object.freeze({
    cleListe: 'statutActif',
    entite: 'asset',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'PT_assets', champ: 'status' }]),
    valeurs: Object.freeze([
      etat('active', 'Actif', { groupes: ['actif'], initial: true }),
      etat('disposed', 'Cédé', { groupes: ['cede'], terminal: true }),
    ]),
  }),
  Object.freeze({
    cleListe: 'typeActif',
    entite: 'asset',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'PT_assets', champ: 'assetType' }]),
    valeurs: Object.freeze([
      etat('immobilier', 'Immobilier'),
      etat('placement_financier', 'Placement financier'),
      etat('objet_valeur', 'Objet de valeur'),
      etat('equipement_maison', 'Équipement de maison'),
      etat('vehicule', 'Véhicule'),
      etat('materiel_informatique', 'Matériel informatique'),
      etat('autre', 'Autre'),
    ]),
  }),
  Object.freeze({
    cleListe: 'methodeValorisationActif',
    entite: 'asset',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'PT_assets', champ: 'valuationMethod' }]),
    valeurs: Object.freeze([
      etat('compound', 'Composée (taux annuel)'),
      etat('linear', 'Linéaire (taux annuel)'),
    ]),
  }),
  Object.freeze({
    cleListe: 'natureProjet',
    entite: 'envelope',
    listeSysteme: null,
    tables: Object.freeze([{ table: 'FN_envelope_rules', champ: 'projectKind' }]),
    valeurs: Object.freeze([
      etat('consumption', 'Consommation'),
      etat('investment', 'Investissement'),
    ]),
  }),
]);

/** Génère toutes les paires dirigées (a → b, a ≠ b) pour un graphe d'états librement commutables. */
function transitionsLibres(table, champ, condition) {
  const def = CATALOGUE_ETATS_PRODUIT.find((e) => e.tables.some((t) => t.table === table && t.champ === champ));
  if (!def) throw new Error('PARAM_etats : champ inconnu ' + table + '.' + champ);
  const codes = def.valeurs.map((v) => v.code);
  const out = [];
  for (const depuis of codes) {
    for (const vers of codes) {
      if (depuis !== vers) out.push(Object.freeze({ table, champ, depuis, vers, condition }));
    }
  }
  return out;
}

/** Catalogue canonique des transitions d'état légales (`PARAM_transitions`). */
const CATALOGUE_TRANSITIONS_PRODUIT = Object.freeze([
  // Mouvements (MQ_operations.status)
  Object.freeze({ table: 'MQ_operations', champ: 'status', depuis: 'planned', vers: 'realized', condition: 'règlement d’une prévision' }),
  Object.freeze({ table: 'MQ_operations', champ: 'status', depuis: 'planned', vers: 'cancelled', condition: 'annulation ou report d’une prévision' }),
  Object.freeze({ table: 'MQ_operations', champ: 'status', depuis: 'realized', vers: 'planned', condition: 'annulation d’un règlement en période ouverte' }),
  Object.freeze({ table: 'MQ_operations', champ: 'status', depuis: 'realized', vers: 'cancelled', condition: 'annulation d’une saisie réglée' }),
  Object.freeze({ table: 'MQ_operations', champ: 'status', depuis: 'cancelled', vers: 'planned', condition: 'rétablissement d’une occurrence écartée' }),

  // Tâches (MP_tasks.status — transitions libres entre les 4 colonnes d'avancement)
  ...transitionsLibres('MP_tasks', 'status', 'changement d’avancement de la tâche'),

  // Enveloppes Financement (M_envelopes.status — `closed` est terminal)
  Object.freeze({ table: 'M_envelopes', champ: 'status', depuis: 'active', vers: 'abandoned', condition: 'abandon de l’enveloppe' }),
  Object.freeze({ table: 'M_envelopes', champ: 'status', depuis: 'active', vers: 'closed', condition: 'clôture définitive sans dépassement accordé non facturé' }),
  Object.freeze({ table: 'M_envelopes', champ: 'status', depuis: 'abandoned', vers: 'active', condition: 'reprise d’une enveloppe abandonnée' }),
  Object.freeze({ table: 'M_envelopes', champ: 'status', depuis: 'active', vers: 'released', condition: 'libération de ce qui n’est pas dépensé' }),
  Object.freeze({ table: 'M_envelopes', champ: 'status', depuis: 'released', vers: 'active', condition: 'reprise d’une enveloppe libérée' }),
  Object.freeze({ table: 'M_envelopes', champ: 'status', depuis: 'released', vers: 'closed', condition: 'clôture définitive d’une enveloppe libérée' }),
  Object.freeze({ table: 'M_envelopes', champ: 'status', depuis: 'abandoned', vers: 'closed', condition: 'clôture définitive d’une enveloppe abandonnée' }),

  // Dépassements Financement (M_envelope_overruns.status — `refused`, `billed`, `cancelled` sont terminaux)
  Object.freeze({ table: 'M_envelope_overruns', champ: 'status', depuis: 'pending', vers: 'approved', condition: 'autorisation du dépassement' }),
  Object.freeze({ table: 'M_envelope_overruns', champ: 'status', depuis: 'pending', vers: 'refused', condition: 'refus du dépassement ou abandon/clôture' }),
  Object.freeze({ table: 'M_envelope_overruns', champ: 'status', depuis: 'pending', vers: 'cancelled', condition: 'annulation directe de la demande de dépassement' }),
  Object.freeze({ table: 'M_envelope_overruns', champ: 'status', depuis: 'approved', vers: 'billed', condition: 'consolidation/facturation dans l’enveloppe' }),
  Object.freeze({ table: 'M_envelope_overruns', champ: 'status', depuis: 'approved', vers: 'cancelled', condition: 'abandon de l’enveloppe' }),

  // Demandes de part Financement (M_envelope_requests.status — `approved`, `refused`, `cancelled` sont terminaux)
  Object.freeze({ table: 'M_envelope_requests', champ: 'status', depuis: 'pending', vers: 'approved', condition: 'part accordée dans le plafond' }),
  Object.freeze({ table: 'M_envelope_requests', champ: 'status', depuis: 'pending', vers: 'awaiting-life', condition: 'dépassement ouvert en attente du budget de vie' }),
  Object.freeze({ table: 'M_envelope_requests', champ: 'status', depuis: 'pending', vers: 'refused', condition: 'demande refusée' }),
  Object.freeze({ table: 'M_envelope_requests', champ: 'status', depuis: 'pending', vers: 'cancelled', condition: 'demande annulée ou abandon/clôture' }),
  Object.freeze({ table: 'M_envelope_requests', champ: 'status', depuis: 'awaiting-life', vers: 'approved', condition: 'dépassement lié autorisé et plafond suffisant' }),
  Object.freeze({ table: 'M_envelope_requests', champ: 'status', depuis: 'awaiting-life', vers: 'pending', condition: 'ventilation modifiée après autorisation : à réexaminer' }),
  Object.freeze({ table: 'M_envelope_requests', champ: 'status', depuis: 'awaiting-life', vers: 'refused', condition: 'dépassement lié refusé ou demande refusée' }),
  Object.freeze({ table: 'M_envelope_requests', champ: 'status', depuis: 'awaiting-life', vers: 'cancelled', condition: 'demande ou dépassement annulé, ou abandon/clôture' }),

  // Liaisons de cycle (M_cycle_links.state)
  Object.freeze({ table: 'M_cycle_links', champ: 'state', depuis: 'to_configure', vers: 'active', condition: 'configuration du jour d’ancrage et de la date de début' }),
  Object.freeze({ table: 'M_cycle_links', champ: 'state', depuis: 'active', vers: 'to_configure', condition: 'remise en configuration du cycle' }),

  // Plafonds de postes (M_budget_caps.state)
  ...transitionsLibres('M_budget_caps', 'state', 'gestion du plafond de poste'),

  // Décisions de clôture (M_closing_decisions.state — `applied` est terminal)
  Object.freeze({ table: 'M_closing_decisions', champ: 'state', depuis: 'active', vers: 'cancelled', condition: 'retrait d’un report' }),
  Object.freeze({ table: 'M_closing_decisions', champ: 'state', depuis: 'active', vers: 'applied', condition: 'finalisation de la clôture du cycle' }),
  Object.freeze({ table: 'M_closing_decisions', champ: 'state', depuis: 'cancelled', vers: 'active', condition: 'nouveau report du même point' }),

  // Actifs patrimoniaux (PT_assets.status — `disposed` est terminal)
  Object.freeze({ table: 'PT_assets', champ: 'status', depuis: 'active', vers: 'disposed', condition: 'cession ou revente de l’actif' }),
]);


m_registerStateCatalog(CATALOGUE_ETATS_PRODUIT, CATALOGUE_TRANSITIONS_PRODUIT);
m_registerStateCatalog(ETATS_PARTAGE, TRANSITIONS_PARTAGE);
// Puis ceux de chaque application, dans l'ordre des fiches d'inscription.
for (const fiche of FICHES) {
  if (!fiche.etats) continue;
  const { etats, transitions } = await chargerFichier(fiche.etats);
  const prise = etats.find((e) => Object.hasOwn(LISTES_ETATS, e.cleListe));
  if (prise) throw new Error(`Application ${fiche.id} : la liste d'états « ${prise.cleListe} » existe déjà.`);
  m_registerStateCatalog(etats, transitions);
}

export const PREDICATS_ETATS = Object.freeze({
  estMouvementCompte: predicatDeGroupe('MQ_operations', 'status', 'compte'),
  estMouvementOuvert: predicatDeGroupe('MQ_operations', 'status', 'ouvert'),
  estMouvementRegle: predicatDeGroupe('MQ_operations', 'status', 'regle'),
  estMouvementAnnule: predicatDeGroupe('MQ_operations', 'status', 'annule'),
  estBudgetDeVie: predicatDeGroupe('MB_budgets', 'role', 'vie'),
  estBudgetDeProjet: predicatDeGroupe('MB_budgets', 'role', 'projet'),
  estTacheOuverte: predicatDeGroupe('MP_tasks', 'status', 'ouverte'),
  estTacheBloquee: predicatDeGroupe('MP_tasks', 'status', 'bloquee'),
  estTacheTerminee: predicatDeGroupe('MP_tasks', 'status', 'terminee'),
  estEnveloppeActive: predicatDeGroupe('M_envelopes', 'status', 'active'),
  estEnveloppeInactive: predicatDeGroupe('M_envelopes', 'status', 'inactive'),
  estEnveloppeTerminee: predicatDeGroupe('M_envelopes', 'status', 'terminee'),
  estDepassementEnAttente: predicatDeGroupe('M_envelope_overruns', 'status', 'en_attente'),
  estDepassementAccorde: predicatDeGroupe('M_envelope_overruns', 'status', 'accorde'),
  estDepassementFacture: predicatDeGroupe('M_envelope_overruns', 'status', 'facture'),
  estDepassementEngage: predicatDeGroupe('M_envelope_overruns', 'status', 'engage'),
  estDepassementClos: predicatDeGroupe('M_envelope_overruns', 'status', 'clos'),
  estDemandeOuverte: predicatDeGroupe('M_envelope_requests', 'status', 'ouverte'),
  estDemandeClose: predicatDeGroupe('M_envelope_requests', 'status', 'clos'),
  estPlafondActif: predicatDeGroupe('M_budget_caps', 'state', 'actif'),
  estPlafondEnAttente: predicatDeGroupe('M_budget_caps', 'state', 'en_attente'),
  estPlafondRetire: predicatDeGroupe('M_budget_caps', 'state', 'retire'),
  estDecisionClotureActive: predicatDeGroupe('M_closing_decisions', 'state', 'actif'),
  estDecisionClotureAnnulee: predicatDeGroupe('M_closing_decisions', 'state', 'annule'),
  estDecisionClotureAppliquee: predicatDeGroupe('M_closing_decisions', 'state', 'applique'),
  estCycleActif: predicatDeGroupe('M_cycle_links', 'state', 'actif'),
  estCycleAConfigurer: predicatDeGroupe('M_cycle_links', 'state', 'a_configurer'),
  estActifActif: predicatDeGroupe('PT_assets', 'status', 'actif'),
  estActifCede: predicatDeGroupe('PT_assets', 'status', 'cede'),
});
