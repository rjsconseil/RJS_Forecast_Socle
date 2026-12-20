-- Sommes du budget (section Budget, MB_) : ce que le site additionnait en JavaScript est calculé par la base. Deux
-- procédures, une par fonctionnalité de page, au mécanisme commun (08-procedures.sql) :
--   PROC_MB_sommes_periodes       une ligne par budget et par période de cycle : entrées et charges réglées, prévues,
--                                 restantes et réglées d'avance ; flux des projets imputés au cycle ; prélevé sur le
--                                 patrimoine ; réglé d'un projet et mouvements sans tâche du projet ;
--   PROC_MB_progression_excedent  une ligne par budget de vie qui a un objectif d'excédent et par cycle : cumul des
--                                 résultats des cycles clos, provision par période, progression.
-- Le site lit ces lignes par les lectures `sommesPeriodes` et `progressionExcedent` : il ne recalcule rien.

-- ===================================================================================================================
-- Cadres communs de la section Budget (postes, budgets du cycle, classification et lignes)
-- Source unique partagée par bilans, clôture, projet de vie, projets financés, postes et perspectives.
-- ===================================================================================================================

-- Libellé d'un poste standard (réglage budget.centresStandards), ou « <clé> (retiré) » quand il n'existe plus.
CREATE OR REPLACE FUNCTION "FUNC_MB_poste_standard"(cle text) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT coalesce(
    (SELECT s.valeur ->> 'label'
     FROM jsonb_array_elements(coalesce(outils."FUNC_reglage"('budget.centresStandards'), '[]'::jsonb)) WITH ORDINALITY AS s(valeur, n)
     WHERE s.valeur ->> 'key' = cle
     ORDER BY s.n
     LIMIT 1),
    coalesce(cle, 'null') || ' (retiré)') $$;

