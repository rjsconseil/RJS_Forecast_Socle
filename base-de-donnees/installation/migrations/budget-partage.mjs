// CODE D'INSTALLATION DE LA BASE — Migration du budget partagé (version 1.3) :
//   Budget Famille 1.2 gardait son budget commun et son épargne dans ses propres tables FB_. Ils rejoignent les tables communes
//   des middlewares Budget (MB_, MQ_) et Patrimoine (PT_), marqués `shared`. FB_membres ne garde que le rôle, la vue et la voix.
//   Un identifiant porte le préfixe de sa nature : chaque ligne reprise garde son numéro et change de préfixe, partout où on la cite.
import { existe } from './introspection.mjs';
import { q } from '../../../m_moteur/api/m_storage/m_table_names.mjs';

/** L'identifiant repris d'une ligne : même numéro, préfixe de sa nouvelle nature. */
const PREFIXES = { bud: 'fof', bpa: 'fme', cc: 'fpo', bps: 'fpa', rec: 'fse', op: 'fmo', opa: 'fpi', cap: 'fep', obj: 'fob', clo: 'fph', bcd: 'fpl' };
const repris = (vers, expression) => `regexp_replace(${expression}, '^${PREFIXES[vers]}_', '${vers}_')`;
const membre = (colonne) => repris('bpa', `a.${q(colonne)}`);
const FOYER = `(SELECT ${repris('bud', 'f.id')} FROM "FB_foyers" f WHERE f.user_id = a.user_id)`;
/** Le cadre des cycles du foyer et le plafond d'un poste portent le numéro de ce qu'ils règlent. */
const CADRE = `(SELECT regexp_replace(f.id, '^fof_', 'cyc_') FROM "FB_foyers" f WHERE f.user_id = a.user_id)`;
const PATRIMOINE = `(SELECT regexp_replace(f.id, '^fof_', 'pat_') FROM "FB_foyers" f WHERE f.user_id = a.user_id)`;
const SENS = (recette) => `CASE WHEN ${recette} THEN 'income' ELSE 'charge' END`;

