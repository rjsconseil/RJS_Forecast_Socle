// CODE D'INSTALLATION DE LA BASE — Migration « une donnée, une place » (version 1.4) :
//   En 1.3, un budget partagé gardait à part quatre données que les autres budgets rangeaient déjà ailleurs. Chacune rejoint
//   la table et la colonne communes : le cadre de ses cycles (M_cycle_links), ses clôtures (M_closures), les plafonds de ses
//   postes (M_budget_caps), et ce qui paie une dépense (plannedFundingSource à la saisie, fundingSource au règlement).
import { existe } from './introspection.mjs';
import { reprendre } from './budget-partage.mjs';
import { q } from '../../../api/src/moteur/m_stockage/m_tables_noms.mjs';

/** Le même numéro, sous le préfixe de la nature d'arrivée. */
const repris = (vers, de, expression = 'a.id') => `regexp_replace(${expression}, '^${de}_', '${vers}_')`;
const CADRE = `(SELECT ${repris('cyc', 'bud', 'b.id')} FROM "MB_budgets" b WHERE (b.user_id, b.id) = (a.user_id, a."budgetId"))`;

const REPRISES = [
  { vers: 'M_cycle_links', de: 'MB_budgets', id: repris('cyc', 'bud'), filtre: 'a.shared', valeurs: {
    shared: 'true', budgetId: 'a.id', frequency: `'monthly'`, anchorDay: 'a."anchorDay"', startDate: 'a."startDate"', state: `'active'`,
  } },
  { vers: 'M_budget_caps', de: 'MB_cost_centers', id: repris('bcap', 'cc'), filtre: 'a.shared AND a."capCents" IS NOT NULL', valeurs: {
    budgetId: 'a."budgetId"', costCenterRef: 'a.id', capCents: 'a."capCents"', state: `'active'`,
  } },
  { vers: 'M_closures', de: 'MB_budget_closures', id: repris('clo', 'bcl'), valeurs: {
    shared: 'true', cycleLinkId: CADRE, budgetId: 'a."budgetId"', periodKey: 'a."periodKey"', periodStart: 'a."startDate"', periodEnd: 'a."endDate"',
    resultCents: 'a."resultCents"', note: 'a.note', authorId: 'a."authorId"',
  } },
];

/** Colonnes qui disparaissent, par table : leurs valeurs vivent désormais dans la donnée commune. */
const COLONNES = new Map([
  ['MB_budgets', new Set(['anchorDay', 'startDate'])],
  ['MB_cost_centers', new Set(['capCents'])],
  ['MQ_operations', new Set(['paymentSource'])],
]);

async function executerDonneesUniques({ ancienne, neuve }) {
  if (!(await existe(ancienne, 'MB_budget_closures'))) return null;
  const donneesUniques = {};
  for (const reprise of REPRISES) donneesUniques[`${reprise.de} → ${reprise.vers}`] = await reprendre(ancienne, neuve, reprise);

  // Ce qui paie : le choix fait à la saisie pour tout mouvement, et la source du règlement pour ceux qui sont réglés.
  const { rows: [{ sources }] } = await ancienne.query(`SELECT coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'source', o."paymentSource")), '[]')::text AS sources
    FROM "MQ_operations" o WHERE o.shared AND o."paymentSource" IS NOT NULL`);
  const { rowCount } = await neuve.query(`UPDATE "MQ_operations" o
    SET "plannedFundingSource" = s.source, "fundingSource" = CASE WHEN o.status = 'realized' THEN s.source END
    FROM jsonb_to_recordset($1::jsonb) AS s(id text, source text) WHERE o.id = s.id`, [sources]);
  donneesUniques['MQ_operations.paymentSource → plannedFundingSource, fundingSource'] = rowCount;

  // Tout ce qui cite une clôture suit son nouveau préfixe : les parts dues, l'épargne qu'elle a versée, les demandes déjà traitées.
  await neuve.query(`UPDATE "MB_budget_closure_dues" SET "closureId" = ${repris('clo', 'bcl', '"closureId"')}`);
  await neuve.query(`UPDATE "PT_capitalizations" SET "sourceId" = ${repris('clo', 'bcl', '"sourceId"')} WHERE shared`);
  if (await existe(neuve, 'SY_creation_requests')) {
    const traduit = (colonne) => `replace(regexp_replace(${q(colonne)}::text, '"bcl_', '"clo_', 'g'), '"kind": "budgetClosure"', '"kind": "closure"')::jsonb`;
    await neuve.query(`UPDATE "SY_creation_requests" SET result = ${traduit('result')}, "createdObjects" = ${traduit('createdObjects')} WHERE command LIKE 'famille%'`);
  }

  // Les fiches techniques ne citent plus ni la table ni les colonnes disparues.
  await neuve.query(`DELETE FROM "M_objet_meta" WHERE table_name = 'MB_budget_closures'`);
  for (const [table, colonnes] of COLONNES) {
    await neuve.query(`UPDATE "M_objet_meta" SET null_fields = ARRAY(SELECT c FROM unnest(null_fields) AS c WHERE c <> ALL($2::text[]))
      WHERE table_name = $1 AND null_fields && $2::text[]`, [table, [...colonnes]]);
  }
  return { donneesUniques };
}

export const MIGRATION_DONNEES_UNIQUES = Object.freeze({
  id: 'donnees-uniques',
  estActive: (tablesDuPlan) => tablesDuPlan.has('MB_budget_closure_dues') && tablesDuPlan.has('M_closures'),
  tablesMigrees: new Set(['MB_budget_closures']),
  colonnesMigrees: COLONNES,
  executer: executerDonneesUniques,
});
