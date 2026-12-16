-- Chaque vue conserve user_id et la granularité de la table de départ.
CREATE OR REPLACE VIEW forecast_budgets AS
SELECT b.user_id,b.id,b.name,b.role,b.status,b."coreProjectId",p.title AS "projectTitle",
       b."parentBudgetId",parent.name AS parent_name,b."fundingSource",b."allocationDate",
       b."allocationCents",b."hourlyRateCents"
FROM "MB_budgets" b
LEFT JOIN "MP_core_projects" p ON (p.user_id,p.id)=(b.user_id,b."coreProjectId")
LEFT JOIN "MB_budgets" parent ON (parent.user_id,parent.id)=(b.user_id,b."parentBudgetId");

CREATE OR REPLACE VIEW forecast_taches AS
SELECT t.user_id,t.id,t.title,t.status,t."projectId",p.title AS "projectTitle",
       t."startDate",t."dueDate",t."completedAt",t."plannedHours",t."spentHours",
       t."plannedHours"-coalesce(t."spentHours",0) AS remaining_hours
FROM "MP_tasks" t LEFT JOIN "MP_core_projects" p ON (p.user_id,p.id)=(t.user_id,t."projectId");

-- Les identifiants facultatifs sont des colonnes texte, y compris sur les anciennes bases.
CREATE OR REPLACE VIEW forecast_mouvements AS
SELECT o.user_id,o.id,o."budgetId",b.name AS "budgetName",b.role,b."coreProjectId",b."projectTitle",
       o."recurrenceId",r.label AS recurring_label,o."occurrenceDate",o.label,o.direction,o.status,
       o.date,o."realizedDate",o."accountingDate",coalesce(o."accountingDate",o."realizedDate") AS "effectiveAccountingDate",o."amountCents",o."realizedAmountCents",
       CASE WHEN o.status='realized' THEN o."realizedAmountCents"-o."amountCents" END AS "differenceCents",
       CASE WHEN o.status='realized' THEN CASE o.direction WHEN 'income' THEN o."realizedAmountCents"
            WHEN 'charge' THEN -o."realizedAmountCents" END END AS "signedPaidCents",
       o."costCenterId",o."standardCostCenter",cc.label AS "costCenterLabel",
       o."categoryId",cat.label AS "categoryLabel",o."taskId",t.title AS "taskTitle",
       coalesce(o."costCenterId",'std:'||o."standardCostCenter") AS "costCenterRef",
       btrim(o.label) AS "displayLabel",
       CASE WHEN o.status='realized' THEN coalesce(o."realizedAmountCents",o."amountCents") ELSE o."amountCents" END AS "displayAmountCents",
       concat_ws(' · ',nullif(btrim(b."projectTitle"),''),nullif(btrim(t.title),'')) AS "projectTaskLabel"
FROM "MQ_operations" o
LEFT JOIN forecast_budgets b ON (b.user_id,b.id)=(o.user_id,o."budgetId")
LEFT JOIN "MB_recurrences" r ON (r.user_id,r.id)=(o.user_id,o."recurrenceId") AND r."budgetId"=o."budgetId"
LEFT JOIN "MB_cost_centers" cc ON (cc.user_id,cc.id)=(o.user_id,o."costCenterId")
LEFT JOIN "MB_charge_categories" cat ON (cat.user_id,cat.id)=(o.user_id,o."categoryId")
LEFT JOIN "MP_tasks" t ON (t.user_id,t.id)=(o.user_id,o."taskId");

CREATE OR REPLACE VIEW forecast_recurrences AS
SELECT r.user_id,r.id,r."budgetId",b.name AS "budgetName",r.label,r.direction,r."firstDate",r."endDate",
       r."cancelledAt",r.cadence,r."amountCents",r."costCenterId",r."standardCostCenter",
       cc.label AS "costCenterLabel",cat.label AS "categoryLabel",t.title AS "taskTitle",
       round(r."amountCents" * CASE r.cadence WHEN 'monthly' THEN 12 WHEN 'weekly' THEN 52 WHEN 'yearly' THEN 1 END / 12) AS "monthlyAverageCents"
FROM "MB_recurrences" r
LEFT JOIN "MB_budgets" b ON (b.user_id,b.id)=(r.user_id,r."budgetId")
LEFT JOIN "MB_cost_centers" cc ON (cc.user_id,cc.id)=(r.user_id,r."costCenterId")
LEFT JOIN "MB_charge_categories" cat ON (cat.user_id,cat.id)=(r.user_id,r."categoryId")
LEFT JOIN "MP_tasks" t ON (t.user_id,t.id)=(r.user_id,r."taskId");

CREATE OR REPLACE VIEW forecast_cycles AS
SELECT c.user_id,c.id,c."cycleLinkId",c."idCycle",c."periodKey",c."periodStart",c."periodEnd",
       c."openedAt",c."closedAt",l."bpmCompositionId",m."coreProjectId",m."budgetId",m."patrimoineId",
       b.name AS "budgetName",p.label AS wealth_label
FROM "CL_cycles" c
LEFT JOIN "CL_cycle_links" l ON (l.user_id,l.id)=(c.user_id,c."cycleLinkId")
LEFT JOIN "CL_bpm_compositions" m ON (m.user_id,m.id)=(l.user_id,l."bpmCompositionId")
LEFT JOIN "MB_budgets" b ON (b.user_id,b.id)=(m.user_id,m."budgetId")
LEFT JOIN "PT_patrimoines" p ON (p.user_id,p.id)=(m.user_id,m."patrimoineId");

CREATE OR REPLACE VIEW forecast_clotures AS
SELECT c.user_id,c.id,c."cycleLinkId",c."periodKey",c."periodStart",c."periodEnd",c."budgetId",
       c."patrimoineId",c."resultCents",c."capitalizationId",k."amountCents" AS transferred_cents,
       c."resultCents"-k."amountCents" AS transfer_gap_cents,
       allocation."allocatedNames",allocation."allocatedCount",allocation."allocatedCents"
FROM "CL_closures" c
LEFT JOIN "PT_capitalizations" k ON (k.user_id,k.id)=(c.user_id,c."capitalizationId") AND k."patrimoineId"=c."patrimoineId"
CROSS JOIN LATERAL (
  SELECT count(*) AS "allocatedCount",string_agg(btrim(name),', ' ORDER BY pos) FILTER (WHERE pos<=3) AS "allocatedNames",
         coalesce(sum(amount),0) AS "allocatedCents"
  FROM (SELECT x->>'name' AS name,(x->>'allocationCents')::numeric AS amount,row_number() OVER (ORDER BY n) AS pos
        FROM jsonb_array_elements(CASE WHEN jsonb_typeof(c.bilan->'projects')='array' THEN c.bilan->'projects' END)
             WITH ORDINALITY AS details(x,n)
        WHERE x->>'allocatedInPeriod'='true') AS given
) AS allocation;

CREATE OR REPLACE VIEW forecast_demandes AS
SELECT d.user_id,d.id,d."budgetId",b."projectTitle",d."taskId",t.title AS "taskTitle",d.status,
       d."amountCents",d."requestedAt",d."decidedAt",o.id AS overrun_id,o.status AS overrun_status,o."amountCents" AS overrun_cents
FROM "MP_task_budget_requests" d
LEFT JOIN forecast_budgets b ON (b.user_id,b.id)=(d.user_id,d."budgetId")
LEFT JOIN "MP_tasks" t ON (t.user_id,t.id)=(d.user_id,d."taskId")
LEFT JOIN "MP_project_overruns" o ON (o.user_id,o.id)=(d.user_id,d."overrunId") AND o."budgetId"=d."budgetId";
