// Du contrat du budget partagé (en français, en centimes) aux colonnes communes du module Budget, et retour. Tout le
// service parle du contrat ; ce fichier est le seul à connaître les colonnes.
import { ETATS, PREDICATS_ETATS, estDansGroupe } from '../../../../../shared/produit/etats.mjs';
import { traduire } from '../../../produit/traduction.mjs';

const S = ETATS.statutMouvement;
const M = ETATS.partageStatutMouvement;
const N = ETATS.partageNature;

const sensDe = (direction) => (direction === ETATS.sens.income ? ETATS.partageSens.recette : ETATS.partageSens.depense);
const directionDe = (sens) => (sens === ETATS.partageSens.recette ? ETATS.sens.income : ETATS.sens.charge);
const lireSens = { lire: (o) => ({ sens: sensDe(o.direction) }), ecrire: (m) => (m.sens ? { direction: directionDe(m.sens) } : {}) };

export const FOYER = traduire({ nom: 'name', devise: 'currency', cle: 'sharingRule', argentDePoche: 'pocketMoney' });

/** Le cadre des cycles du budget (sa liaison de cycle). */
export const CADRE = Object.freeze({ ancrage: 'anchorDay', demarrage: 'startDate' });

export const PARTICIPANT = traduire({
  budgetId: 'budgetId', nom: 'label', statut: 'status', compteId: 'accountId', codeInvitation: 'invitationCode', contribue: 'contributes',
  revenuMensuelCents: 'monthlyIncomeCents', contributionFixeCents: 'fixedShareCents', argentDePocheCents: 'pocketMoneyCents',
});

export const POSTE = traduire({ nom: 'label', groupe: 'group', standard: 'standard', regle: 'sharingRule', archive: 'archived', ordre: 'order' }, lireSens);

export const PART = traduire({ posteId: 'costCenterId', membreId: 'participantId', part: 'pct' });

/** Une échéance arrêtée porte le jour de son arrêt. */
export const SERIE = traduire({
  libelle: 'label', montantCents: 'amountCents', cadence: 'cadence', debut: 'firstDate', fin: 'endDate', posteId: 'costCenterId', payeurId: 'payerId', membreId: 'participantId',
  arreteeLe: 'cancelledAt',
}, { lire: (o) => ({ ...lireSens.lire(o), arretee: Boolean(o.cancelledAt) }), ecrire: lireSens.ecrire });

const statutDe = (o) => (PREDICATS_ETATS.estMouvementRegle(o.status) ? M.regle : PREDICATS_ETATS.estMouvementAnnule(o.status) ? (o.skipped ? M.ecarte : M.annule) : M.prevu);
/** Écarté et annulé sont deux annulations : la première se rétablit. */
const statutEnBase = (statut) => ({
  status: statut === M.regle ? S.realized : statut === M.prevu ? S.planned : S.cancelled, skipped: statut === M.ecarte,
});

export const MOUVEMENT = traduire({
  nature: 'nature', libelle: 'label', montantCents: 'amountCents', montantRegleCents: 'realizedAmountCents', datePrevue: 'date', datePaiement: 'realizedDate',
  dateImputation: 'accountingDate', posteId: 'costCenterId', payeurId: 'payerId', beneficiaireId: 'beneficiaryId', membreId: 'participantId', regle: 'sharingRule',
  prive: 'private', serieId: 'recurrenceId', occurrence: 'occurrenceDate', projetId: 'projectRef', lotId: 'lineRef', note: 'note',
  motif: 'cancelReason', auteurId: 'authorId',
}, {
  // Ce qui paie : la source du règlement, sinon celle qui était choisie à la saisie. Une occurrence attendue sort du cycle.
  lire: (o) => ({ statut: statutDe(o), source: o.fundingSource ?? o.plannedFundingSource ?? ETATS.partageSource.cycle }),
  ecrire: (m) => ({
    ...(m.source ? { plannedFundingSource: m.source } : {}),
    ...(m.statut ? { fundingSource: m.statut === M.regle ? m.source : null } : {}),
    ...(m.statut ? statutEnBase(m.statut) : {}),
    ...(m.nature ? { direction: directionDe(m.nature === N.recette || m.nature === N.versement ? ETATS.partageSens.recette : ETATS.partageSens.depense) } : {}),
  }),
});

export const PIECE = traduire({ mouvementId: 'operationId', type: 'type', libelle: 'label', contenu: 'content', auteurId: 'authorId' });

export const CLOTURE = traduire({ budgetId: 'budgetId', cycleCle: 'periodKey', cycleDebut: 'periodStart', cycleFin: 'periodEnd', resultatCents: 'resultCents', note: 'note', auteurId: 'authorId' });

/** Le statut d'un mouvement, dans le vocabulaire du contrat, est-il d'un groupe de la liste `partageStatutMouvement` ? */
const GROUPES = Object.freeze({ compte: [M.prevu, M.regle], ouvert: [M.prevu], regle: [M.regle], ecarte: [M.ecarte], annule: [M.annule] });
export const statutDans = (mouvement, groupe) => GROUPES[groupe].includes(mouvement.statut);
export const natureDans = (nature, groupe) => estDansGroupe('MQ_operations', 'nature', nature, groupe);
export const sourceDans = (source, groupe) => estDansGroupe('MQ_operations', 'fundingSource', source, groupe);
export const participantDans = (participant, groupe) => estDansGroupe('MB_budget_participants', 'status', participant.statut, groupe);