-- Postes du profil : postes standards du réglage (ouverts au type d'utilisateur du profil), puis ses propres fiches.
-- `sens` : 'charge', 'income' ou NULL (les deux sens).
CREATE OR REPLACE FUNCTION "FUNC_MB_postes_profil"(profil text, sens text DEFAULT NULL)
RETURNS TABLE (ref text, key text, label text, direction text, standard boolean, ordre integer)
LANGUAGE sql STABLE ROWS 30 AS $$
  SELECT 'std:' || (s.v ->> 'key'), s.v ->> 'key', s.v ->> 'label', s.v ->> 'direction', true, s.n::integer
  FROM jsonb_array_elements(coalesce(outils."FUNC_reglage"('budget.centresStandards'), '[]'::jsonb)) WITH ORDINALITY AS s(v, n)
  WHERE (sens IS NULL OR s.v ->> 'direction' = sens)
    AND (s.v -> 'userTypes' IS NULL OR jsonb_typeof(s.v -> 'userTypes') = 'null'
         OR (s.v -> 'userTypes') ? (SELECT u."userType" FROM "SY_users" u WHERE u.id = profil))
  UNION ALL
  SELECT c.id, c.id, c.label, c.direction, false, (1000000 + c.ord)::integer
  FROM "MB_cost_centers" c
  WHERE c.user_id = profil AND (sens IS NULL OR c.direction = sens) $$;

-- Nature d'une charge selon le réglage bpm.chargesIndispensables : 'indispensable', 'courante', ou 'projet'
-- (ou NULL pour les entrées et pour les charges de projet lorsque `marquer_projet` vaut false).
CREATE OR REPLACE FUNCTION "FUNC_MB_nature_charge"(
  sens text, ref text, est_projet boolean DEFAULT false, marquer_projet boolean DEFAULT true)
RETURNS text LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN sens <> 'charge' THEN NULL
              WHEN est_projet THEN CASE WHEN marquer_projet THEN 'projet' ELSE NULL END
              WHEN coalesce(outils."FUNC_reglage"('bpm.chargesIndispensables'), '[]'::jsonb) ? ref THEN 'indispensable'
              ELSE 'courante' END $$;

-- Statut d'une échéance au jour donné : réglée, non réalisée (période close), en retard, du jour ou à venir.
CREATE OR REPLACE FUNCTION "FUNC_MB_statut_echeance"(
  regle boolean, date_prevue date, jour date, dans_periode_close boolean)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN regle THEN 'settled'
              WHEN dans_periode_close THEN 'unrealized'
              WHEN date_prevue < jour THEN 'late'
              WHEN date_prevue = jour THEN 'due'
              ELSE 'pending' END $$;

-- Budgets du cycle d'un profil (budget de vie et/ou budgets de projet rattachés avec leur enveloppe FN_).
-- `vie` NULL sélectionne tous les budgets de projet du profil ; `en_regime_seulement` ne garde que les projets dotés.
CREATE OR REPLACE FUNCTION "FUNC_MB_budgets_cycle"(
  profil text, vie text, inclure_vie boolean DEFAULT true, en_regime_seulement boolean DEFAULT false)
RETURNS TABLE (id text, projet boolean, "coreProjectId" text, "envelopeId" text, "fundingSource" text,
               "allocationCents" bigint, "allocationDate" date, ord bigint, name text)
LANGUAGE sql STABLE ROWS 10 AS $$
  SELECT b.id, coalesce(b.id <> vie, true), b."coreProjectId", p."envelopeId", e."fundingSource",
         e."amountCents", e."allocationDate", b.ord, coalesce(p.title, b.name)
  FROM "MB_budgets" b
  LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (b.user_id, b."coreProjectId")
  LEFT JOIN "FN_envelopes" e ON (e.user_id, e.id) = (p.user_id, p."envelopeId")
  WHERE b.user_id = profil
    AND ((inclure_vie AND b.id = vie)
         OR ("FUNC_MB_budget_de_projet"(b.role)
             AND (vie IS NULL OR b."parentBudgetId" = vie)
             AND (NOT en_regime_seulement OR "FUNC_FN_enveloppe_en_regime"(e."amountCents", e."allocationDate")))) $$;

-- Lignes réglées du registre d'un budget de vie sur une fenêtre : ses mouvements réglés à leur date réelle, et les
-- mouvements validés des projets qu'il finance par le cycle, à leur date d'imputation (comptés dans le cycle de leur
-- validation). Chaque mouvement est relié à son budget (nom, rôle), à son poste et à sa nature de charge.
CREATE OR REPLACE FUNCTION "FUNC_MB_lignes_reglees"(profil text, vie text, debut date, fin date)
RETURNS TABLE (id text, "budgetId" text, direction text, "realizedCents" bigint, "realizedDate" date,
               "selectedDate" date, label text, "costCenterRef" text, "costCenterLabel" text,
               "projectCharge" boolean, "budgetName" text, nature text)
LANGUAGE sql STABLE ROWS 50 AS $$
  WITH l AS (
    SELECT o.id, o."budgetId", o.direction, o."realizedAmountCents" AS cents, o."realizedDate" AS reelle,
           "FUNC_MQ_date_imputation"(o."accountingDate", o."realizedDate") AS choisie, o.label, o."costCenterId",
           o."standardCostCenter", false AS projet
    FROM "MQ_operations" o
    WHERE o.user_id = profil AND o."budgetId" = vie AND "FUNC_MQ_mouvement_regle"(o.status)
      AND outils."FUNC_dans_periode"(o."realizedDate", debut, fin)
    UNION ALL
    SELECT o.id, o."budgetId", o.direction, o."realizedAmountCents", o."realizedDate", i."effectiveAccountingDate",
           o.label, o."costCenterId", o."standardCostCenter", true
    FROM "VIEW_MP_imputations" i
    JOIN "MQ_operations" o ON (o.user_id, o.id) = (i.user_id, i.id)
    WHERE i.user_id = profil AND i."parentBudgetId" = vie AND i."effectiveFundingSource" = 'cycle'
      AND outils."FUNC_dans_periode"(i."effectiveAccountingDate", debut, fin)
  )
  SELECT l.id, l."budgetId", l.direction, l.cents, l.reelle, l.choisie, btrim(l.label),
         "FUNC_MB_ref_poste"(l."costCenterId", l."standardCostCenter"),
         CASE WHEN l."costCenterId" IS NOT NULL THEN c.label ELSE "FUNC_MB_poste_standard"(l."standardCostCenter") END,
         l.projet, b.name,
         "FUNC_MB_nature_charge"(l.direction, "FUNC_MB_ref_poste"(l."costCenterId", l."standardCostCenter"),
                                 l.projet OR "FUNC_MB_budget_de_projet"(b.role), true)
  FROM l
  JOIN "MB_budgets" b ON (b.user_id, b.id) = (profil, l."budgetId")
  LEFT JOIN "MB_cost_centers" c ON (c.user_id, c.id) = (profil, l."costCenterId") $$;

-- Cadre unique des lignes prévues sur une fenêtre, par date prévue ("FUNC_MB_echeances"), paramétré par `portee` :
--   'vie'     : budget de vie seul (bilans) ;
--   'cloture' : budget de vie + projets en régime, hors dépenses de projet imputées au patrimoine (clôture/impacts) ;
--   'cycle'   : budget de vie + tous ses budgets de projet ; les lignes de projet sur patrimoine restent ouvertes
--               (non marquées 'unrealized' en période close) ; porte nature de charge et écart réglé − prévu (projet de vie).
CREATE OR REPLACE FUNCTION "FUNC_MB_lignes_prevues_cadre"(
  profil text, vie text, lien text, debut date, fin date, jour date, portee text DEFAULT 'vie')
RETURNS TABLE (id text, "pointId" text, kind text, "operationId" text, "recurrenceId" text, "occurrenceDate" date,
               "budgetId" text, projet boolean, direction text, label text, "plannedDate" date, "plannedCents" bigint,
               "realizedDate" date, "realizedCents" bigint, settled boolean, "costCenterId" text,
               "standardCostCenter" text, "categoryId" text, "taskId" text, ref text, nature text,
               point boolean, status text, herite boolean, "ecartCents" bigint)
LANGUAGE sql STABLE ROWS 50 AS $$
  WITH b AS (
    SELECT x.id, x.projet, x."fundingSource"
    FROM "FUNC_MB_budgets_cycle"(profil, vie, true, portee = 'cloture') x
    WHERE portee <> 'vie' OR NOT x.projet
  ),
  base AS (
    SELECT e.*, b.projet,
           "FUNC_MB_ref_poste"(e."costCenterId", e."standardCostCenter") AS ref,
           CASE WHEN b.projet THEN
             "FUNC_MP_source_financement"(o."fundingSource",
                                          CASE WHEN o.id IS NOT NULL THEN o."plannedFundingSource" ELSE r."plannedFundingSource" END,
                                          b."fundingSource")
           END AS source_effective,
           o."entryStatus", o.status AS op_status, o."carriedFromLineId", o."closedAt",
           om."lastChange", o."realizedAmountCents" AS op_realized, o."amountCents" AS op_amount
    FROM "FUNC_MB_echeances"(profil, debut, fin, jour) e
    JOIN b ON b.id = e."budgetId"
    LEFT JOIN "MQ_operations" o ON portee <> 'vie' AND (o.user_id, o.id) = (profil, e."operationId")
    LEFT JOIN "PARAM_objet_meta" om ON portee <> 'vie' AND om.table_name = 'MQ_operations' AND om.object_id = o.id
    LEFT JOIN "MB_recurrences" r ON portee <> 'vie' AND (r.user_id, r.id) = (profil, e."recurrenceId")
  )
  SELECT x.id,
         coalesce(x."recurrenceId" || '@' || to_char(x."occurrenceDate", 'YYYY-MM-DD'), x.id),
         x.kind, x."operationId", x."recurrenceId", x."occurrenceDate", x."budgetId", x.projet,
         x.direction, x.label, x."plannedDate", x."plannedCents", x."realizedDate", x."realizedCents",
         x.settled, x."costCenterId", x."standardCostCenter", x."categoryId", x."taskId",
         x.ref,
         CASE WHEN portee = 'cycle' THEN "FUNC_MB_nature_charge"(x.direction, x.ref, x.projet, false) END,
         x.kind = 'occurrence' OR x."recurrenceId" IS NOT NULL
           OR CASE WHEN x."entryStatus" IS NOT NULL THEN x."entryStatus" = 'planned'
                   ELSE x.op_status <> 'realized' OR x."carriedFromLineId" IS NOT NULL OR x."closedAt" IS NOT NULL
                        OR coalesce(x."lastChange" ->> 'command' = 'realizeOperation', false) END,
         "FUNC_MB_statut_echeance"(
           x.settled, x."plannedDate", jour,
           NOT (x.projet AND x.source_effective = 'patrimoine')
             AND EXISTS (SELECT 1 FROM "CL_closures" k
                         WHERE k.user_id = profil AND k."cycleLinkId" = lien
                           AND outils."FUNC_dans_periode"(x."plannedDate", k."periodStart", k."periodEnd"))),
         x."carriedFromLineId" IS NOT NULL,
         coalesce("FUNC_MQ_ecart"(x.op_status, x.op_realized, x.op_amount),
                  coalesce(x."realizedCents", x."plannedCents") - x."plannedCents")
  FROM base x
  WHERE portee <> 'cloture' OR NOT x.projet OR x.source_effective <> 'patrimoine' $$;

-- ===================================================================================================================
-- Calculs (fonctions d'appoint des procédures)
-- ===================================================================================================================

-- Sommes d'un budget sur chaque période de cycle du profil, de la première jusqu'à la fin de la fenêtre des échéances
-- (jour + 3 ans, "FUNC_MB_fenetre_fin" : les écrans peuvent montrer une période à venir), plus une fenêtre « jusqu'au
-- jour » sans début (cumuls hors cycle). Chaque budget est relié :
--  - à ses lignes réglées par date réelle et à ses lignes prévues par date prévue (mouvements non annulés et
--    occurrences attendues de ses récurrences, "FUNC_MB_echeances") ;
--  - aux mouvements validés des projets dont il est le budget de vie (imputés au cycle ou prélevés sur le patrimoine,
--    à leur date d'imputation) ;
--  - pour un projet, à ses propres mouvements validés et à la tâche de chacun (sans tâche du projet : à rapprocher).
-- Un budget sans aucun mouvement reste listé avec des zéros, d'où les jointures ouvertes sur les sommes.
CREATE OR REPLACE FUNCTION "FUNC_MB_sommes_periodes"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "periodStart" date, "periodEnd" date,
               "incomeRealizedCents" bigint, "chargeRealizedCents" bigint, "incomePlannedCents" bigint,
               "chargePlannedCents" bigint, "incomeRemainingCents" bigint, "chargeRemainingCents" bigint,
               "incomeAdvanceCents" bigint, "chargeAdvanceCents" bigint, "projectChargesCents" bigint,
               "projectIncomesCents" bigint, "patrimoineDrawnCents" bigint, "patrimoineDrawnToEndCents" bigint,
               "patrimoineDrawnBeforeCents" bigint, "projectPaidCents" bigint, "unlinkedCount" integer,
               "unlinkedCents" bigint)
-- Sans compilation JIT : le coût estimé des échéances par période (1 000 lignes supposées par appel) la déclenchait,
-- pour ~100 ms de compilation contre ~10 ms de calcul (relevé EXPLAIN ANALYZE sur la copie).
LANGUAGE sql STABLE SET jit = off AS $$
  WITH p AS (
    SELECT DISTINCT "FUNC_CL_periode_debut"(g.rang, l."anchorDay") AS debut, "FUNC_CL_periode_fin"(g.rang, l."anchorDay") AS fin
    FROM "CL_cycle_links" l
    CROSS JOIN LATERAL generate_series("FUNC_CL_periode_rang"(l."startDate", l."anchorDay"),
                                       greatest("FUNC_CL_periode_rang"(l."startDate", l."anchorDay"),
                                                "FUNC_CL_periode_rang"("FUNC_MB_fenetre_fin"(jour), l."anchorDay"))) AS g(rang)
    WHERE l.user_id = profil AND "FUNC_CL_cycle_actif"(l.state)
    UNION ALL
    SELECT NULL::date, jour
  ),
  b AS (SELECT b.id, b."coreProjectId" FROM "MB_budgets" b WHERE b.user_id = profil),
  -- Lignes réglées, par date réelle.
  r AS (
    SELECT o."budgetId", p.debut, p.fin,
           sum(o."realizedAmountCents") FILTER (WHERE o.direction = 'income') AS recu,
           sum(o."realizedAmountCents") FILTER (WHERE o.direction = 'charge') AS paye
    FROM "MQ_operations" o
    JOIN p ON outils."FUNC_dans_periode"(o."realizedDate", p.debut, p.fin)
    WHERE o.user_id = profil AND "FUNC_MQ_mouvement_regle"(o.status)
    GROUP BY o."budgetId", p.debut, p.fin
  ),
  -- Lignes prévues des périodes, lues en une fois sur toute leur étendue puis rangées par date prévue : prévu, restant
  -- (pas encore réglé), réglé d'avance (avant le début).
  e AS (
    SELECT e."budgetId", p.debut, p.fin,
           sum(e."plannedCents") FILTER (WHERE e.direction = 'income') AS recu_prevu,
           sum(e."plannedCents") FILTER (WHERE e.direction = 'charge') AS paye_prevu,
           sum(e."plannedCents") FILTER (WHERE e.direction = 'income' AND NOT e.settled) AS recu_reste,
           sum(e."plannedCents") FILTER (WHERE e.direction = 'charge' AND NOT e.settled) AS paye_reste,
           sum(e."realizedCents") FILTER (WHERE e.direction = 'income' AND e.settled AND e."realizedDate" < p.debut) AS recu_avance,
           sum(e."realizedCents") FILTER (WHERE e.direction = 'charge' AND e.settled AND e."realizedDate" < p.debut) AS paye_avance
    FROM "FUNC_MB_echeances"(profil, (SELECT min(p.debut) FROM p), (SELECT max(p.fin) FROM p WHERE p.debut IS NOT NULL), jour) e
    JOIN p ON p.debut IS NOT NULL AND outils."FUNC_dans_periode"(e."plannedDate", p.debut, p.fin)
    GROUP BY e."budgetId", p.debut, p.fin
  ),
  -- Mouvements validés des projets, rattachés à leur budget de vie.
  v AS (
    SELECT i."parentBudgetId" AS "budgetId", p.debut, p.fin,
           sum(i."realizedAmountCents") FILTER (WHERE i."effectiveFundingSource" = 'cycle' AND i.direction = 'charge'
             AND outils."FUNC_dans_periode"(i."effectiveAccountingDate", p.debut, p.fin)) AS charges_projets,
           sum(i."realizedAmountCents") FILTER (WHERE i."effectiveFundingSource" = 'cycle' AND i.direction = 'income'
             AND outils."FUNC_dans_periode"(i."effectiveAccountingDate", p.debut, p.fin)) AS revenus_projets,
           sum(i."projectMoveCents") FILTER (WHERE i."effectiveFundingSource" = 'patrimoine'
             AND i."effectiveAccountingDate" <= p.fin AND (p.debut IS NULL OR i."effectiveAccountingDate" >= p.debut)) AS preleve,
           sum(i."projectMoveCents") FILTER (WHERE i."effectiveFundingSource" = 'patrimoine'
             AND i."effectiveAccountingDate" <= p.fin) AS preleve_fin,
           sum(i."projectMoveCents") FILTER (WHERE i."effectiveFundingSource" = 'patrimoine'
             AND i."effectiveAccountingDate" <= coalesce(p.debut - 1, p.fin)) AS preleve_avant
    FROM "VIEW_MP_imputations" i
    CROSS JOIN p
    WHERE i.user_id = profil AND i."parentBudgetId" IS NOT NULL
    GROUP BY i."parentBudgetId", p.debut, p.fin
  ),
  -- Mouvements validés d'un projet dans la période, et ceux sans tâche du projet (en valeur absolue).
  m AS (
    SELECT i."budgetId", p.debut, p.fin, sum(i."projectMoveCents") AS regle,
           count(*) FILTER (WHERE t.id IS NULL)::integer AS sans_tache,
           sum(abs(i."projectMoveCents")) FILTER (WHERE t.id IS NULL) AS sans_tache_cents
    FROM "VIEW_MP_imputations" i
    JOIN p ON outils."FUNC_dans_periode"(i."effectiveAccountingDate", p.debut, p.fin)
    LEFT JOIN "MP_tasks" t ON t.user_id = i.user_id AND t.id = i."taskId" AND t."projectId" = i."coreProjectId"
    WHERE i.user_id = profil
    GROUP BY i."budgetId", p.debut, p.fin
  )
  SELECT b.id || '|' || coalesce(p.debut::text, '') || '|' || p.fin::text, b.id, p.debut, p.fin,
         coalesce(r.recu, 0)::bigint, coalesce(r.paye, 0)::bigint, coalesce(e.recu_prevu, 0)::bigint,
         coalesce(e.paye_prevu, 0)::bigint, coalesce(e.recu_reste, 0)::bigint, coalesce(e.paye_reste, 0)::bigint,
         coalesce(e.recu_avance, 0)::bigint, coalesce(e.paye_avance, 0)::bigint, coalesce(v.charges_projets, 0)::bigint,
         coalesce(v.revenus_projets, 0)::bigint, coalesce(v.preleve, 0)::bigint, coalesce(v.preleve_fin, 0)::bigint,
         coalesce(v.preleve_avant, 0)::bigint, coalesce(m.regle, 0)::bigint, coalesce(m.sans_tache, 0),
         coalesce(m.sans_tache_cents, 0)::bigint
  FROM b
  CROSS JOIN p
  LEFT JOIN r ON (r."budgetId", r.debut, r.fin) IS NOT DISTINCT FROM (b.id, p.debut, p.fin)
  LEFT JOIN e ON (e."budgetId", e.debut, e.fin) IS NOT DISTINCT FROM (b.id, p.debut, p.fin)
  LEFT JOIN v ON (v."budgetId", v.debut, v.fin) IS NOT DISTINCT FROM (b.id, p.debut, p.fin)
  LEFT JOIN m ON (m."budgetId", m.debut, m.fin) IS NOT DISTINCT FROM (b.id, p.debut, p.fin)
  ORDER BY 1 $$;

-- Progression de l'objectif d'excédent d'un budget de vie, pour chaque cycle du profil (et sans cycle) : résultats des
-- cycles clos depuis la période de départ de l'objectif (agrégat budget.cumulResultats), provision par période
-- (budget.provisionParPeriode) et progression (budget.progressionExcedent). Un budget sans clôture reste listé avec un
-- cumul nul, d'où la jointure ouverte sur les clôtures.
CREATE OR REPLACE FUNCTION "FUNC_MB_progression_excedent"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "cycleLinkId" text, "targetCents" bigint, periods integer, "startKey" text,
               "cumulatedCents" bigint, "closedPeriods" integer, "perPeriodCents" bigint, "progressPct" double precision,
               "endKey" text, "targetToDateCents" bigint, "gapCents" bigint, "onTrack" boolean, "remainingPeriods" integer,
               "remainingCents" bigint, "requiredPerPeriodCents" bigint, reached boolean)
LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH s AS (
      SELECT b.id, b."surplusTargetCents" AS objectif,
             b."surplusPeriods" AS periodes, b."surplusStartKey" AS depart
      FROM "MB_budgets" b
      WHERE b.user_id = $1
        AND b."surplusTargetCents" IS NOT NULL
        AND b."surplusPeriods" IS NOT NULL
        AND b."surplusStartKey" IS NOT NULL
    ),
    c AS (SELECT l.id FROM "CL_cycle_links" l WHERE l.user_id = $1 UNION ALL SELECT ''),
    x AS (
      SELECT s.id, c.id AS lien, s.objectif, s.periodes, s.depart,
             outils."FUNC_arrondi"(coalesce(sum(%1$s), 0), %2$s)::bigint AS cumul, count(k.id)::integer AS clos
      FROM s CROSS JOIN c
      LEFT JOIN "CL_closures" k ON k.user_id = $1 AND k."cycleLinkId" = c.id AND k."periodKey" >= s.depart
      GROUP BY s.id, c.id, s.objectif, s.periodes, s.depart
    ),
    -- Plan de l'objectif : objectif à date (par période × cycles clos), cycles restants, reste à constituer.
    y AS (
      SELECT x.id, x.lien, x.objectif, x.periodes, x.depart, x.cumul, x.clos,
             (%3$s)::bigint AS par_periode, (%4$s)::double precision AS progression,
             greatest(x.periodes - x.clos, 0) AS restants
      FROM x
    ),
    z AS (
      SELECT y.id, y.lien, y.objectif, y.periodes, y.depart, y.cumul, y.clos, y.par_periode, y.progression, y.restants,
             (%5$s)::bigint AS a_date, (%6$s)::bigint AS reste
      FROM y
    )
    SELECT z.id || '|' || z.lien, z.id, z.lien, z.objectif, z.periodes, z.depart, z.cumul, z.clos, z.par_periode,
           z.progression,
           to_char(to_date(z.depart || '-01', 'YYYY-MM-DD') + make_interval(months => z.periodes - 1), 'YYYY-MM'),
           z.a_date, (%7$s)::bigint, z.cumul >= z.a_date, z.restants, z.reste, (%8$s)::bigint, z.cumul >= z.objectif
    FROM z
    ORDER BY 1
  $q$,
    outils."FUNC_formule_appliquee"('budget.cumulResultats', ARRAY['montant'], ARRAY['k."resultCents"']),
    coalesce(outils."FUNC_formule_decimales"('budget.cumulResultats')::text, 'NULL'),
    outils."FUNC_formule_arrondie"('budget.provisionParPeriode', ARRAY['objectif', 'periodes'], ARRAY['x.objectif', 'x.periodes']),
    outils."FUNC_formule_arrondie"('budget.progressionExcedent', ARRAY['cumul', 'objectif'], ARRAY['x.cumul', 'x.objectif']),
    outils."FUNC_formule_arrondie"('cycle.objectifADate', ARRAY['parPeriode', 'periodesCloses'], ARRAY['y.par_periode', 'y.clos']),
    outils."FUNC_formule_arrondie"('cycle.resteAConstituer', ARRAY['objectif', 'cumul'], ARRAY['y.objectif', 'y.cumul']),
    outils."FUNC_formule_arrondie"('cycle.ecartALObjectif', ARRAY['cumul', 'objectifADate'], ARRAY['z.cumul', 'z.a_date']),
    outils."FUNC_formule_arrondie"('cycle.requisParPeriode', ARRAY['reste', 'periodesRestantes'], ARRAY['z.reste', 'z.restants']))
  USING profil, jour;
