// Budget Famille : ses natures d'objets et le schéma de leurs tables FB_ (`M_EXT_C_schema`) : rôles, projets, décisions, photos.
// Le budget commun, ses participants et l'épargne sont ceux des middlewares Budget et Patrimoine. Tout est rangé dans la
// partition du compte qui a créé le foyer ; `membreId` et `auteurId` désignent des participants au budget.
import { LISTES_ETATS } from '../../../../shared/produit/etats.mjs';

const parmi = (cleListe) => `enum:${LISTES_ETATS[cleListe].join('|')}`;
// `colonnes` vide : la table reçoit les colonnes communes à tout objet (dates, provenance), puis celles de `familleSchema`.
const nature = (collection, prefix, label, references = {}) => ({ collection, prefix, label, references, colonnes: {} });
const vers = (kind, required = false) => ({ kind, required });

export const familleNatures = {
  membre: nature('membres', 'fme', 'Fiche d’un membre du foyer', { participantId: vers('budgetParticipant', true) }),
  projet: nature('projets', 'fpr', 'Projet du foyer', { responsableId: vers('budgetParticipant') }),
  participant: nature('participants', 'fpp', 'Participant à un projet', { projetId: vers('projet', true), membreId: vers('budgetParticipant', true) }),
  lot: nature('lots', 'flo', 'Lot d’un projet', { projetId: vers('projet', true) }),
  jalon: nature('jalons', 'fja', 'Étape d’un projet', { projetId: vers('projet', true), lotId: vers('lot'), optionId: vers('option'), responsableId: vers('budgetParticipant') }),
  sujet: nature('sujets', 'fsu', 'Sujet de décision', { projetId: vers('projet', true), lotId: vers('lot'), auteurId: vers('budgetParticipant') }),
  option: nature('options', 'fop', 'Option proposée', { sujetId: vers('sujet', true), auteurId: vers('budgetParticipant') }),
  avis: nature('avis', 'fav', 'Avis sur une option', { optionId: vers('option', true), membreId: vers('budgetParticipant', true) }),
  vote: nature('votes', 'fvo', 'Vote', { sujetId: vers('sujet', true), optionId: vers('option', true), membreId: vers('budgetParticipant', true) }),
  depassement: nature('depassements', 'fde', 'Demande de dépassement', { projetId: vers('projet', true), sujetId: vers('sujet'), demandeurId: vers('budgetParticipant'), decideurId: vers('budgetParticipant') }),
  photo: nature('photos', 'fph', 'Photo à date', { auteurId: vers('budgetParticipant') }),
  photoLigne: nature('photoLignes', 'fpl', 'Ligne d’une photo', { photoId: vers('photo', true) }),
};

const obligatoire = (spec) => (typeof spec === 'string' ? /!$|^fk!:/.test(spec) : spec.required);
/** Une table du foyer : ses champs, ses index de recherche, ses unicités ; un champ obligatoire l'est aussi en base. */
const table = (champs, { unicites = [], checks = [], index = [] } = {}) => ({
  champs,
  checks: [
    ...checks,
    ...Object.entries(champs).filter(([, spec]) => obligatoire(spec)).map(([nom]) => ({ name: `g_FB_${nom}_present`, condition: `"${nom}" IS NOT NULL` })),
  ],
  index: index.map((field) => ({ field, parUtilisateur: true })),
  businessIndexes: unicites.map(([name, columns, where]) => ({ name, columns, unique: true, ...(where ? { where } : {}) })),
});

