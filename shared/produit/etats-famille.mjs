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
  liste('familleVueBudget', 'membre', [['FB_membres', 'vueBudget']], [
    etat('synthese', 'Synthèse'),
    etat('complete', 'Budget complet', { groupes: ['complete'] }),
  ]),
  // Le visage de chacun : une couleur, et un emblème si la personne en choisit un (sinon son initiale).
  liste('familleCouleur', 'membre', [['FB_membres', 'couleur']], [
    etat('azur', 'Azur'),
    etat('corail', 'Corail'),
    etat('menthe', 'Menthe'),
    etat('soleil', 'Soleil'),
    etat('rose', 'Rose'),
    etat('sapin', 'Sapin'),
    etat('violet', 'Violet'),
    etat('cerise', 'Cerise'),
  ]),
  liste('familleEmbleme', 'membre', [['FB_membres', 'embleme']], [
    etat('renard', 'Renard'),
    etat('panda', 'Panda'),
    etat('hibou', 'Hibou'),
    etat('tortue', 'Tortue'),
    etat('papillon', 'Papillon'),
    etat('dauphin', 'Dauphin'),
    etat('lion', 'Lion'),
    etat('lapin', 'Lapin'),
    etat('chat', 'Chat'),
    etat('chien', 'Chien'),
    etat('licorne', 'Licorne'),
    etat('ours', 'Ours'),
    etat('tournesol', 'Tournesol'),
    etat('ballon', 'Ballon'),
    etat('guitare', 'Guitare'),
    etat('fusee', 'Fusée'),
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
    etat('neutre', 'Sans avis', { groupes: ['neutre'] }),
    etat('reserve', 'Contre', { groupes: ['reserve'] }),
    etat('veto_motive', 'Veto motivé', { groupes: ['veto'] }),
  ]),
  liste('familleStatutDepassement', 'depassement', [['FB_depassements', 'statut']], [
    etat('demande', 'En attente de décision', { groupes: ['en_attente'], initial: true }),
    etat('accorde', 'Accordé', { groupes: ['accorde'], terminal: true }),
    etat('refuse', 'Refusé', { groupes: ['refuse'], terminal: true }),
  ]),
  liste('familleTypePhoto', 'photo', [['FB_photos', 'type']], [
    etat('photo', 'Photo à date'),
    etat('cloture', 'Clôture du cycle', { groupes: ['cloture'] }),
    etat('conseil', 'Conseil de famille', { groupes: ['conseil'] }),
  ]),
]);

const passages = (table, champ, chemins) => chemins.flatMap(([depuis, vers, condition]) =>
  vers.map((v) => Object.freeze({ table, champ, depuis, vers: v, condition })));

export const TRANSITIONS_FAMILLE = Object.freeze([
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
]);
