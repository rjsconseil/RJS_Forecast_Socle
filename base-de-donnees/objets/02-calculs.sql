-- Vues de calcul : totaux, cumuls et soldes calculés par la base. Les filtres et règles viennent de
-- 00-filtres.sql et 00-regles.sql ; une vue lit les tables quand elle n'a besoin d'aucun libellé.

-- Flux du jour. Les paiements réels d'un budget, regroupés par jour de règlement et par poste : nombre de
-- paiements, dépenses, entrées et solde. Paiements bancaires seulement ; les échéances attendues des récurrences
-- sont calculées par "FUNC_MB_echeances" (06-echeances.sql).
CREATE OR REPLACE VIEW "VIEW_MQ_flux_jour" AS
SELECT o.user_id,o."budgetId",o."realizedDate","FUNC_MB_ref_poste"(o."costCenterId",o."standardCostCenter") AS "costCenterRef",
       count(*) AS payments,
       coalesce(sum(o."realizedAmountCents") FILTER (WHERE o.direction='charge'),0) AS expense_cents,
       coalesce(sum(o."realizedAmountCents") FILTER (WHERE o.direction='income'),0) AS income_cents,
       sum("FUNC_MQ_tresorerie"(o.status,o.direction,o."realizedAmountCents")) AS net_cents
FROM "MQ_operations" o
WHERE "FUNC_MQ_mouvement_regle"(o.status)
GROUP BY 1,2,3,4;

