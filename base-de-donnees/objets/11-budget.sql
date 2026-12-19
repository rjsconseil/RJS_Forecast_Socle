-- Sommes du budget (section Budget, MB_) : ce que le site additionnait en JavaScript est calculé par la base. Deux
-- procédures, une par fonctionnalité de page, au mécanisme commun (08-procedures.sql) :
--   PROC_MB_sommes_periodes       une ligne par budget et par période de cycle : entrées et charges réglées, prévues,
--                                 restantes et réglées d'avance ; flux des projets imputés au cycle ; prélevé sur le
--                                 patrimoine ; réglé d'un projet et mouvements sans tâche du projet ;
--   PROC_MB_progression_excedent  une ligne par budget de vie qui a un objectif d'excédent et par cycle : cumul des
--                                 résultats des cycles clos, provision par période, progression.
-- Le site lit ces lignes par les lectures `sommesPeriodes` et `progressionExcedent` : il ne recalcule rien.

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

-- Sommes des budgets d'un profil par période de cycle, au jour donné (calcul : "FUNC_MB_sommes_periodes").
CREATE OR REPLACE PROCEDURE "PROC_MB_sommes_periodes"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MB_sommes_periodes';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `sommes` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('sommes', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MB_sommes_entrees"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MB_ent_sommes_periodes" WHERE user_id = profil;
      INSERT INTO "MB_ent_sommes_periodes" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MB_sommes_periodes_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MB_sommes_periodes_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."budgetId", r."periodStart", r."periodEnd", r."incomeRealizedCents", r."chargeRealizedCents",
        r."incomePlannedCents", r."chargePlannedCents", r."incomeRemainingCents", r."chargeRemainingCents",
        r."incomeAdvanceCents", r."chargeAdvanceCents", r."projectChargesCents", r."projectIncomesCents",
        r."patrimoineDrawnCents", r."patrimoineDrawnToEndCents", r."patrimoineDrawnBeforeCents",
        r."projectPaidCents", r."unlinkedCount", r."unlinkedCents"
        FROM "MB_res_sommes_periodes" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."budgetId", f."periodStart", f."periodEnd", f."incomeRealizedCents", f."chargeRealizedCents",
        f."incomePlannedCents", f."chargePlannedCents", f."incomeRemainingCents", f."chargeRemainingCents",
        f."incomeAdvanceCents", f."chargeAdvanceCents", f."projectChargesCents", f."projectIncomesCents",
        f."patrimoineDrawnCents", f."patrimoineDrawnToEndCents", f."patrimoineDrawnBeforeCents",
        f."projectPaidCents", f."unlinkedCount", f."unlinkedCents"
        FROM "FUNC_MB_sommes_periodes"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MB_ent_sommes_periodes" WHERE user_id = profil;
    INSERT INTO "MB_ent_sommes_periodes" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MB_sommes_periodes_entrees"(profil) e;
    DELETE FROM "MB_res_sommes_periodes" WHERE user_id = profil;
    INSERT INTO "MB_res_sommes_periodes" (user_id, id, "budgetId", "periodStart", "periodEnd", "incomeRealizedCents", "chargeRealizedCents",
      "incomePlannedCents", "chargePlannedCents", "incomeRemainingCents", "chargeRemainingCents",
      "incomeAdvanceCents", "chargeAdvanceCents", "projectChargesCents", "projectIncomesCents",
      "patrimoineDrawnCents", "patrimoineDrawnToEndCents", "patrimoineDrawnBeforeCents", "projectPaidCents",
      "unlinkedCount", "unlinkedCents")
    SELECT profil, f.id, f."budgetId", f."periodStart", f."periodEnd", f."incomeRealizedCents", f."chargeRealizedCents",
      f."incomePlannedCents", f."chargePlannedCents", f."incomeRemainingCents", f."chargeRemainingCents",
      f."incomeAdvanceCents", f."chargeAdvanceCents", f."projectChargesCents", f."projectIncomesCents",
      f."patrimoineDrawnCents", f."patrimoineDrawnToEndCents", f."patrimoineDrawnBeforeCents",
      f."projectPaidCents", f."unlinkedCount", f."unlinkedCents"
    FROM "FUNC_MB_sommes_periodes"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."budgetId", r."periodStart", r."periodEnd", r."incomeRealizedCents", r."chargeRealizedCents",
    r."incomePlannedCents", r."chargePlannedCents", r."incomeRemainingCents", r."chargeRemainingCents",
    r."incomeAdvanceCents", r."chargeAdvanceCents", r."projectChargesCents", r."projectIncomesCents",
    r."patrimoineDrawnCents", r."patrimoineDrawnToEndCents", r."patrimoineDrawnBeforeCents",
    r."projectPaidCents", r."unlinkedCount", r."unlinkedCents"
    FROM "MB_res_sommes_periodes" r WHERE r.user_id = profil;