export const familleSchema = {
  // Ce que l'application sait d'un participant au budget : son rôle, ce qu'il voit, le poids de sa voix et son visage.
  membres: table({
    participantId: 'fk!:budgetParticipants', role: `${parmi('familleRole')}!`, vueBudget: parmi('familleVueBudget'), poidsVote: 'int>=0',
    couleur: parmi('familleCouleur'), embleme: parmi('familleEmbleme'),
  }, {
    unicites: [['FB_membres_participant_uniq', ['user_id', 'participantId']]],
  }),
  projets: table({
    titre: 'text!', description: 'text', gabarit: `${parmi('familleGabarit')}!`, statut: `${parmi('familleStatutProjet')}!`, debut: 'date', fin: 'date',
    responsableId: 'fk:budgetParticipants', enveloppeCycleCents: 'bigint>=0', enveloppePatrimoineCents: 'bigint>=0', enveloppeCagnotteCents: 'bigint>=0',
  }, { checks: [{ name: 'g_FB_projets_dates', condition: 'debut IS NULL OR fin IS NULL OR fin >= debut' }] }),
  participants: table({ projetId: 'fk!:projets', membreId: 'fk!:budgetParticipants', actif: 'boolean', cagnotteViseeCents: 'bigint>=0' }, {
    unicites: [['FB_participants_uniq', ['user_id', 'projetId', 'membreId']]],
  }),
  lots: table({ projetId: 'fk!:projets', nom: 'text!', categorie: 'text', montantCents: 'bigint>=0', statut: `${parmi('familleStatutLot')}!`, ordre: 'int' }, { index: ['projetId'] }),
  jalons: table({
    projetId: 'fk!:projets', lotId: 'fk:lots', optionId: 'fk:options', type: `${parmi('familleTypeJalon')}!`, titre: 'text!', jour: 'date', heure: 'text',
    dureeMinutes: 'int>=0', responsableId: 'fk:budgetParticipants', statut: `${parmi('familleStatutJalon')}!`, note: 'text',
  }, { index: ['projetId'] }),
  sujets: table({
    projetId: 'fk!:projets', lotId: 'fk:lots', titre: 'text!', description: 'text', mode: `${parmi('familleMode')}!`, statut: `${parmi('familleStatutSujet')}!`,
    dateLimite: 'date', quorum: 'int>=0', secret: 'boolean', consultatif: 'boolean', relanceLe: 'date', closLe: 'date', conclusion: 'text', auteurId: 'fk:budgetParticipants',
  }, { index: ['projetId'] }),
  options: table({
    sujetId: 'fk!:sujets', titre: 'text!', description: 'text', coutCents: 'bigint>=0', lien: 'text', jour: 'date', heure: 'text', dureeMinutes: 'int>=0',
    etiquettes: 'text', avantages: 'text', inconvenients: 'text', statut: `${parmi('familleStatutOption')}!`, contrePropositionDeId: 'text', auteurId: 'fk:budgetParticipants',
  }, { index: ['sujetId'] }),
  avis: table({ optionId: 'fk!:options', membreId: 'fk!:budgetParticipants', position: `${parmi('famillePosition')}`, reaction: 'text', commentaire: 'text' }, {
    unicites: [['FB_avis_uniq', ['user_id', 'optionId', 'membreId']]],
    checks: [{ name: 'g_FB_avis_veto_motive', condition: `position IS DISTINCT FROM 'veto_motive' OR btrim(coalesce(commentaire, '')) <> ''` }],
  }),
  votes: table({ sujetId: 'fk!:sujets', optionId: 'fk!:options', membreId: 'fk!:budgetParticipants', valeur: { type: 'integer', min: 0, max: 99, required: true } }, {
    unicites: [['FB_votes_uniq', ['user_id', 'optionId', 'membreId']]], index: ['sujetId'],
  }),
  depassements: table({
    projetId: 'fk!:projets', sujetId: 'fk:sujets', montantCents: 'bigint>0', motif: 'text!', statut: `${parmi('familleStatutDepassement')}!`,
    demandeurId: 'fk:budgetParticipants', decideurId: 'fk:budgetParticipants', decideLe: 'date', reponse: 'text',
  }, { index: ['projetId'] }),
  photos: table({
    type: `${parmi('familleTypePhoto')}!`, titre: 'text!', jour: 'date!', cycleCle: 'period', cycleDebut: 'date', cycleFin: 'date', resultatCents: 'bigint',
    verseCents: 'bigint', note: 'text', auteurId: 'fk:budgetParticipants',
  }, { unicites: [['FB_photos_cloture_uniq', ['user_id', 'cycleCle'], `type = 'cloture'`]] }),
  // Une photo garde les lignes telles que la base les a calculées ce jour-là ; rien ne les recalcule.
  photoLignes: table({
    photoId: 'fk!:photos', bloc: 'text!', cle: 'text!', libelle: 'text', ordre: 'int', prevuCents: 'bigint', engageCents: 'bigint', regleCents: 'bigint',
    plafondCents: 'bigint', soldeCents: 'bigint',
  }, { unicites: [['FB_photo_lignes_uniq', ['user_id', 'photoId', 'bloc', 'cle']]] }),
};