-- Projets. Un projet et ses tâches : nombre de tâches, tâches estimées, tâches terminées, heures prévues et passées
-- (en centièmes d'heure). Un projet sans tâche reste listé avec des totaux à zéro.
CREATE OR REPLACE VIEW "VIEW_MP_projets" AS
SELECT p.user_id,p.id,p.title,count(t.id) AS "taskCount",count(t."plannedHours") AS "estimatedTaskCount",
       count(t.id) FILTER (WHERE "FUNC_MP_tache_terminee"(t.status)) AS done,
       coalesce(sum(round(t."plannedHours"*100)),0) AS "plannedHundredths",
       coalesce(sum(round(t."spentHours"*100)),0) AS "spentHundredths"
FROM "MP_core_projects" p
LEFT JOIN "MP_tasks" t ON (t.user_id,t."projectId")=(p.user_id,p.id)
GROUP BY p.user_id,p.id,p.title;

-- Capitalisations. Chaque versement au patrimoine, avec le cumul des versements de ce patrimoine jusqu'à lui
-- (par date, puis ordre d'écriture, puis identifiant).
CREATE OR REPLACE VIEW "VIEW_PT_capitalisations" AS
SELECT k.user_id,k.id,k."patrimoineId",k.date,k."amountCents",k."periodKey",
       sum(k."amountCents") OVER (PARTITION BY k.user_id,k."patrimoineId" ORDER BY k.date,k.ord,k.id) AS "cumulativeCents"
FROM "PT_capitalizations" k;

-- Patrimoine. Un patrimoine et l'ensemble de ses versements : stock de départ, total versé, stock courant.
-- Un patrimoine sans versement reste listé (total versé à zéro).
CREATE OR REPLACE VIEW "VIEW_PT_patrimoine" AS
SELECT p.user_id,p.id,p.label,p."coreProjectId",p."principalBudgetId",p."openingStockCents",
       coalesce(sum(k."amountCents"),0) AS "capitalizedCents",
       p."openingStockCents"+coalesce(sum(k."amountCents"),0) AS stock_cents
FROM "PT_patrimoines" p
LEFT JOIN "PT_capitalizations" k ON (k.user_id,k."patrimoineId")=(p.user_id,p.id)
GROUP BY p.user_id,p.id,p.label,p."coreProjectId",p."principalBudgetId",p."openingStockCents";

-- Objectifs datés. Un objectif se mesure au stock courant du patrimoine qu'il vise (écart en valeur d'aujourd'hui
-- et au coût futur ajusté de l'inflation) et peut être rattaché à un projet de la vie (pour en afficher le titre).
-- Unification Tome 10 §19.3 : lit en priorité les colonnes canoniques (`label`, `date`, `targetTodayCents`, `type`)
-- avec repli sur les anciennes colonnes héritées (`title`, `targetDate`, `targetCents`, `status`), et conserve les
-- alias historiques pour compatibilité ascendante.
CREATE OR REPLACE VIEW "VIEW_PT_objectifs" AS
WITH g AS (
  SELECT g.user_id, g.id, g."patrimoineId", g."coreProjectId",
         coalesce(g.label, g.title) AS label,
         coalesce(g.date, g."targetDate") AS date,
         coalesce(g."targetTodayCents", g."targetCents") AS "targetTodayCents",
         coalesce(g.type, g.status) AS type,
         g.removed,
         coalesce(
           pat."inflationPct",
           (SELECT (coalesce(r.value, reg.origine) #>> '{}')::numeric
            FROM "M_reglages" reg
            LEFT JOIN "REG_parameters" r ON r.key = reg.cle AND NOT r."isDefault"
            WHERE reg.cle = 'defaut.projection.inflation'),
           2.0
         )::double precision AS inflation_pct
  FROM "PT_life_goals" g
  LEFT JOIN "PT_patrimoines" pat ON (pat.user_id, pat.id) = (g.user_id, g."patrimoineId")
),
c AS (
  SELECT g.*,
         CASE
           WHEN g."targetTodayCents" IS NULL THEN NULL::bigint
           WHEN g.date IS NULL THEN g."targetTodayCents"
           ELSE round(
             g."targetTodayCents"::double precision
             * power(1.0 + g.inflation_pct / 100.0, greatest(0, extract(year FROM g.date)::integer - extract(year FROM current_date)::integer))
           )::bigint
         END AS "futureCostCents"
  FROM g
)
SELECT c.user_id, c.id, c."patrimoineId",
       c.label AS title,
       c.date AS "targetDate",
       c."targetTodayCents" AS "targetCents",
       c.removed,
       p.stock_cents,
       (coalesce(c."futureCostCents", c."targetTodayCents") - p.stock_cents)::bigint AS "differenceCents",
       pr.title AS "projectTitle",
       c.type AS status,
       c.label,
       c.date,
       c.type,
       c."targetTodayCents",
       c."futureCostCents",
       (c."targetTodayCents" - p.stock_cents)::bigint AS "differenceTodayCents"
FROM c
LEFT JOIN "VIEW_PT_patrimoine" p ON (p.user_id, p.id) = (c.user_id, c."patrimoineId")
LEFT JOIN "MP_core_projects" pr ON (pr.user_id, pr.id) = (c.user_id, c."coreProjectId");

-- Bilans. Les clôtures d'une même liaison de cycle : nombre de périodes closes, cumul des résultats, nombre de
-- résultats positifs, négatifs et nuls, pire et meilleur résultat, résultat moyen (arrondi au centime, demi vers le haut).
CREATE OR REPLACE VIEW "VIEW_CL_bilans" AS
SELECT c.user_id,c."cycleLinkId",count(*) AS periods,count(*) FILTER (WHERE c."resultCents"=0) AS "zeroCount",
       sum(c."resultCents") AS "cumulativeCents",
       count(*) FILTER (WHERE c."resultCents"<0) AS "negativeCount",count(*) FILTER (WHERE c."resultCents">0) AS "positiveCount",
       min(c."resultCents") AS "worstCents",max(c."resultCents") AS "bestCents",
       floor(avg(c."resultCents")+0.5)::bigint AS "averageCents"
FROM "M_closures" c
GROUP BY 1,2;

-- Plafonds. Lecture relationnelle directe sur `M_budget_caps` (`state = 'active'`, zéro jsonb_each_text). Le poste
-- peut être une fiche personnelle (on en affiche le nom) ou un poste standard « std:… » sans fiche.
CREATE OR REPLACE VIEW "VIEW_MB_plafonds" AS
SELECT cap.user_id,cap."budgetId",cap."costCenterRef",c.label AS "costCenterLabel",cap."capCents"
FROM "M_budget_caps" cap
LEFT JOIN "MB_cost_centers" c ON (c.user_id,c.id)=(cap.user_id,cap."costCenterRef")
WHERE "FUNC_MB_plafond_actif"(cap.state) AND cap."capCents" IS NOT NULL;

-- Parts de tâches. Lecture relationnelle directe sur `MP_tasks.allocatedShareCents` (zéro JSONB), rapprochée du budget
-- standard du projet pour garder le même format de vue.
CREATE OR REPLACE VIEW "VIEW_MB_parts" AS
SELECT t.user_id,b.id AS "budgetId",t."projectId" AS "coreProjectId",t.id AS "taskId",t.title,
       t."allocatedShareCents" AS "shareCents"
FROM "MP_tasks" t
JOIN "MB_budgets" b ON (b.user_id,b."coreProjectId")=(t.user_id,t."projectId") AND "FUNC_MB_budget_de_projet"(b.role)
WHERE t."allocatedShareCents" IS NOT NULL;

-- Dépassements. Un budget et les dépassements demandés sur son enveloppe (`M_envelope_overruns`), totalisés selon
-- leur avancement : en attente de décision, accordés pas encore facturés, facturés. Un budget sans dépassement reste
-- listé avec des zéros.
CREATE OR REPLACE VIEW "VIEW_MP_depassements" AS
SELECT b.user_id,b.id AS "budgetId",b."coreProjectId",b."projectTitle",b."allocationCents",
       coalesce(sum(o."amountCents") FILTER (WHERE "FUNC_FN_depassement_en_attente"(o.status)),0) AS "pendingOverrunCents",
       coalesce(sum(o."amountCents") FILTER (WHERE "FUNC_FN_depassement_accorde"(o.status)),0) AS "approvedUnbilledCents",
       coalesce(sum(o."amountCents") FILTER (WHERE "FUNC_FN_depassement_facture"(o.status)),0) AS "billedOverrunCents"
FROM "VIEW_MB_budgets" b
LEFT JOIN "M_envelope_overruns" o ON (o.user_id,o."envelopeId")=(b.user_id,b."envelopeId")
GROUP BY b.user_id,b.id,b."coreProjectId",b."projectTitle",b."allocationCents";

-- Calendrier : délègue au moteur M6 (`M_VIEW_calendrier` sur le bus d'admission `M_EXT_0_evenements`).
CREATE OR REPLACE VIEW "VIEW_MQ_calendrier" AS
SELECT user_id, id, sorte AS kind, date_evt AS date, libelle AS label, statut AS status,
       conteneur_id AS "budgetId", element_id AS "taskId", montant AS "displayAmountCents"
FROM "M_VIEW_calendrier";

-- Flux du cycle. Chaque période de cycle croisée avec chaque budget du même utilisateur (jointure interne : une
-- ligne n'a de sens qu'avec les deux), puis les flux du jour de ce budget tombés dans la période : reçu, dépensé,
-- solde. Une période sans paiement reste listée avec des zéros. L'imputation d'un projet peut tomber dans un
-- autre cycle : elle est lue dans "VIEW_MP_imputations".
CREATE OR REPLACE VIEW "VIEW_CL_flux_cycle" AS
SELECT c.user_id,c.id AS "cycleId",c."cycleLinkId",c."periodKey",c."periodStart",c."periodEnd",b.id AS "budgetId",
       coalesce(sum(d.income_cents),0) AS "receivedCents",coalesce(sum(d.expense_cents),0) AS "spentCents",
       coalesce(sum(d.net_cents),0) AS "netCents"
FROM "M_cycles" c
JOIN "MB_budgets" b ON b.user_id=c.user_id
LEFT JOIN "VIEW_MQ_flux_jour" d ON (d.user_id,d."budgetId")=(b.user_id,b.id)
 AND "M_FUNC_dans_periode"(d."realizedDate",c."periodStart",c."periodEnd")
GROUP BY c.user_id,c.id,c."cycleLinkId",c."periodKey",c."periodStart",c."periodEnd",b.id;

-- Imputations des projets. Un mouvement validé d'un projet de la vie (réglé sur le budget du projet, après
-- l'attribution de son enveloppe) : il n'existe qu'avec son budget, d'où la jointure interne. On en tire la date
-- d'imputation, la source de financement (cycle ou patrimoine) et le coût signé (dépense positive, remboursement
-- négatif).
CREATE OR REPLACE VIEW "VIEW_MP_imputations" AS
SELECT o.user_id,o.id,o."budgetId",b."parentBudgetId",b."coreProjectId",o."taskId",
       o."realizedDate",o."accountingDate","FUNC_MQ_date_imputation"(o."accountingDate",o."realizedDate") AS "effectiveAccountingDate",
       o."fundingSource",o."plannedFundingSource",b."fundingSource" AS "budgetFundingSource",
       "FUNC_MP_source_financement"(o."fundingSource",o."plannedFundingSource",b."fundingSource") AS "effectiveFundingSource",
       o.direction,o."realizedAmountCents",
       "FUNC_MP_cout_projet"(o.direction,o."realizedAmountCents") AS "projectMoveCents"
FROM "MQ_operations" o
JOIN "VIEW_MB_budgets" b ON (b.user_id,b.id)=(o.user_id,o."budgetId")
WHERE "FUNC_MP_mouvement_valide"(o.status,b.role,o.direction,o."accountingDate",o."realizedDate",
                                       b."allocationCents",b."allocationDate",o."independentIncome");
