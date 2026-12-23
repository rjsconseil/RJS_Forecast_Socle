// États et listes fermées de l'application Budget Famille (tables FB_). Enregistrés avec le catalogue du produit
// (`etats.mjs`) : la base, le serveur et le site lisent les mêmes codes, les mêmes groupes et les mêmes transitions.
import { m_etat as etat } from '../moteur/m_etats.mjs';

const liste = (cleListe, entite, tables, valeurs) => Object.freeze({
  cleListe, entite, listeSysteme: null,
  tables: Object.freeze(tables.map(([table, champ]) => ({ table, champ }))),
  valeurs: Object.freeze(valeurs),
});

export const ETATS_FAMILLE = Object.freeze([
  liste('familleRole', 'membre', [['FB_membres', 'role']], [
    etat('parent_pilote', 'Parent pilote', { groupes: ['parent', 'pilote', 'participant'] }),
    etat('co_pilote', 'Co-pilote', { groupes: ['parent', 'participant'] }),
    etat('membre_contributeur', 'Membre contributeur', { groupes: ['participant'] }),
    etat('observateur', 'Observateur', { groupes: ['observateur'] }),
  ]),
  liste('familleStatutMembre', 'membre', [['FB_membres', 'statut']], [
    etat('invite', 'Invitation envoyée', { groupes: ['invite'], initial: true }),
    etat('actif', 'Membre du foyer', { groupes: ['actif'], initial: true }),
    etat('retire', 'A quitté le foyer', { groupes: ['retire'] }),
  ]),
  liste('familleVueBudget', 'membre', [['FB_membres', 'vueBudget']], [
    etat('synthese', 'Synthèse'),
    etat('complete', 'Budget complet', { groupes: ['complete'] }),
  ]),
  liste('familleCle', 'foyer', [['FB_foyers', 'cle'], ['FB_postes', 'regle'], ['FB_mouvements', 'regle']], [
    etat('parts_egales', 'Parts égales'),
    etat('prorata', 'Selon les revenus déclarés'),
    etat('montant_fixe', 'Montant fixe chaque mois'),
    etat('pourcentages', 'Pourcentages choisis'),
    etat('personnel', 'À la charge d’un seul membre'),
  ]),
  liste('familleSens', 'poste', [['FB_postes', 'sens'], ['FB_series', 'sens']], [
    etat('recette', 'Revenu'),
    etat('depense', 'Dépense', { groupes: ['depense'] }),
  ]),
  liste('familleCadence', 'serie', [['FB_series', 'cadence']], [
    etat('weekly', 'Chaque semaine'),
    etat('monthly', 'Chaque mois'),
    etat('quarterly', 'Chaque trimestre'),
    etat('yearly', 'Chaque année'),
  ]),
  liste('familleNature', 'mouvement', [['FB_mouvements', 'nature']], [
    etat('recette', 'Revenu', { groupes: ['revenu', 'budget'] }),
    etat('depense', 'Dépense', { groupes: ['depense', 'budget'] }),
    etat('versement', 'Versement au pot commun', { groupes: ['versement', 'interne'] }),
    etat('remboursement', 'Remboursement entre membres', { groupes: ['remboursement', 'interne'] }),
  ]),
  liste('familleStatutMouvement', 'mouvement', [['FB_mouvements', 'statut']], [
    etat('prevu', 'Prévu', { groupes: ['compte', 'ouvert'], initial: true }),
    etat('regle', 'Réglé', { groupes: ['compte', 'regle'], initial: true }),
    etat('ecarte', 'Écarté', { groupes: ['ecarte'], initial: true }),
    etat('annule', 'Annulé', { groupes: ['annule'], terminal: true }),
  ]),
  liste('familleSource', 'mouvement', [['FB_mouvements', 'source']], [
    etat('cycle', 'Budget du cycle', { groupes: ['cycle'] }),
    etat('patrimoine', 'Patrimoine familial', { groupes: ['patrimoine'] }),
    etat('cagnotte', 'Cagnotte du projet', { groupes: ['cagnotte'] }),
  ]),
  liste('familleTypePiece', 'piece', [['FB_pieces', 'type']], [
    etat('note', 'Note'),
    etat('lien', 'Lien'),
  ]),
  liste('familleGabarit', 'projet', [['FB_projets', 'gabarit']], [
    etat('voyage', 'Voyage'),
    etat('travaux', 'Travaux'),
    etat('evenement', 'Événement'),
    etat('achat', 'Achat important'),
    etat('autre', 'Autre'),
  ]),
  liste('familleStatutProjet', 'projet', [['FB_projets', 'statut']], [
    etat('ideation', 'Idées', { groupes: ['ouvert'], initial: true }),
    etat('preparation', 'En préparation', { groupes: ['ouvert'], initial: true }),
    etat('en_cours', 'En cours', { groupes: ['ouvert'], initial: true }),
    etat('termine', 'Terminé', { groupes: ['libere'] }),
    etat('abandonne', 'Abandonné', { groupes: ['libere'] }),
  ]),
  liste('familleStatutLot', 'lot', [['FB_lots', 'statut']], [
    etat('actif', 'En cours', { groupes: ['actif'], initial: true }),
    etat('clos', 'Terminé', { groupes: ['clos'] }),
  ]),
  liste('familleTypeJalon', 'jalon', [['FB_jalons', 'type']], [
    etat('tache', 'Tâche', { groupes: ['tache'] }),
    etat('jalon', 'Étape', { groupes: ['jalon'] }),
    etat('activite', 'Activité', { groupes: ['activite'] }),
  ]),
  liste('familleStatutJalon', 'jalon', [['FB_jalons', 'statut']], [
    etat('a_faire', 'À faire', { groupes: ['ouvert'], initial: true }),
    etat('en_cours', 'En cours', { groupes: ['ouvert'], initial: true }),
    etat('fait', 'Fait', { groupes: ['fait'] }),
  ]),
  liste('familleMode', 'sujet', [['FB_sujets', 'mode']], [
    etat('unique', 'Un seul choix', { groupes: ['choix'] }),
    etat('approbation', 'Plusieurs choix possibles', { groupes: ['choix'] }),
    etat('notes', 'Note de 1 à 5', { groupes: ['notes'] }),
    etat('classement', 'Classement par préférence', { groupes: ['classement'] }),
  ]),
  liste('familleStatutSujet', 'sujet', [['FB_sujets', 'statut']], [
    etat('ouvert', 'Vote ouvert', { groupes: ['ouvert'], initial: true }),
    etat('clos', 'Décision prise', { groupes: ['clos'], terminal: true }),
    etat('annule', 'Vote annulé', { groupes: ['annule'], terminal: true }),
  ]),
  liste('familleStatutOption', 'option', [['FB_options', 'statut']], [
    etat('proposee', 'Proposée', { groupes: ['en_lice'], initial: true }),
    etat('retenue', 'Retenue', { groupes: ['en_lice', 'retenue'] }),
    etat('ecartee', 'Écartée', { groupes: ['ecartee'] }),
  ]),
  liste('famillePosition', 'avis', [['FB_avis', 'position']], [
    etat('coup_de_coeur', 'Coup de cœur', { groupes: ['coup_de_coeur', 'favorable'] }),
    etat('pour', 'Pour', { groupes: ['pour', 'favorable'] }),
    etat('neutre', 'Neutre', { groupes: ['neutre'] }),
    etat('reserve', 'Réserve', { groupes: ['reserve'] }),
    etat('veto_motive', 'Veto motivé', { groupes: ['veto'] }),
  ]),
  liste('familleStatutDepassement', 'depassement', [['FB_depassements', 'statut']], [
    etat('demande', 'En attente de décision', { groupes: ['en_attente'], initial: true }),
    etat('accorde', 'Accordé', { groupes: ['accorde'], terminal: true }),
    etat('refuse', 'Refusé', { groupes: ['refuse'], terminal: true }),
  ]),
  liste('familleOrigine', 'ecriturePatrimoine', [['FB_ecritures_patrimoine', 'origine']], [
    etat('depart', 'Épargne de départ', { groupes: ['depart'] }),
    etat('cloture', 'Résultat d’un cycle clos', { groupes: ['cloture'] }),
    etat('apport', 'Apport'),
    etat('retrait', 'Retrait', { groupes: ['sortie'] }),
  ]),
  liste('familleStatutObjectif', 'objectif', [['FB_objectifs', 'statut']], [
    etat('actif', 'En cours', { groupes: ['actif'], initial: true }),
    etat('atteint', 'Atteint', { groupes: ['atteint'] }),
    etat('abandonne', 'Abandonné', { groupes: ['abandonne'] }),
  ]),
  liste('familleTypePhoto', 'photo', [['FB_photos', 'type']], [
    etat('photo', 'Photo à date'),
    etat('cloture', 'Clôture du cycle', { groupes: ['cloture'] }),
  ]),
]);