/** Chaque reprise : la table d'arrivée, celle de départ, l'identifiant et la valeur de chaque colonne. */
const REPRISES = [
  { vers: 'MB_budgets', de: 'FB_foyers', id: repris('bud', 'a.id'), valeurs: {
    shared: 'true', role: `'shared'`, name: 'a.nom', currency: 'a.devise', sharingRule: 'a.cle', pocketMoney: 'a."argentDePoche"',
  } },
  { vers: 'M_cycle_links', de: 'FB_foyers', id: `regexp_replace(a.id, '^fof_', 'cyc_')`, valeurs: {
    shared: 'true', budgetId: repris('bud', 'a.id'), frequency: `'monthly'`, anchorDay: 'a.ancrage', startDate: 'a.demarrage', state: `'active'`,
  } },
  { vers: 'PT_patrimoines', de: 'FB_foyers', id: `regexp_replace(a.id, '^fof_', 'pat_')`, valeurs: {
    shared: 'true', label: `'Épargne partagée'`, principalBudgetId: repris('bud', 'a.id'),
  } },
  { vers: 'MB_budget_participants', de: 'FB_membres', id: repris('bpa', 'a.id'), valeurs: {
    budgetId: repris('bud', 'a."foyerId"'), label: 'a.nom', status: 'a.statut', accountId: 'a."compteId"', invitationCode: 'a."codeInvitation"', contributes: 'a.contribue',
    monthlyIncomeCents: 'a."revenuMensuelCents"', fixedShareCents: 'a."contributionFixeCents"', pocketMoneyCents: 'a."argentDePocheCents"',
  } },
  { vers: 'FB_membres', de: 'FB_membres', id: 'a.id', valeurs: { participantId: repris('bpa', 'a.id'), role: 'a.role', vueBudget: 'a."vueBudget"', poidsVote: 'a."poidsVote"' } },
  { vers: 'MB_cost_centers', de: 'FB_postes', id: repris('cc', 'a.id'), valeurs: {
    shared: 'true', budgetId: FOYER, label: 'a.nom', direction: SENS(`a.sens = 'recette'`), group: 'a.groupe', standard: 'a.standard',
    sharingRule: 'a.regle', archived: 'a.archive', order: 'a.ordre',
  } },
  { vers: 'M_budget_caps', de: 'FB_postes', id: `regexp_replace(a.id, '^fpo_', 'bcap_')`, filtre: 'a."plafondCents" IS NOT NULL', valeurs: {
    budgetId: FOYER, costCenterRef: repris('cc', 'a.id'), capCents: 'a."plafondCents"', state: `'active'`,
  } },
  { vers: 'MB_budget_shares', de: 'FB_parts', id: repris('bps', 'a.id'), valeurs: {
    budgetId: FOYER, costCenterId: repris('cc', 'a."posteId"'), participantId: membre('membreId'), pct: 'a.part',
  } },
  // Une échéance arrêtée porte le jour de son arrêt : celui de sa dernière modification.
  { vers: 'MB_recurrences', de: 'FB_series', id: repris('rec', 'a.id'), valeurs: {
    shared: 'true', budgetId: FOYER, label: 'a.libelle', direction: SENS(`a.sens = 'recette'`), amountCents: 'a."montantCents"', cadence: 'a.cadence', firstDate: 'a.debut', endDate: 'a.fin',
    costCenterId: repris('cc', 'a."posteId"'), payerId: membre('payeurId'), participantId: membre('membreId'),
    cancelledAt: 'CASE WHEN a.arretee THEN coalesce(a."updatedAt", a."createdAt")::date END',
  } },
  { vers: 'MQ_operations', de: 'FB_mouvements', id: repris('op', 'a.id'), valeurs: {
    shared: 'true', budgetId: FOYER, nature: 'a.nature', direction: SENS(`a.nature IN ('recette', 'versement')`), label: 'a.libelle', amountCents: 'a."montantCents"',
    realizedAmountCents: 'a."montantRegleCents"', status: `CASE a.statut WHEN 'regle' THEN 'realized' WHEN 'prevu' THEN 'planned' ELSE 'cancelled' END`, skipped: `a.statut = 'ecarte'`,
    date: 'a."datePrevue"', realizedDate: 'a."datePaiement"', accountingDate: 'a."dateImputation"', costCenterId: repris('cc', 'a."posteId"'), payerId: membre('payeurId'),
    beneficiaryId: membre('beneficiaireId'), participantId: membre('membreId'), sharingRule: 'a.regle', private: 'a.prive', recurrenceId: repris('rec', 'a."serieId"'),
    occurrenceDate: 'a.occurrence', projectRef: 'a."projetId"', lineRef: 'a."lotId"', plannedFundingSource: 'a.source',
    fundingSource: `CASE WHEN a.statut = 'regle' THEN a.source END`, note: 'a.note', cancelReason: 'a.motif', authorId: membre('auteurId'),
  } },
  { vers: 'MB_operation_attachments', de: 'FB_pieces', id: repris('opa', 'a.id'), valeurs: {
    operationId: repris('op', 'a."mouvementId"'), type: 'a.type', label: 'a.libelle', content: 'a.contenu', authorId: membre('auteurId'),
  } },
  // Un cycle clos était une photo de type « clôture » : la photo reste à l'application, la clôture passe au budget.
  { vers: 'M_closures', de: 'FB_photos', id: repris('clo', 'a.id'), filtre: `a.type = 'cloture'`, valeurs: {
    shared: 'true', cycleLinkId: CADRE, budgetId: FOYER, periodKey: 'a."cycleCle"', periodStart: 'a."cycleDebut"', periodEnd: 'a."cycleFin"', resultCents: 'a."resultatCents"', note: 'a.note', authorId: membre('auteurId'),
  } },
  { vers: 'MB_budget_closure_dues', de: 'FB_photo_lignes', id: repris('bcd', 'a.id'),
    filtre: `a.bloc = 'membre' AND EXISTS (SELECT 1 FROM "FB_photos" p WHERE (p.user_id, p.id) = (a.user_id, a."photoId") AND p.type = 'cloture')`, valeurs: {
      closureId: repris('clo', 'a."photoId"'), participantId: membre('cle'), dueCents: 'coalesce(a."prevuCents", 0)', dueRealizedCents: 'coalesce(a."engageCents", 0)',
    } },
  { vers: 'PT_life_goals', de: 'FB_objectifs', id: repris('obj', 'a.id'), valeurs: {
    shared: 'true', removed: 'false', patrimoineId: PATRIMOINE, label: 'a.nom', targetTodayCents: 'a."cibleCents"', date: 'a.echeance', projectRef: 'a."projetId"', status: 'a.statut',
  } },
  { vers: 'PT_capitalizations', de: 'FB_ecritures_patrimoine', id: repris('cap', 'a.id'), valeurs: {
    shared: 'true', patrimoineId: PATRIMOINE, origin: 'a.origine', label: 'a.libelle', amountCents: 'a."montantCents"', date: 'a.jour', goalId: repris('obj', 'a."objectifId"'),
    sourceKind: `CASE WHEN a."photoId" IS NOT NULL THEN 'closure' END`, sourceId: repris('clo', 'a."photoId"'), authorId: membre('auteurId'),
  } },
];

/** Colonnes des tables gardées par l'application qui désignaient un membre : elles désignent un participant au budget. Les projets et
 * leurs dépassements sont réécrits par `financement-partage`. */
const DESIGNATIONS = {
  FB_participants: ['membreId'], FB_jalons: ['responsableId'], FB_sujets: ['auteurId'], FB_options: ['auteurId'],
  FB_avis: ['membreId'], FB_votes: ['membreId'], FB_photos: ['auteurId'],
};

