-- Vues de relations : une ligne par objet de la table de départ, complétée par les noms des objets qu'il désigne.
-- Chaque vue conserve user_id et la granularité de la table de départ. Les liens se font toujours dans le même
-- profil (user_id des deux côtés). Les filtres et règles viennent de 00-filtres.sql et 00-regles.sql.

-- Budgets. Un budget de projet de la vie est rattaché à son projet (pour en afficher le titre et son enveloppe FN_)
-- et au budget de vie qui le finance (son parent). Le budget de vie, lui, n'a ni projet standard ni parent : il doit
-- rester dans la liste, d'où des jointures ouvertes.
CREATE OR REPLACE VIEW "VIEW_MB_budgets" AS
SELECT b.user_id,b.id,b.name,b.role,b.status,b."coreProjectId",p.title AS "projectTitle",
       p."envelopeId",b."parentBudgetId",parent.name AS parent_name,e."fundingSource",e."allocationDate",
       e."amountCents" AS "allocationCents",er."hourlyRateCents"
FROM "MB_budgets" b
LEFT JOIN "MP_core_projects" p ON (p.user_id,p.id)=(b.user_id,b."coreProjectId")
LEFT JOIN "M_envelopes" e ON (e.user_id,e.id)=(p.user_id,p."envelopeId")
LEFT JOIN "FN_envelope_rules" er ON er.parent_id=e.id
LEFT JOIN "MB_budgets" parent ON (parent.user_id,parent.id)=(b.user_id,b."parentBudgetId");

-- Tâches. Une tâche est rattachée à son projet pour en afficher le titre et calculer le reste à faire.
-- Toute tâche reste listée, même si son projet n'est plus lisible (le contrôle "M_VIEW_orphelins" le signale).
CREATE OR REPLACE VIEW "VIEW_MP_taches" AS
SELECT t.user_id,t.id,t.title,t.status,t."projectId",p.title AS "projectTitle",
       t."startDate",t."dueDate",t."completedAt",t."plannedHours",t."spentHours",
       t."plannedHours"-coalesce(t."spentHours",0) AS remaining_hours
FROM "MP_tasks" t
LEFT JOIN "MP_core_projects" p ON (p.user_id,p.id)=(t.user_id,t."projectId");

-- Mouvements. Un mouvement (prévu, réglé ou annulé) appartient à un budget et peut venir d'une récurrence, être
-- classé dans un poste et une catégorie, et servir une tâche. Ces liens donnent les libellés à l'écran (budget,
-- projet, récurrence, poste, catégorie, tâche) ; ils sont facultatifs, le mouvement reste listé sans eux.
-- La récurrence n'est reprise que si elle porte sur le même budget que le mouvement.
CREATE OR REPLACE VIEW "VIEW_MQ_mouvements" AS
SELECT o.user_id,o.id,o."budgetId",b.name AS "budgetName",b.role,b."coreProjectId",b."projectTitle",
       o."recurrenceId",r.label AS recurring_label,o."occurrenceDate",o.label,o.direction,o.status,
       o.date,o."realizedDate",o."accountingDate","FUNC_MQ_date_imputation"(o."accountingDate",o."realizedDate") AS "effectiveAccountingDate",o."amountCents",o."realizedAmountCents",
       "FUNC_MQ_ecart"(o.status,o."realizedAmountCents",o."amountCents") AS "differenceCents",
       "FUNC_MQ_tresorerie"(o.status,o.direction,o."realizedAmountCents") AS "signedPaidCents",
       o."costCenterId",o."standardCostCenter",cc.label AS "costCenterLabel",
       o."categoryId",cat.label AS "categoryLabel",o."taskId",t.title AS "taskTitle",
       "FUNC_MB_ref_poste"(o."costCenterId",o."standardCostCenter") AS "costCenterRef",
       btrim(o.label) AS "displayLabel",
       "FUNC_MQ_montant_affiche"(o.status,o."realizedAmountCents",o."amountCents") AS "displayAmountCents",
       concat_ws(' · ',nullif(btrim(b."projectTitle"),''),nullif(btrim(t.title),'')) AS "projectTaskLabel"
FROM "MQ_operations" o
LEFT JOIN "VIEW_MB_budgets" b ON (b.user_id,b.id)=(o.user_id,o."budgetId")
LEFT JOIN "MB_recurrences" r ON (r.user_id,r.id)=(o.user_id,o."recurrenceId") AND r."budgetId"=o."budgetId"
LEFT JOIN "MB_cost_centers" cc ON (cc.user_id,cc.id)=(o.user_id,o."costCenterId")
LEFT JOIN "MB_charge_categories" cat ON (cat.user_id,cat.id)=(o.user_id,o."categoryId")
LEFT JOIN "MP_tasks" t ON (t.user_id,t.id)=(o.user_id,o."taskId");

-- Récurrences. Une récurrence (loyer, salaire…) appartient à un budget, peut être classée dans un poste et une
-- catégorie et servir une tâche : ces liens donnent ses libellés. Toute récurrence reste listée, liée ou non.
-- La moyenne mensuelle ramène chaque cadence à un mois.
CREATE OR REPLACE VIEW "VIEW_MB_recurrences" AS
SELECT r.user_id,r.id,r."budgetId",b.name AS "budgetName",r.label,r.direction,r."firstDate",r."endDate",
       r."cancelledAt",r.cadence,r."amountCents",r."costCenterId",r."standardCostCenter",
       cc.label AS "costCenterLabel",cat.label AS "categoryLabel",t.title AS "taskTitle",
       "FUNC_MB_moyenne_mensuelle"(r."amountCents",r.cadence) AS "monthlyAverageCents"
