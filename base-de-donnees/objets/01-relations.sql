-- Relations communes : des fonctions que les calculs appellent, pour un profil. PostgreSQL les fond dans la requête qui
-- les appelle : seules les lignes du profil sont lues. Les liens se font toujours dans le même profil.
-- Un budget partagé (`shared`) rangé chez son hôte ne compte jamais dans ceux de la personne : il a ses propres lectures
-- (19-budget-partage.sql).
-- Les filtres et règles viennent de 00-filtres.sql et 00-regles.sql.

-- Budgets. Un budget de projet de la vie est rattaché à son projet (pour en afficher le titre et son enveloppe) et au
-- budget de vie qui le finance (son parent). Le budget de vie, lui, n'a ni projet standard ni parent : il doit rester
-- dans la liste, d'où des jointures ouvertes.
CREATE OR REPLACE FUNCTION "FUNC_MB_budgets"(profil text)
RETURNS TABLE (id text, name text, role text, "coreProjectId" text, "projectTitle" text, "envelopeId" text,
               "parentBudgetId" text, "fundingSource" text, "allocationDate" date, "allocationCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT b.id, b.name, b.role, b."coreProjectId", p.title, p."envelopeId",
         b."parentBudgetId", e."fundingSource", e."allocationDate", e."amountCents"
  FROM "MB_budgets" b
  LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (profil, b."coreProjectId")
  LEFT JOIN "M_envelopes" e ON (e.user_id, e.id) = (profil, p."envelopeId")
  WHERE b.user_id = profil AND b.shared IS NOT TRUE $$;

-- Plafonds actifs, lus dans `M_budget_caps`. Le poste peut être une fiche personnelle (on en affiche le nom) ou un poste
-- standard « std:… » sans fiche.
CREATE OR REPLACE FUNCTION "FUNC_MB_plafonds"(profil text)
RETURNS TABLE ("budgetId" text, "costCenterRef" text, "costCenterLabel" text, "capCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT cap."budgetId", cap."costCenterRef", c.label, cap."capCents"
  FROM "M_budget_caps" cap
  LEFT JOIN "MB_cost_centers" c ON (c.user_id, c.id) = (profil, cap."costCenterRef")
  WHERE cap.user_id = profil AND "FUNC_MB_plafond_actif"(cap.state) AND cap."capCents" IS NOT NULL $$;

-- Flux du jour. Les paiements réels d'un budget, regroupés par jour de règlement et par poste. Paiements bancaires
-- seulement ; les échéances attendues des récurrences sont calculées par "FUNC_MB_echeances" (06-echeances.sql).
CREATE OR REPLACE FUNCTION "FUNC_MQ_flux_jour"(profil text)
RETURNS TABLE ("budgetId" text, "realizedDate" date, "costCenterRef" text, payments integer,
               "expenseCents" bigint, "incomeCents" bigint, "netCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT o."budgetId", o."realizedDate", "FUNC_MB_ref_poste"(o."costCenterId", o."standardCostCenter"),
         count(*)::integer,
         coalesce(sum(o."realizedAmountCents") FILTER (WHERE o.direction = 'charge'), 0)::bigint,
         coalesce(sum(o."realizedAmountCents") FILTER (WHERE o.direction = 'income'), 0)::bigint,
         sum("FUNC_MQ_tresorerie"(o.status, o.direction, o."realizedAmountCents"))::bigint
  FROM "MQ_operations" o
  WHERE o.user_id = profil AND o.shared IS NOT TRUE AND "FUNC_MQ_mouvement_regle"(o.status)
  GROUP BY 1, 2, 3 $$;

-- Imputations des projets. Un mouvement validé d'un projet de la vie (réglé sur le budget du projet, après
-- l'attribution de son enveloppe) : il n'existe qu'avec son budget, d'où la jointure interne. On en tire la date
-- d'imputation, la source de financement (cycle ou patrimoine) et le coût signé (dépense positive, remboursement
-- négatif).
CREATE OR REPLACE FUNCTION "FUNC_MP_imputations"(profil text)
RETURNS TABLE (id text, "budgetId" text, "parentBudgetId" text, "coreProjectId" text, "taskId" text,
               "effectiveAccountingDate" date, "effectiveFundingSource" text, direction text,
               "realizedAmountCents" bigint, "projectMoveCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT o.id, o."budgetId", b."parentBudgetId", b."coreProjectId", o."taskId",
         "FUNC_MQ_date_imputation"(o."accountingDate", o."realizedDate"),
         "FUNC_MP_source_financement"(o."fundingSource", o."plannedFundingSource", b."fundingSource"),
         o.direction, o."realizedAmountCents", "FUNC_MP_cout_projet"(o.direction, o."realizedAmountCents")
  FROM "MQ_operations" o
  JOIN "FUNC_MB_budgets"(profil) b ON b.id = o."budgetId"
  WHERE o.user_id = profil
    AND "FUNC_MP_mouvement_valide"(o.status, b.role, o.direction, o."accountingDate", o."realizedDate",
                                   b."allocationCents", b."allocationDate", o."independentIncome") $$;