/** Natures reprises : ancienne et nouvelle, pour les réponses gardées des demandes déjà traitées (une demande rejouée rend la même). */
const NATURES = [
  ['fof', 'bud', 'foyer', 'budget'], ['fme', 'bpa', 'membre', 'budgetParticipant'], ['fpo', 'cc', 'poste', 'costCenter'], ['fpa', 'bps', 'part', 'budgetShare'],
  ['fse', 'rec', 'serie', 'recurrence'], ['fmo', 'op', 'mouvement', 'operation'], ['fpi', 'opa', 'piece', 'operationAttachment'],
  ['fep', 'cap', 'ecriturePatrimoine', 'capitalization'], ['fob', 'obj', 'objectif', 'lifeGoal'],
];

/** Reprend une table : lit les lignes traduites dans l'ancienne base, les écrit dans la neuve avec leur provenance. */
export async function reprendre(ancienne, neuve, { vers, de, id, filtre = 'true', valeurs }) {
  const champs = { id, user_id: 'a.user_id', revision: 'a.revision', createdAt: 'a."createdAt"', updatedAt: 'a."updatedAt"', ...valeurs };
  // Les métadonnées d'une ancienne base portent encore leur nom français.
  const meta = (await existe(ancienne, 'M_object_meta')) ? 'M_object_meta' : 'M_objet_meta';
  const { rows: [{ lignes, lot }] } = await ancienne.query(`
    SELECT count(*)::integer AS lignes, jsonb_agg(to_jsonb(x) ORDER BY x."@ord")::text AS lot
    FROM (SELECT ${Object.entries(champs).map(([colonne, valeur]) => `${valeur} AS ${q(colonne)}`).join(', ')},
                 a.ord AS "@ord", m.provenance AS "@provenance", m."lastChange" AS "@lastChange"
          FROM ${q(de)} a
          LEFT JOIN ${q(meta)} m ON (m.table_name, m.object_id) = ('${de}', a.id)
          WHERE ${filtre}) x`);
  if (!lignes) return 0;
  const colonnes = Object.keys(champs).map(q).join(', ');
  await neuve.query(`INSERT INTO ${q(vers)} (${colonnes}) SELECT ${colonnes} FROM jsonb_populate_recordset(NULL::${q(vers)}, $1::jsonb)`, [lot]);
  await neuve.query(`
    INSERT INTO "M_object_meta" (table_name, object_id, user_id, provenance, "lastChange")
    SELECT $2, x.id, x.user_id, x."@provenance", x."@lastChange"
    FROM jsonb_to_recordset($1::jsonb) AS x(id text, user_id text, "@provenance" jsonb, "@lastChange" jsonb)
    ON CONFLICT (table_name, object_id) DO UPDATE SET provenance = excluded.provenance, "lastChange" = excluded."lastChange", null_fields = '{}'`, [lot, vers]);
  return lignes;
}

async function executerBudgetPartage({ ancienne, neuve }) {
  if (!(await existe(ancienne, 'FB_foyers'))) return null;
  const budgetPartage = {};
  for (const reprise of REPRISES) budgetPartage[`${reprise.de} → ${reprise.vers}`] = await reprendre(ancienne, neuve, reprise);
  for (const [table, colonnes] of Object.entries(DESIGNATIONS)) {
    await neuve.query(`UPDATE ${q(table)} SET ${colonnes.map((c) => `${q(c)} = ${repris('bpa', q(c))}`).join(', ')}`);
  }
  // Les lignes d'une photo nomment un poste, un membre ou deux membres (« de>vers ») dans leur clé.
  await neuve.query(`UPDATE "FB_photo_lignes" SET cle = regexp_replace(regexp_replace(cle, '\\mfme_', 'bpa_', 'g'), '\\mfpo_', 'cc_', 'g') WHERE bloc IN ('poste', 'membre', 'equilibre')`);
  if (await existe(neuve, 'SY_creation_requests')) {
    const traduit = (colonne) => `${NATURES.reduce((texte, [de, vers, natureDe, natureVers]) => `replace(regexp_replace(${texte}, '"${de}_', '"${vers}_', 'g'), '"kind": "${natureDe}"', '"kind": "${natureVers}"')`, `${q(colonne)}::text`)}::jsonb`;
    await neuve.query(`UPDATE "SY_creation_requests" SET result = ${traduit('result')}, "createdObjects" = ${traduit('createdObjects')} WHERE command LIKE 'famille%'`);
  }
  return { budgetPartage };
}

export const MIGRATION_BUDGET_PARTAGE = Object.freeze({
  id: 'budget-partage',
  estActive: (tablesDuPlan) => tablesDuPlan.has('MB_budget_participants') && tablesDuPlan.has('FB_membres'),
  tablesMigrees: new Set(['FB_foyers', 'FB_postes', 'FB_parts', 'FB_series', 'FB_mouvements', 'FB_pieces', 'FB_ecritures_patrimoine', 'FB_objectifs']),
  colonnesMigrees: new Map(),
  // FB_membres change de forme : la migration l'écrit elle-même quand l'ancienne base a encore ses foyers.
  tablesReecrites: async (ancienne) => ((await existe(ancienne, 'FB_foyers')) ? ['FB_membres'] : []),
  executer: executerBudgetPartage,
});
