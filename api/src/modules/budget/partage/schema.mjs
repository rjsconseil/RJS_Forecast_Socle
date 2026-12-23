// Budget partagé : ses natures et ses colonnes. Un budget partagé, ses postes, ses échéances et ses mouvements sont des
// lignes des tables communes du module Budget, marquées `shared` ; seuls ses participants, leurs pourcentages, les pièces
// jointes et les clôtures ont leur propre table.
import { LISTES_ETATS } from '../../../../../shared/produit/etats.mjs';

const parmi = (cleListe) => `enum:${LISTES_ETATS[cleListe].join('|')}`;
const vers = (kind, required = false) => ({ kind, required });
const nature = (collection, prefix, label, references) => ({ collection, prefix, label, references, colonnes: {} });

/** Liens vers un participant, ajoutés aux natures communes. */
export const LIENS_PARTAGES = Object.freeze({
  operation: { payerId: vers('budgetParticipant'), beneficiaryId: vers('budgetParticipant'), participantId: vers('budgetParticipant'), authorId: vers('budgetParticipant') },
  recurrence: { payerId: vers('budgetParticipant'), participantId: vers('budgetParticipant') },
});

export const partageNatures = {
  budgetParticipant: nature('budgetParticipants', 'bpa', 'Participant à un budget partagé', { budgetId: vers('budget', true) }),
  budgetShare: nature('budgetShares', 'bps', 'Part de répartition', { budgetId: vers('budget', true), costCenterId: vers('costCenter'), participantId: vers('budgetParticipant', true) }),
  operationAttachment: nature('operationAttachments', 'opa', 'Pièce jointe', { operationId: vers('operation', true), authorId: vers('budgetParticipant') }),
  budgetClosure: nature('budgetClosures', 'bcl', 'Cycle clos d’un budget partagé', { budgetId: vers('budget', true), authorId: vers('budgetParticipant') }),
  budgetClosureDue: nature('budgetClosureDues', 'bcd', 'Part due figée à la clôture', { closureId: vers('budgetClosure', true), participantId: vers('budgetParticipant', true) }),
};

const obligatoire = (spec) => typeof spec === 'string' && /!$|^fk!:/.test(spec);
const table = (nom, champs, { unicites = [], checks = [], index = [] } = {}) => ({
  champs,
  checks: [
    ...checks.map(([suffixe, condition]) => ({ name: `g_${nom}_${suffixe}`, condition })),
    ...Object.entries(champs).filter(([, spec]) => obligatoire(spec)).map(([champ]) => ({ name: `g_${nom}_${champ}_present`, condition: `"${champ}" IS NOT NULL` })),
  ],
  index: index.map((field) => ({ field, parUtilisateur: true })),
  businessIndexes: unicites.map(([suffixe, columns, where]) => ({ name: `${nom}_${suffixe}`, columns, unique: true, ...(where ? { where } : {}) })),
});