END $$;

-- ===================================================================================================================
-- Procédures (mécanisme commun, voir 08-procedures.sql)
-- ===================================================================================================================

-- Entrées communes des sommes du budget : tout ce qui change leurs chiffres, une ligne par objet lu (sorte,
-- identifiant, valeurs), dans un ordre fixe — budgets, mouvements, récurrences, tâches, liaisons de cycle, cycles,
-- clôtures —, puis les formules en vigueur.
CREATE OR REPLACE FUNCTION "FUNC_MB_sommes_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$
  SELECT x.sorte, x.id, x.valeurs FROM (
    SELECT 'budget' AS sorte, b.id, row(b.role, b."parentBudgetId", b."coreProjectId",
                                       b."savingsTargetCents", b."surplusTargetCents", b."surplusPeriods", b."surplusStartKey")::text AS valeurs
    FROM "MB_budgets" b WHERE b.user_id = profil
    UNION ALL
    SELECT 'projet', p.id, row(p."envelopeId")::text FROM "MP_core_projects" p WHERE p.user_id = profil
    UNION ALL
    SELECT 'enveloppe', e.id, row(e."amountCents", e."allocationDate", e."fundingSource")::text
    FROM "FN_envelopes" e WHERE e.user_id = profil
    UNION ALL
    SELECT 'mouvement', o.id, row(o."budgetId", o."taskId", o.status, o.direction, o."amountCents", o."realizedAmountCents",
                                  o.date, o."accountingDate", o."realizedDate", o."recurrenceId", o."occurrenceDate",
                                  o."fundingSource", o."plannedFundingSource", o."independentIncome")::text
    FROM "MQ_operations" o WHERE o.user_id = profil
    UNION ALL
    SELECT 'recurrence', r.id, row(r."budgetId", r.direction, r."amountCents", r.cadence, r."firstDate", r."endDate",
                                   r."cancelledAt")::text
    FROM "MB_recurrences" r WHERE r.user_id = profil
    UNION ALL
    SELECT 'tache', t.id, row(t."projectId")::text FROM "MP_tasks" t WHERE t.user_id = profil
    UNION ALL
    SELECT 'liaison', l.id, row(l."anchorDay", l."startDate", l.state)::text FROM "CL_cycle_links" l WHERE l.user_id = profil
    UNION ALL
    SELECT 'cycle', c.id, row(c."cycleLinkId", c."periodKey", c."idCycle")::text FROM "CL_cycles" c WHERE c.user_id = profil
    UNION ALL
    SELECT 'cloture', k.id, row(k."cycleLinkId", k."periodKey", k."resultCents")::text FROM "CL_closures" k WHERE k.user_id = profil
    UNION ALL
    SELECT 'formule', f.cle, outils."FUNC_formule_sql"(f.cle)
    FROM unnest(ARRAY['budget.cumulResultats', 'budget.provisionParPeriode', 'budget.progressionExcedent',
                      'cycle.objectifADate', 'cycle.resteAConstituer', 'cycle.ecartALObjectif', 'cycle.requisParPeriode']) AS f(cle)
  ) x
  ORDER BY x.sorte, x.id $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_sommes_periodes_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MB_sommes_entrees"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_progression_excedent_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MB_sommes_entrees"(profil) e $$;

