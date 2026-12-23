// Budget Famille : les natures d'objets du foyer et le schéma de leurs tables FB_ (`M_EXT_C_schema`).
// Tout est rangé dans la partition du compte qui a créé le foyer ; `compteId` et `auteurId` désignent des comptes réels.
import { LISTES_ETATS } from '../../../../shared/produit/etats.mjs';

const parmi = (cleListe) => `enum:${LISTES_ETATS[cleListe].join('|')}`;
// `colonnes` vide : la table reçoit les colonnes communes à tout objet (dates, provenance), puis celles de `familleSchema`.
const nature = (collection, prefix, label, references = {}) => ({ collection, prefix, label, references, colonnes: {} });
const vers = (kind, required = false) => ({ kind, required });

export const familleNatures = {
  foyer: nature('foyers', 'fof', 'Foyer'),
  membre: nature('membres', 'fme', 'Membre du foyer', { foyerId: vers('foyer', true) }),
  poste: nature('postes', 'fpo', 'Poste du foyer'),
  part: nature('parts', 'fpa', 'Part de répartition', { posteId: vers('poste'), membreId: vers('membre', true) }),
  serie: nature('series', 'fse', 'Échéance régulière du foyer', { posteId: vers('poste'), payeurId: vers('membre'), membreId: vers('membre') }),
  mouvement: nature('mouvements', 'fmo', 'Mouvement du foyer', {
    posteId: vers('poste'), payeurId: vers('membre'), beneficiaireId: vers('membre'), membreId: vers('membre'),
    serieId: vers('serie'), projetId: vers('projet'), lotId: vers('lot'), jalonId: vers('jalon'),
  }),
  piece: nature('pieces', 'fpi', 'Pièce jointe', { mouvementId: vers('mouvement', true), auteurId: vers('membre') }),
  projet: nature('projets', 'fpr', 'Projet du foyer', { responsableId: vers('membre') }),
  participant: nature('participants', 'fpp', 'Participant à un projet', { projetId: vers('projet', true), membreId: vers('membre', true) }),
  lot: nature('lots', 'flo', 'Lot d’un projet', { projetId: vers('projet', true) }),
  jalon: nature('jalons', 'fja', 'Étape d’un projet', { projetId: vers('projet', true), lotId: vers('lot'), optionId: vers('option'), responsableId: vers('membre') }),
  sujet: nature('sujets', 'fsu', 'Sujet de décision', { projetId: vers('projet', true), lotId: vers('lot'), auteurId: vers('membre') }),
  option: nature('options', 'fop', 'Option proposée', { sujetId: vers('sujet', true), auteurId: vers('membre') }),
  avis: nature('avis', 'fav', 'Avis sur une option', { optionId: vers('option', true), membreId: vers('membre', true) }),
  vote: nature('votes', 'fvo', 'Vote', { sujetId: vers('sujet', true), optionId: vers('option', true), membreId: vers('membre', true) }),
  depassement: nature('depassements', 'fde', 'Demande de dépassement', { projetId: vers('projet', true), sujetId: vers('sujet'), demandeurId: vers('membre'), decideurId: vers('membre') }),
  ecriturePatrimoine: nature('ecrituresPatrimoine', 'fep', 'Écriture du patrimoine familial', { objectifId: vers('objectif'), photoId: vers('photo') }),
  objectif: nature('objectifs', 'fob', 'Objectif d’épargne du foyer', { projetId: vers('projet') }),
  photo: nature('photos', 'fph', 'Photo à date', { auteurId: vers('membre') }),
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
  foyers: table({
    nom: 'text!', devise: 'text!', ancrage: { type: 'integer', min: 1, max: 28, required: true }, demarrage: 'date!', cle: `${parmi('familleCle')}!`,
    argentDePoche: 'boolean',
  }, { unicites: [['FB_foyers_un_par_compte', ['user_id']]] }),
  membres: table({
    foyerId: 'fk!:foyers', nom: 'text!', role: `${parmi('familleRole')}!`, statut: `${parmi('familleStatutMembre')}!`,
    compteId: 'text', codeInvitation: 'text', contribue: 'boolean', revenuMensuelCents: 'bigint>=0', contributionFixeCents: 'bigint>=0',
    vueBudget: parmi('familleVueBudget'), argentDePocheCents: 'bigint>=0', poidsVote: 'int>=0',
  }, {
    // Un compte n'est membre actif que d'un seul foyer, toutes partitions confondues ; un code ne sert qu'à une invitation.
    unicites: [
      ['FB_membres_compte_actif_uniq', ['compteId'], `statut = 'actif' AND "compteId" IS NOT NULL`],
      ['FB_membres_code_uniq', ['codeInvitation'], '"codeInvitation" IS NOT NULL'],
    ],
    checks: [{ name: 'g_FB_membres_actif_rattache', condition: `statut <> 'invite' OR "codeInvitation" IS NOT NULL` }],
  }),
  postes: table({
    nom: 'text!', sens: `${parmi('familleSens')}!`, groupe: 'text', standard: 'boolean', plafondCents: 'bigint>=0', regle: parmi('familleCle'),
    archive: 'boolean', ordre: 'int',
  }),
  parts: table({ posteId: 'fk:postes', membreId: 'fk!:membres', part: 'numeric:0..100' }, {
    unicites: [['FB_parts_poste_membre_uniq', ['user_id', 'posteId', 'membreId'], '"posteId" IS NOT NULL'], ['FB_parts_foyer_membre_uniq', ['user_id', 'membreId'], '"posteId" IS NULL']],
  }),
  series: table({
    libelle: 'text!', sens: `${parmi('familleSens')}!`, montantCents: 'bigint>0', cadence: `${parmi('familleCadence')}!`, debut: 'date!', fin: 'date',
    posteId: 'fk:postes', payeurId: 'fk:membres', membreId: 'fk:membres', arretee: 'boolean',
  }, { checks: [{ name: 'g_FB_series_dates', condition: 'fin IS NULL OR fin >= debut' }] }),
  mouvements: table({
    nature: `${parmi('familleNature')}!`, libelle: 'text!', montantCents: 'bigint>0', montantRegleCents: 'bigint>0', statut: `${parmi('familleStatutMouvement')}!`,
    datePrevue: 'date!', datePaiement: 'date', dateImputation: 'date', posteId: 'fk:postes', payeurId: 'fk:membres', beneficiaireId: 'fk:membres',
    membreId: 'fk:membres', regle: parmi('familleCle'), prive: 'boolean', serieId: 'fk:series', occurrence: 'date', projetId: 'fk:projets', lotId: 'fk:lots',
    jalonId: 'fk:jalons', source: `${parmi('familleSource')}!`, note: 'text', motif: 'text', auteurId: 'fk:membres',
  }, {
    unicites: [['FB_mouvements_occurrence_uniq', ['user_id', 'serieId', 'occurrence'], '"serieId" IS NOT NULL']],
    checks: [
      { name: 'g_FB_mouvements_reglement', condition: `statut <> 'regle' OR ("datePaiement" IS NOT NULL AND "dateImputation" IS NOT NULL AND "montantRegleCents" IS NOT NULL)` },
      { name: 'g_FB_mouvements_occurrence', condition: '("serieId" IS NULL) = (occurrence IS NULL)' },
      { name: 'g_FB_mouvements_prive', condition: 'prive IS NOT TRUE OR "membreId" IS NOT NULL' },
      { name: 'g_FB_mouvements_lot', condition: '"lotId" IS NULL OR "projetId" IS NOT NULL' },
    ],
    index: ['projetId', 'lotId'],
  }),
  pieces: table({ mouvementId: 'fk!:mouvements', type: `${parmi('familleTypePiece')}!`, libelle: 'text!', contenu: 'text!', auteurId: 'fk:membres' }),
  projets: table({
    titre: 'text!', description: 'text', gabarit: `${parmi('familleGabarit')}!`, statut: `${parmi('familleStatutProjet')}!`, debut: 'date', fin: 'date',
    responsableId: 'fk:membres', enveloppeCycleCents: 'bigint>=0', enveloppePatrimoineCents: 'bigint>=0', enveloppeCagnotteCents: 'bigint>=0',
  }, { checks: [{ name: 'g_FB_projets_dates', condition: 'debut IS NULL OR fin IS NULL OR fin >= debut' }] }),
  participants: table({ projetId: 'fk!:projets', membreId: 'fk!:membres', actif: 'boolean', cagnotteViseeCents: 'bigint>=0' }, {
    unicites: [['FB_participants_uniq', ['user_id', 'projetId', 'membreId']]],
  }),
  lots: table({ projetId: 'fk!:projets', nom: 'text!', categorie: 'text', montantCents: 'bigint>=0', statut: `${parmi('familleStatutLot')}!`, ordre: 'int' }, { index: ['projetId'] }),
  jalons: table({
    projetId: 'fk!:projets', lotId: 'fk:lots', optionId: 'fk:options', type: `${parmi('familleTypeJalon')}!`, titre: 'text!', jour: 'date', heure: 'text',
    dureeMinutes: 'int>=0', responsableId: 'fk:membres', statut: `${parmi('familleStatutJalon')}!`, note: 'text',
  }, { index: ['projetId'] }),
  sujets: table({
    projetId: 'fk!:projets', lotId: 'fk:lots', titre: 'text!', description: 'text', mode: `${parmi('familleMode')}!`, statut: `${parmi('familleStatutSujet')}!`,
    dateLimite: 'date', quorum: 'int>=0', secret: 'boolean', consultatif: 'boolean', relanceLe: 'date', closLe: 'date', conclusion: 'text', auteurId: 'fk:membres',
  }, { index: ['projetId'] }),
  options: table({
    sujetId: 'fk!:sujets', titre: 'text!', description: 'text', coutCents: 'bigint>=0', lien: 'text', jour: 'date', heure: 'text', dureeMinutes: 'int>=0',
    etiquettes: 'text', avantages: 'text', inconvenients: 'text', statut: `${parmi('familleStatutOption')}!`, contrePropositionDeId: 'text', auteurId: 'fk:membres',
  }, { index: ['sujetId'] }),
  avis: table({ optionId: 'fk!:options', membreId: 'fk!:membres', position: `${parmi('famillePosition')}`, reaction: 'text', commentaire: 'text' }, {
    unicites: [['FB_avis_uniq', ['user_id', 'optionId', 'membreId']]],
    checks: [{ name: 'g_FB_avis_veto_motive', condition: `position IS DISTINCT FROM 'veto_motive' OR btrim(coalesce(commentaire, '')) <> ''` }],
  }),
  votes: table({ sujetId: 'fk!:sujets', optionId: 'fk!:options', membreId: 'fk!:membres', valeur: { type: 'integer', min: 0, max: 99, required: true } }, {
    unicites: [['FB_votes_uniq', ['user_id', 'optionId', 'membreId']]], index: ['sujetId'],
  }),
  depassements: table({
    projetId: 'fk!:projets', sujetId: 'fk:sujets', montantCents: 'bigint>0', motif: 'text!', statut: `${parmi('familleStatutDepassement')}!`,
    demandeurId: 'fk:membres', decideurId: 'fk:membres', decideLe: 'date', reponse: 'text',
  }, { index: ['projetId'] }),
  ecrituresPatrimoine: table({
    origine: `${parmi('familleOrigine')}!`, libelle: 'text!', montantCents: 'bigint', jour: 'date!', objectifId: 'fk:objectifs', photoId: 'fk:photos', auteurId: 'fk:membres',
  }),
  objectifs: table({ nom: 'text!', cibleCents: 'bigint>0', echeance: 'date', projetId: 'fk:projets', statut: `${parmi('familleStatutObjectif')}!` }),
  photos: table({
    type: `${parmi('familleTypePhoto')}!`, titre: 'text!', jour: 'date!', cycleCle: 'period', cycleDebut: 'date', cycleFin: 'date', resultatCents: 'bigint',
    verseCents: 'bigint', note: 'text', auteurId: 'fk:membres',
  }, { unicites: [['FB_photos_cloture_uniq', ['user_id', 'cycleCle'], `type = 'cloture'`]] }),
  // Une photo garde les lignes telles que la base les a calculées ce jour-là ; rien ne les recalcule.
  photoLignes: table({
    photoId: 'fk!:photos', bloc: 'text!', cle: 'text!', libelle: 'text', ordre: 'int', prevuCents: 'bigint', engageCents: 'bigint', regleCents: 'bigint',
    plafondCents: 'bigint', soldeCents: 'bigint',
  }, { unicites: [['FB_photo_lignes_uniq', ['user_id', 'photoId', 'bloc', 'cle']]] }),
};