export const partageSchema = {
  budgets: table('MB_budgets', {
    shared: 'boolean', anchorDay: 'int:1..28', startDate: 'date', sharingRule: parmi('partageCle'), pocketMoney: 'boolean', currency: 'text',
  }, {
    unicites: [['partage_uniq', ['user_id'], 'shared']],
    checks: [
      ['partage_complet', `shared IS NOT TRUE OR ("anchorDay" IS NOT NULL AND "startDate" IS NOT NULL AND "sharingRule" IS NOT NULL AND currency IS NOT NULL)`],
      // Un budget de vie ou de projet a toujours sa racine dans le noyau ; un budget partagé n'en a pas.
      ['racine', 'shared OR "coreProjectId" IS NOT NULL'],
      ['partage_role', `(shared IS TRUE) = (role IS NOT DISTINCT FROM 'shared')`],
    ],
  }),
  costCenters: table('MB_cost_centers', { shared: 'boolean', group: 'text', standard: 'boolean', sharingRule: parmi('partageCle') }, {
    checks: [['partage', 'shared IS NOT TRUE OR ("budgetId" IS NOT NULL AND label IS NOT NULL AND direction IS NOT NULL)'], ['plafond', '"capCents" IS NULL OR "capCents" >= 0']],
  }),
  recurrences: table('MB_recurrences', { shared: 'boolean', payerId: 'text', participantId: 'text' }, {
    checks: [['trimestre', `cadence IS DISTINCT FROM 'quarterly' OR shared IS TRUE`]],
  }),
  operations: table('MQ_operations', {
    shared: 'boolean', nature: parmi('partageNature'), payerId: 'text', beneficiaryId: 'text', participantId: 'text', authorId: 'text',
    sharingRule: parmi('partageCle'), private: 'boolean', skipped: 'boolean', paymentSource: parmi('partageSource'), projectRef: 'text', lineRef: 'text',
  }, {
    unicites: [['partage_occurrence_uniq', ['user_id', 'recurrenceId', 'occurrenceDate'], 'shared AND "recurrenceId" IS NOT NULL']],
    checks: [
      ['partage', `shared IS NOT TRUE OR (nature IS NOT NULL AND "paymentSource" IS NOT NULL AND "amountCents" > 0 AND date IS NOT NULL AND status IS NOT NULL)`],
      ['partage_sens', `shared IS NOT TRUE OR direction = CASE WHEN nature IN ('recette', 'versement') THEN 'income' ELSE 'charge' END`],
      ['partage_reglement', `shared IS NOT TRUE OR status <> 'realized' OR ("realizedDate" IS NOT NULL AND "accountingDate" IS NOT NULL AND "realizedAmountCents" > 0)`],
      ['partage_occurrence', 'shared IS NOT TRUE OR ("recurrenceId" IS NULL) = ("occurrenceDate" IS NULL)'],
      ['partage_prive', 'private IS NOT TRUE OR "participantId" IS NOT NULL'],
      ['partage_ligne', '"lineRef" IS NULL OR "projectRef" IS NOT NULL'],
      ['partage_ecart', `skipped IS NOT TRUE OR status = 'cancelled'`],
    ],
    index: ['projectRef', 'lineRef'],
  }),
  budgetParticipants: table('MB_budget_participants', {
    budgetId: 'fk!:budgets', label: 'text!', status: `${parmi('partageStatutParticipant')}!`, accountId: 'text', invitationCode: 'text', contributes: 'boolean',
    monthlyIncomeCents: 'bigint>=0', fixedShareCents: 'bigint>=0', pocketMoneyCents: 'bigint>=0',
  }, {
    // Un compte ne participe activement qu'à un seul budget partagé, toutes partitions confondues ; un code ne sert qu'à une invitation.
    unicites: [['compte_actif_uniq', ['accountId'], `status = 'actif' AND "accountId" IS NOT NULL`], ['code_uniq', ['invitationCode'], '"invitationCode" IS NOT NULL']],
    checks: [['invite_avec_code', `status <> 'invite' OR "invitationCode" IS NOT NULL`]],
  }),
  budgetShares: table('MB_budget_shares', { budgetId: 'fk!:budgets', costCenterId: 'fk:costCenters', participantId: 'fk!:budgetParticipants', pct: 'numeric:0..100' }, {
    unicites: [
      ['poste_uniq', ['user_id', 'costCenterId', 'participantId'], '"costCenterId" IS NOT NULL'],
      ['budget_uniq', ['user_id', 'budgetId', 'participantId'], '"costCenterId" IS NULL'],
    ],
  }),
  // Pas de lien en base vers MQ_operations : il lui faudrait un index de plus sur la table la plus écrite ; la nature le vérifie.
  operationAttachments: table('MB_operation_attachments', {
    operationId: 'text!', type: `${parmi('partageTypePiece')}!`, label: 'text!', content: 'text!', authorId: 'fk:budgetParticipants',
  }),
  budgetClosures: table('MB_budget_closures', {
    budgetId: 'fk!:budgets', periodKey: 'period!', startDate: 'date!', endDate: 'date!', resultCents: 'bigint!', note: 'text', authorId: 'fk:budgetParticipants',
  }, { unicites: [['periode_uniq', ['user_id', 'budgetId', 'periodKey']]] }),
  // La part due de chacun, telle que la base l'a calculée à la clôture ; rien ne la recalcule ensuite.
  budgetClosureDues: table('MB_budget_closure_dues', {
    closureId: 'fk!:budgetClosures', participantId: 'fk!:budgetParticipants', dueCents: 'bigint!', dueRealizedCents: 'bigint!',
  }, { unicites: [['uniq', ['user_id', 'closureId', 'participantId']]] }),
};
