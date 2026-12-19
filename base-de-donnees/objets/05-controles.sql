-- Liens cassés : un identifiant renseigné qui ne désigne aucun objet du même utilisateur.
-- Une ligne par lien cassé (aucune ligne = modèle sain). Lecture seule, sans effet sur les écrans.
CREATE OR REPLACE VIEW "VIEW_PARAM_orphelins" AS
SELECT o.user_id,'operations'::text AS collection,'budgetId'::text AS champ,o.id,o."budgetId" AS cible
FROM "MQ_operations" o WHERE o."budgetId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_budgets" x WHERE (x.user_id,x.id)=(o.user_id,o."budgetId"))
UNION ALL
SELECT o.user_id,'operations','taskId',o.id,o."taskId" FROM "MQ_operations" o WHERE o."taskId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MP_tasks" x WHERE (x.user_id,x.id)=(o.user_id,o."taskId"))
UNION ALL
SELECT o.user_id,'operations','recurrenceId',o.id,o."recurrenceId" FROM "MQ_operations" o WHERE o."recurrenceId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_recurrences" x WHERE (x.user_id,x.id)=(o.user_id,o."recurrenceId"))
UNION ALL
SELECT o.user_id,'operations','costCenterId',o.id,o."costCenterId" FROM "MQ_operations" o WHERE o."costCenterId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_cost_centers" x WHERE (x.user_id,x.id)=(o.user_id,o."costCenterId"))
UNION ALL
SELECT o.user_id,'operations','categoryId',o.id,o."categoryId" FROM "MQ_operations" o WHERE o."categoryId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_charge_categories" x WHERE (x.user_id,x.id)=(o.user_id,o."categoryId"))
UNION ALL
SELECT r.user_id,'recurrences','budgetId',r.id,r."budgetId" FROM "MB_recurrences" r WHERE r."budgetId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_budgets" x WHERE (x.user_id,x.id)=(r.user_id,r."budgetId"))
UNION ALL
SELECT r.user_id,'recurrences','costCenterId',r.id,r."costCenterId" FROM "MB_recurrences" r WHERE r."costCenterId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_cost_centers" x WHERE (x.user_id,x.id)=(r.user_id,r."costCenterId"))
UNION ALL
SELECT r.user_id,'recurrences','categoryId',r.id,r."categoryId" FROM "MB_recurrences" r WHERE r."categoryId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_charge_categories" x WHERE (x.user_id,x.id)=(r.user_id,r."categoryId"))
UNION ALL
SELECT r.user_id,'recurrences','taskId',r.id,r."taskId" FROM "MB_recurrences" r WHERE r."taskId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MP_tasks" x WHERE (x.user_id,x.id)=(r.user_id,r."taskId"))
UNION ALL
SELECT cc.user_id,'costCenters','budgetId',cc.id,cc."budgetId" FROM "MB_cost_centers" cc WHERE cc."budgetId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_budgets" x WHERE (x.user_id,x.id)=(cc.user_id,cc."budgetId"))
UNION ALL
SELECT t.user_id,'tasks','projectId',t.id,t."projectId" FROM "MP_tasks" t WHERE t."projectId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MP_core_projects" x WHERE (x.user_id,x.id)=(t.user_id,t."projectId"))
UNION ALL
SELECT b.user_id,'budgets','coreProjectId',b.id,b."coreProjectId" FROM "MB_budgets" b WHERE b."coreProjectId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MP_core_projects" x WHERE (x.user_id,x.id)=(b.user_id,b."coreProjectId"))
UNION ALL
SELECT b.user_id,'budgets','parentBudgetId',b.id,b."parentBudgetId" FROM "MB_budgets" b WHERE b."parentBudgetId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_budgets" x WHERE (x.user_id,x.id)=(b.user_id,b."parentBudgetId"))
UNION ALL
SELECT p.user_id,'patrimoines','coreProjectId',p.id,p."coreProjectId" FROM "PT_patrimoines" p WHERE p."coreProjectId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MP_core_projects" x WHERE (x.user_id,x.id)=(p.user_id,p."coreProjectId"))
UNION ALL
SELECT p.user_id,'patrimoines','principalBudgetId',p.id,p."principalBudgetId" FROM "PT_patrimoines" p WHERE p."principalBudgetId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_budgets" x WHERE (x.user_id,x.id)=(p.user_id,p."principalBudgetId"))
UNION ALL
SELECT k.user_id,'capitalizations','patrimoineId',k.id,k."patrimoineId" FROM "PT_capitalizations" k WHERE k."patrimoineId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "PT_patrimoines" x WHERE (x.user_id,x.id)=(k.user_id,k."patrimoineId"))
UNION ALL
SELECT g.user_id,'lifeGoals','patrimoineId',g.id,g."patrimoineId" FROM "PT_life_goals" g WHERE g."patrimoineId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "PT_patrimoines" x WHERE (x.user_id,x.id)=(g.user_id,g."patrimoineId"))
UNION ALL
SELECT g.user_id,'lifeGoals','coreProjectId',g.id,g."coreProjectId" FROM "PT_life_goals" g WHERE g."coreProjectId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MP_core_projects" x WHERE (x.user_id,x.id)=(g.user_id,g."coreProjectId"))
UNION ALL
SELECT m.user_id,'bpmCompositions','budgetId',m.id,m."budgetId" FROM "CL_bpm_compositions" m WHERE m."budgetId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_budgets" x WHERE (x.user_id,x.id)=(m.user_id,m."budgetId"))
UNION ALL
SELECT m.user_id,'bpmCompositions','patrimoineId',m.id,m."patrimoineId" FROM "CL_bpm_compositions" m WHERE m."patrimoineId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "PT_patrimoines" x WHERE (x.user_id,x.id)=(m.user_id,m."patrimoineId"))
UNION ALL
SELECT m.user_id,'bpmCompositions','coreProjectId',m.id,m."coreProjectId" FROM "CL_bpm_compositions" m WHERE m."coreProjectId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MP_core_projects" x WHERE (x.user_id,x.id)=(m.user_id,m."coreProjectId"))
UNION ALL
SELECT l.user_id,'cycleLinks','bpmCompositionId',l.id,l."bpmCompositionId" FROM "CL_cycle_links" l WHERE l."bpmCompositionId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "CL_bpm_compositions" x WHERE (x.user_id,x.id)=(l.user_id,l."bpmCompositionId"))
UNION ALL
SELECT c.user_id,'cycles','cycleLinkId',c.id,c."cycleLinkId" FROM "CL_cycles" c WHERE c."cycleLinkId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "CL_cycle_links" x WHERE (x.user_id,x.id)=(c.user_id,c."cycleLinkId"))
UNION ALL
SELECT c.user_id,'closures','cycleLinkId',c.id,c."cycleLinkId" FROM "CL_closures" c WHERE c."cycleLinkId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "CL_cycle_links" x WHERE (x.user_id,x.id)=(c.user_id,c."cycleLinkId"))
UNION ALL
SELECT c.user_id,'closures','budgetId',c.id,c."budgetId" FROM "CL_closures" c WHERE c."budgetId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_budgets" x WHERE (x.user_id,x.id)=(c.user_id,c."budgetId"))
UNION ALL
SELECT c.user_id,'closures','patrimoineId',c.id,c."patrimoineId" FROM "CL_closures" c WHERE c."patrimoineId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "PT_patrimoines" x WHERE (x.user_id,x.id)=(c.user_id,c."patrimoineId"))
UNION ALL
SELECT c.user_id,'closures','capitalizationId',c.id,c."capitalizationId" FROM "CL_closures" c WHERE c."capitalizationId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "PT_capitalizations" x WHERE (x.user_id,x.id)=(c.user_id,c."capitalizationId"))
UNION ALL
SELECT a.user_id,'credentials','userId',a.id,a."userId" FROM "SY_credentials" a WHERE a."userId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "SY_users" x WHERE (x.user_id,x.id)=(a.user_id,a."userId"))
UNION ALL
SELECT p.user_id,'coreProjects','envelopeId',p.id,p."envelopeId" FROM "MP_core_projects" p WHERE p."envelopeId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "FN_envelopes" x WHERE (x.user_id,x.id)=(p.user_id,p."envelopeId"))
UNION ALL
SELECT o.user_id,'envelopeOverruns','envelopeId',o.id,o."envelopeId" FROM "FN_envelope_overruns" o WHERE o."envelopeId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "FN_envelopes" x WHERE (x.user_id,x.id)=(o.user_id,o."envelopeId"))
UNION ALL
SELECT o.user_id,'envelopeOverruns','requestId',o.id,o."requestId" FROM "FN_envelope_overruns" o WHERE o."requestId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "FN_envelope_requests" x WHERE (x.user_id,x.id)=(o.user_id,o."requestId"))
UNION ALL
SELECT r.user_id,'envelopeRequests','envelopeId',r.id,r."envelopeId" FROM "FN_envelope_requests" r WHERE r."envelopeId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "FN_envelopes" x WHERE (x.user_id,x.id)=(r.user_id,r."envelopeId"))
UNION ALL
SELECT r.user_id,'envelopeRequests','overrunId',r.id,r."overrunId" FROM "FN_envelope_requests" r WHERE r."overrunId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "FN_envelope_overruns" x WHERE (x.user_id,x.id)=(r.user_id,r."overrunId"))
UNION ALL
SELECT t.user_id,'envelopeReturns','envelopeId',t.id,t."envelopeId" FROM "FN_envelope_returns" t WHERE t."envelopeId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "FN_envelopes" x WHERE (x.user_id,x.id)=(t.user_id,t."envelopeId"))
UNION ALL
SELECT c.user_id,'budgetCaps','budgetId',c.id,c."budgetId" FROM "MB_budget_caps" c WHERE c."budgetId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "MB_budgets" x WHERE (x.user_id,x.id)=(c.user_id,c."budgetId"))
UNION ALL
SELECT c.user_id,'closureCaps','closureId',c.id,c."closureId" FROM "CL_closure_caps" c WHERE c."closureId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "CL_closures" x WHERE (x.user_id,x.id)=(c.user_id,c."closureId"))
UNION ALL
SELECT p.user_id,'closureProjects','closureId',p.id,p."closureId" FROM "CL_closure_projects" p WHERE p."closureId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "CL_closures" x WHERE (x.user_id,x.id)=(p.user_id,p."closureId"))
UNION ALL
SELECT d.user_id,'closingDecisions','cycleLinkId',d.id,d."cycleLinkId" FROM "CL_closing_decisions" d WHERE d."cycleLinkId" IS NOT NULL
 AND NOT EXISTS (SELECT 1 FROM "CL_cycle_links" x WHERE (x.user_id,x.id)=(d.user_id,d."cycleLinkId"));

-- Garanties posées par l'installateur : contraintes CHECK (g_<table>_<champ>_<sorte>) et clés étrangères
-- composites multi-tenant (fk_<table>_<champ>). validee = false : des lignes anciennes ne respectent pas la règle ;
-- les nouvelles écritures sont contrôlées quand même.
CREATE OR REPLACE VIEW "VIEW_PARAM_garanties" AS
SELECT t.relname::text AS "table",c.conname::text AS garantie,c.convalidated AS validee,pg_get_constraintdef(c.oid) AS regle
FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace
WHERE n.nspname=current_schema() AND ((c.contype='c' AND c.conname LIKE 'g\_%') OR (c.contype='f' AND c.conname LIKE 'fk\_%'));