-- Tables des entrées enregistrées (même forme pour les deux procédures).
CREATE TABLE IF NOT EXISTS "MB_ent_sommes_periodes" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "MB_ent_progression_excedent" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));

-- Résultats enregistrés : mêmes colonnes que les fonctions de calcul.
CREATE TABLE IF NOT EXISTS "MB_res_sommes_periodes" (
  user_id text NOT NULL, id text NOT NULL, "budgetId" text, "periodStart" date, "periodEnd" date,
  "incomeRealizedCents" bigint, "chargeRealizedCents" bigint, "incomePlannedCents" bigint,
  "chargePlannedCents" bigint, "incomeRemainingCents" bigint, "chargeRemainingCents" bigint,
  "incomeAdvanceCents" bigint, "chargeAdvanceCents" bigint, "projectChargesCents" bigint,
  "projectIncomesCents" bigint, "patrimoineDrawnCents" bigint, "patrimoineDrawnToEndCents" bigint,
  "patrimoineDrawnBeforeCents" bigint, "projectPaidCents" bigint, "unlinkedCount" integer, "unlinkedCents" bigint,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "MB_res_progression_excedent" (
  user_id text NOT NULL, id text NOT NULL, "budgetId" text, "cycleLinkId" text, "targetCents" bigint,
  periods integer, "startKey" text, "cumulatedCents" bigint, "closedPeriods" integer, "perPeriodCents" bigint,
  "progressPct" double precision, "endKey" text, "targetToDateCents" bigint, "gapCents" bigint, "onTrack" boolean,
  "remainingPeriods" integer, "remainingCents" bigint, "requiredPerPeriodCents" bigint, reached boolean,
  PRIMARY KEY (user_id, id));

CALL outils."PROC_declarer_famille"('sommes',
  $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MB_sommes_entrees"($1) e$e$,
  '11-budget.sql');

CALL outils."PROC_declarer_procedure"('PROC_MB_sommes_periodes', 'MB', 'sommes_periodes', 10, ARRAY['sommes'], '11-budget.sql');
-- Sommes des budgets d'un profil par période de cycle, au jour donné (calcul : "FUNC_MB_sommes_periodes").
CREATE OR REPLACE PROCEDURE "PROC_MB_sommes_periodes"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
BEGIN
  CALL outils."PROC_executer_traitement"('PROC_MB_sommes_periodes', profil, jour, mode, resultat, issue, empreinte);
END $$;

CALL outils."PROC_declarer_procedure"('PROC_MB_progression_excedent', 'MB', 'progression_excedent', 20, ARRAY['sommes'], '11-budget.sql');
-- Progression de l'objectif d'excédent du profil (calcul : "FUNC_MB_progression_excedent").
CREATE OR REPLACE PROCEDURE "PROC_MB_progression_excedent"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
BEGIN
  CALL outils."PROC_executer_traitement"('PROC_MB_progression_excedent', profil, jour, mode, resultat, issue, empreinte);
END $$;

-- Lot complet de la section Budget (MB_) : exécute dans l'ordre les procédures MB de PARAM_procedures.
CREATE OR REPLACE PROCEDURE "PROC_MB_lot"(profil text, jour date, mode text)
LANGUAGE plpgsql AS $$
BEGIN
  CALL outils."PROC_executer_lot"('MB', profil, jour, mode);
END $$;