FROM "MB_recurrences" r
LEFT JOIN "MB_budgets" b ON (b.user_id,b.id)=(r.user_id,r."budgetId")
LEFT JOIN "MB_cost_centers" cc ON (cc.user_id,cc.id)=(r.user_id,r."costCenterId")
LEFT JOIN "MB_charge_categories" cat ON (cat.user_id,cat.id)=(r.user_id,r."categoryId")
LEFT JOIN "MP_tasks" t ON (t.user_id,t.id)=(r.user_id,r."taskId");

-- Cycles. Une période de cycle appartient à une liaison de cycle, elle-même rattachée à la composition BPM de
-- l'utilisateur, qui désigne le projet de vie, le budget de vie et le patrimoine suivis par ce cycle. On remonte
-- cette chaîne pour afficher le nom du budget et du patrimoine. Une période reste listée même si la chaîne est
-- incomplète (cycle ouvert avant la composition, par exemple).
CREATE OR REPLACE VIEW "VIEW_CL_cycles" AS
SELECT c.user_id,c.id,c."cycleLinkId",c."idCycle",c."periodKey",c."periodStart",c."periodEnd",
       c."openedAt",c."closedAt",m.id AS "bpmCompositionId",m."coreProjectId",coalesce(l."budgetId",m."budgetId") AS "budgetId",m."patrimoineId",
       b.name AS "budgetName",p.label AS wealth_label
FROM "M_cycles" c
LEFT JOIN "M_cycle_links" l ON (l.user_id,l.id)=(c.user_id,c."cycleLinkId")
LEFT JOIN "CL_bpm_compositions" m ON (m.user_id,m."budgetId")=(l.user_id,l."budgetId")
LEFT JOIN "MB_budgets" b ON (b.user_id,b.id)=(l.user_id,coalesce(l."budgetId",m."budgetId"))
LEFT JOIN "PT_patrimoines" p ON (p.user_id,p.id)=(m.user_id,m."patrimoineId");

-- Clôtures. Une clôture verse le résultat du cycle au patrimoine par une capitalisation : on la rapproche de
-- cette capitalisation (même patrimoine) pour vérifier que le montant versé égale le résultat. Une clôture sans
-- versement (résultat nul, ancienne clôture) reste listée. Les projets dotés pendant la période sont lus dans
-- l'instantané figé `M_snapshot_items` (moteur M7 Live-or-Frozen).
CREATE OR REPLACE VIEW "VIEW_CL_clotures" AS
SELECT c.user_id,c.id,c."cycleLinkId",c."periodKey",c."periodStart",c."periodEnd",c."budgetId",
       coalesce(k."patrimoineId", m."patrimoineId") AS "patrimoineId",c."resultCents",k.id AS "capitalizationId",k."amountCents" AS transferred_cents,
       c."resultCents"-k."amountCents" AS transfer_gap_cents,
       allocation."allocatedNames",allocation."allocatedCount",allocation."allocatedCents"
FROM "M_closures" c
LEFT JOIN "CL_bpm_compositions" m ON (m.user_id,m."budgetId")=(c.user_id,c."budgetId")
LEFT JOIN "PT_capitalizations" k ON (k.user_id,k."sourceId")=(c.user_id,c.id) AND k."sourceKind"='closure'
CROSS JOIN LATERAL (
  SELECT count(*) AS "allocatedCount",string_agg(btrim(name),', ' ORDER BY pos) FILTER (WHERE pos<=3) AS "allocatedNames",
         coalesce(sum(amount),0) AS "allocatedCents"
  FROM (SELECT si.payload ->> 'name' AS name, (si.payload ->> 'allocationCents')::bigint AS amount,
               row_number() OVER (ORDER BY si.rang) AS pos
        FROM "M_snapshot_items" si
        WHERE (si.user_id,si.snapshot_id,si.kind)=(c.user_id,c.id,'project')
          AND coalesce((si.payload ->> 'allocatedInPeriod')::boolean, false)) AS given
) AS allocation;

-- Demandes de budget sur une enveloppe (`M_envelope_requests`). Quand l'enveloppe porte un projet, on remonte son
-- budget et la tâche demandeuse ; quand la demande dépasse l'enveloppe, elle a ouvert un dépassement (`M_envelope_overruns`)
-- dont on montre l'état et le montant. Toute demande reste listée, avec ou sans dépassement.
CREATE OR REPLACE VIEW "VIEW_MP_demandes" AS
SELECT d.user_id,d.id,d."envelopeId",b.id AS "budgetId",b."projectTitle",
       CASE WHEN d."requesterType"='task' THEN d."requesterId" END AS "taskId",
       t.title AS "taskTitle",d.status,d."amountCents",d."requestedAt",d."decidedAt",
       o.id AS overrun_id,o.status AS overrun_status,o."amountCents" AS overrun_cents
FROM "M_envelope_requests" d
LEFT JOIN "VIEW_MB_budgets" b ON (b.user_id,b."envelopeId")=(d.user_id,d."envelopeId") AND "FUNC_MB_budget_de_projet"(b.role)
LEFT JOIN "MP_tasks" t ON (t.user_id,t.id)=(d.user_id,d."requesterId") AND d."requesterType"='task'
LEFT JOIN "M_envelope_overruns" o ON (o.user_id,o.id)=(d.user_id,d."overrunId") AND o."envelopeId"=d."envelopeId";