END $$;

-- Progression des objectifs d'excédent d'un profil, au jour donné (calcul : "FUNC_MB_progression_excedent").
CREATE OR REPLACE PROCEDURE "PROC_MB_progression_excedent"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MB_progression_excedent';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `sommes` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('sommes', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MB_sommes_entrees"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MB_ent_progression_excedent" WHERE user_id = profil;
      INSERT INTO "MB_ent_progression_excedent" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MB_progression_excedent_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MB_progression_excedent_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."budgetId", r."cycleLinkId", r."targetCents", r.periods, r."startKey", r."cumulatedCents",
        r."closedPeriods", r."perPeriodCents", r."progressPct", r."endKey", r."targetToDateCents", r."gapCents", r."onTrack", r."remainingPeriods", r."remainingCents", r."requiredPerPeriodCents", r.reached
        FROM "MB_res_progression_excedent" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."budgetId", f."cycleLinkId", f."targetCents", f.periods, f."startKey", f."cumulatedCents",
        f."closedPeriods", f."perPeriodCents", f."progressPct", f."endKey", f."targetToDateCents", f."gapCents", f."onTrack", f."remainingPeriods", f."remainingCents", f."requiredPerPeriodCents", f.reached
        FROM "FUNC_MB_progression_excedent"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MB_ent_progression_excedent" WHERE user_id = profil;
    INSERT INTO "MB_ent_progression_excedent" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MB_progression_excedent_entrees"(profil) e;
    DELETE FROM "MB_res_progression_excedent" WHERE user_id = profil;
    INSERT INTO "MB_res_progression_excedent" (user_id, id, "budgetId", "cycleLinkId", "targetCents", periods, "startKey", "cumulatedCents", "closedPeriods",
      "perPeriodCents", "progressPct", "endKey", "targetToDateCents", "gapCents", "onTrack", "remainingPeriods", "remainingCents",
      "requiredPerPeriodCents", reached)
    SELECT profil, f.id, f."budgetId", f."cycleLinkId", f."targetCents", f.periods, f."startKey", f."cumulatedCents",
      f."closedPeriods", f."perPeriodCents", f."progressPct", f."endKey", f."targetToDateCents", f."gapCents", f."onTrack", f."remainingPeriods", f."remainingCents", f."requiredPerPeriodCents", f.reached
    FROM "FUNC_MB_progression_excedent"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."budgetId", r."cycleLinkId", r."targetCents", r.periods, r."startKey", r."cumulatedCents",
    r."closedPeriods", r."perPeriodCents", r."progressPct", r."endKey", r."targetToDateCents", r."gapCents", r."onTrack", r."remainingPeriods", r."remainingCents", r."requiredPerPeriodCents", r.reached
    FROM "MB_res_progression_excedent" r WHERE r.user_id = profil;
END $$;

-- Lot complet de la section Budget : chaque procédure de la section, dans le mode demandé.
CREATE OR REPLACE PROCEDURE "PROC_MB_lot"(profil text, jour date, mode text)
LANGUAGE plpgsql AS $$
DECLARE
  r refcursor; i text; e text;
  fige_avant constant text := outils."FUNC_figer_entrees"();
BEGIN
  CALL "PROC_MB_sommes_periodes"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MB_progression_excedent"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MB_postes"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MB_postes_totaux"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MB_impact"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MB_perspectives"(profil, jour, mode, r, i, e); CLOSE r;
  PERFORM set_config('rjs.entrees_figees', fige_avant, true);
END $$;
