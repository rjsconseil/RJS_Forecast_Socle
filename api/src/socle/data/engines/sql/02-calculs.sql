-- Paiements bancaires seulement. Les échéances virtuelles sont produites par le moteur de calendrier.
CREATE OR REPLACE VIEW forecast_flux_jour AS
SELECT user_id,"budgetId","realizedDate","costCenterRef",count(*) AS payments,
       coalesce(sum("realizedAmountCents") FILTER (WHERE direction='charge'),0) AS expense_cents,
       coalesce(sum("realizedAmountCents") FILTER (WHERE direction='income'),0) AS income_cents,
       sum("signedPaidCents") AS net_cents
FROM forecast_mouvements WHERE status='realized' GROUP BY 1,2,3,4;

CREATE OR REPLACE VIEW forecast_projets AS
SELECT p.user_id,p.id,p.title,count(t.id) AS "taskCount",count(t."plannedHours") AS "estimatedTaskCount",
       count(t.id) FILTER (WHERE t.status='done') AS done,
       coalesce(sum(round(t."plannedHours"*100)),0) AS "plannedHundredths",
       coalesce(sum(round(t."spentHours"*100)),0) AS "spentHundredths"
FROM "MP_core_projects" p LEFT JOIN "MP_tasks" t ON (t.user_id,t."projectId")=(p.user_id,p.id)
GROUP BY p.user_id,p.id,p.title;

CREATE OR REPLACE VIEW forecast_capitalisations AS
SELECT k.user_id,k.id,k."patrimoineId",k.date,k."amountCents",k."periodKey",
       sum(k."amountCents") OVER (PARTITION BY k.user_id,k."patrimoineId" ORDER BY k.date,k.ord,k.id) AS "cumulativeCents"
FROM "PT_capitalizations" k;

CREATE OR REPLACE VIEW forecast_patrimoine AS
SELECT p.user_id,p.id,p.label,p."coreProjectId",p."principalBudgetId",p."openingStockCents",
       coalesce(sum(k."amountCents"),0) AS "capitalizedCents",
       p."openingStockCents"+coalesce(sum(k."amountCents"),0) AS stock_cents
FROM "PT_patrimoines" p LEFT JOIN "PT_capitalizations" k ON (k.user_id,k."patrimoineId")=(p.user_id,p.id)
GROUP BY p.user_id,p.id,p.label,p."coreProjectId",p."principalBudgetId",p."openingStockCents";

CREATE OR REPLACE VIEW forecast_objectifs AS
SELECT g.user_id,g.id,g."patrimoineId",g.title,g."targetDate",g."targetCents",g.removed,
       p.stock_cents,g."targetCents"-p.stock_cents AS "differenceCents",pr.title AS "projectTitle",g.status
FROM "PT_life_goals" g
LEFT JOIN forecast_patrimoine p ON (p.user_id,p.id)=(g.user_id,g."patrimoineId")
LEFT JOIN "MP_core_projects" pr ON (pr.user_id,pr.id)=(g.user_id,g."coreProjectId");

CREATE OR REPLACE VIEW forecast_bilans AS
SELECT user_id,"cycleLinkId",count(*) AS periods,count(*) FILTER (WHERE "resultCents"=0) AS "zeroCount",sum("resultCents") AS "cumulativeCents",
       count(*) FILTER (WHERE "resultCents"<0) AS "negativeCount",count(*) FILTER (WHERE "resultCents">0) AS "positiveCount",
       min("resultCents") AS "worstCents",max("resultCents") AS "bestCents"
FROM "CL_closures" GROUP BY 1,2;

-- Une ligne par plafond, y compris pour un poste standard sans fiche personnelle.
CREATE OR REPLACE VIEW forecast_plafonds AS
SELECT b.user_id,b.id AS "budgetId",k.key AS "costCenterRef",c.label AS "costCenterLabel",k.value::numeric AS "capCents"
FROM "MB_budgets" b CROSS JOIN LATERAL jsonb_each_text(b."capsCents") k
LEFT JOIN "MB_cost_centers" c ON (c.user_id,c.id)=(b.user_id,k.key);