const passages = (table, champ, chemins) => chemins.flatMap(([depuis, vers, condition]) =>
  vers.map((v) => Object.freeze({ table, champ, depuis, vers: v, condition })));

export const TRANSITIONS_FAMILLE = Object.freeze([
  ...passages('FB_membres', 'statut', [
    ['invite', ['actif', 'retire'], 'invitation acceptée ou retirée'],
    ['actif', ['retire'], 'départ du foyer'],
    ['retire', ['invite'], 'nouvelle invitation'],
  ]),
  ...passages('FB_mouvements', 'statut', [
    ['prevu', ['regle', 'ecarte', 'annule'], 'règlement, mise à l’écart ou annulation d’une prévision'],
    ['regle', ['prevu'], 'annulation d’un règlement dans un cycle ouvert'],
    ['ecarte', ['prevu'], 'rétablissement d’une occurrence écartée'],
  ]),
  ...passages('FB_projets', 'statut', [
    ['ideation', ['preparation', 'en_cours', 'abandonne'], 'avancement du projet'],
    ['preparation', ['ideation', 'en_cours', 'abandonne'], 'avancement du projet'],
    ['en_cours', ['preparation', 'termine', 'abandonne'], 'avancement du projet'],
    ['termine', ['en_cours'], 'reprise du projet'],
    ['abandonne', ['preparation'], 'reprise du projet'],
  ]),
  ...passages('FB_lots', 'statut', [['actif', ['clos'], 'fin du lot'], ['clos', ['actif'], 'reprise du lot']]),
  ...passages('FB_jalons', 'statut', [
    ['a_faire', ['en_cours', 'fait'], 'avancement de la tâche'],
    ['en_cours', ['a_faire', 'fait'], 'avancement de la tâche'],
    ['fait', ['a_faire', 'en_cours'], 'reprise de la tâche'],
  ]),
  ...passages('FB_sujets', 'statut', [['ouvert', ['clos', 'annule'], 'décision prise ou vote annulé']]),
  ...passages('FB_options', 'statut', [
    ['proposee', ['retenue', 'ecartee'], 'résultat du vote ou retrait par son auteur'],
    ['retenue', ['ecartee'], 'décision revue'],
    ['ecartee', ['proposee'], 'option remise en lice'],
  ]),
  ...passages('FB_depassements', 'statut', [['demande', ['accorde', 'refuse'], 'arbitrage d’un parent']]),
  ...passages('FB_objectifs', 'statut', [
    ['actif', ['atteint', 'abandonne'], 'suivi de l’objectif'],
    ['atteint', ['actif'], 'reprise de l’objectif'],
    ['abandonne', ['actif'], 'reprise de l’objectif'],
  ]),
]);