CREATE OR REPLACE VIEW forecast_parts AS
SELECT b.user_id,b.id AS "budgetId",b."coreProjectId",k.key AS "taskId",t.title,k.value::numeric AS "shareCents"
FROM "MB_budgets" b CROSS JOIN LATERAL jsonb_each_text(b."taskSharesCents") k
LEFT JOIN "MP_tasks" t ON (t.user_id,t.id)=(b.user_id,k.key) AND t."projectId"=b."coreProjectId";

CREATE OR REPLACE VIEW forecast_depassements AS
SELECT b.user_id,b.id AS "budgetId",b."coreProjectId",b."projectTitle",b."allocationCents",
       coalesce(sum(o."amountCents") FILTER (WHERE o.status='pending'),0) AS "pendingOverrunCents",
       coalesce(sum(o."amountCents") FILTER (WHERE o.status='approved'),0) AS "approvedUnbilledCents",
       coalesce(sum(o."amountCents") FILTER (WHERE o.status='billed'),0) AS "billedOverrunCents"
FROM forecast_budgets b LEFT JOIN "MP_project_overruns" o ON (o.user_id,o."budgetId")=(b.user_id,b.id)
GROUP BY b.user_id,b.id,b."coreProjectId",b."projectTitle",b."allocationCents";

CREATE OR REPLACE VIEW forecast_calendrier AS
SELECT user_id,id,'operation'::text AS kind,date,label,status,"budgetId","taskId","displayAmountCents"
FROM forecast_mouvements WHERE status <> 'cancelled'
UNION ALL
SELECT user_id,id,'task',"dueDate",title,status,NULL::text,id,NULL::numeric FROM forecast_taches WHERE "dueDate" IS NOT NULL
UNION ALL
SELECT user_id,id,'goal',"targetDate",title,status,NULL::text,NULL::text,"targetCents"
FROM forecast_objectifs WHERE "targetDate" IS NOT NULL AND removed IS NOT TRUE;

-- Un solde bancaire par budget et cycle ouvert. L'imputation projet peut tomber dans un autre cycle.
CREATE OR REPLACE VIEW forecast_flux_cycle AS
SELECT c.user_id,c.id AS "cycleId",c."cycleLinkId",c."periodKey",c."periodStart",c."periodEnd",b.id AS "budgetId",
       coalesce(sum(d.income_cents),0) AS "receivedCents",coalesce(sum(d.expense_cents),0) AS "spentCents",
       coalesce(sum(d.net_cents),0) AS "netCents"
FROM "CL_cycles" c JOIN "MB_budgets" b ON b.user_id=c.user_id
LEFT JOIN forecast_flux_jour d ON (d.user_id,d."budgetId")=(b.user_id,b.id)
 AND d."realizedDate" BETWEEN c."periodStart" AND c."periodEnd"
GROUP BY c.user_id,c.id,c."cycleLinkId",c."periodKey",c."periodStart",c."periodEnd",b.id;

-- Une ligne par mouvement de projet validé. Signe positif pour le coût et négatif pour le remboursement.
CREATE OR REPLACE VIEW forecast_imputations AS
SELECT o.user_id,o.id,o."budgetId",b."parentBudgetId",b."coreProjectId",o."taskId",
       o."realizedDate",o."accountingDate",coalesce(o."accountingDate",o."realizedDate") AS "effectiveAccountingDate",
       o."fundingSource",o."plannedFundingSource",b."fundingSource" AS "budgetFundingSource",
       CASE WHEN coalesce(o."fundingSource",o."plannedFundingSource") IN ('cycle','patrimoine')
            THEN coalesce(o."fundingSource",o."plannedFundingSource")
            WHEN b."fundingSource"='patrimoine' THEN 'patrimoine' ELSE 'cycle' END AS "effectiveFundingSource",
       o.direction,o."realizedAmountCents",
       CASE WHEN o.direction='income' THEN -o."realizedAmountCents" ELSE o."realizedAmountCents" END AS "projectMoveCents"
FROM "MQ_operations" o JOIN "MB_budgets" b ON (b.user_id,b.id)=(o.user_id,o."budgetId")
WHERE b.role='standard' AND o.status='realized'
 AND ((b."allocationCents" IS NOT NULL AND coalesce(o."accountingDate",o."realizedDate") >= b."allocationDate")
   OR (o.direction='income' AND o."independentIncome" IS TRUE));
