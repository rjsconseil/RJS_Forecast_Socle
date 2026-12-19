-- CODE D'INSTALLATION DE LA BASE — perspectives du budget (section Mon budget, MB_).
-- Pages Impact (chaque budget dans une période), Échéances (ce qui reste à régler) et Directives (somme des
-- plafonds) : sommes des lignes du registre faites par la base, avec les formules réglables (Réglages › Calculs
-- de base).

-- Impact de chaque budget du profil dans chaque période lisible du cycle actif (de la première à la courante) :
-- reçu et dépensé par les règlements de la période (date réelle, "VIEW_MQ_flux_jour"), leur solde, ce qui reste à
-- recevoir et à payer sur ses échéances non réglées de la période ("FUNC_MB_echeances") et le solde attendu.
-- Chaque budget est relié à chaque période : un budget sans mouvement garde sa ligne à zéro.
CREATE OR REPLACE FUNCTION "FUNC_MB_impact"(profil text, jour date)
RETURNS TABLE (id text, "periodKey" text, "budgetId" text, "receivedCents" bigint, "spentCents" bigint,
               "netCents" bigint, "toReceiveCents" bigint, "toPayCents" bigint, "expectedNetCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH p AS (
    SELECT c."periodKey", c."periodStart", c."periodEnd"
    FROM "FUNC_CL_vie_cadre"(profil, jour) c
    JOIN "CL_cycle_links" l ON (l.user_id, l.id) = (profil, c."cycleLinkId")
    WHERE l.state = 'active'
  ),
  r AS (
    SELECT p."periodKey", d."budgetId", sum(d.income_cents)::bigint AS recu, sum(d.expense_cents)::bigint AS depense,
           sum(d.net_cents)::bigint AS solde
    FROM p JOIN "VIEW_MQ_flux_jour" d ON d.user_id = profil AND outils."FUNC_dans_periode"(d."realizedDate", p."periodStart", p."periodEnd")
    GROUP BY p."periodKey", d."budgetId"
  ),
  e AS (
    SELECT p."periodKey", x."budgetId",
           coalesce(sum(x."plannedCents") FILTER (WHERE x.direction = 'income'), 0)::bigint AS a_recevoir,
           coalesce(sum(x."plannedCents") FILTER (WHERE x.direction = 'charge'), 0)::bigint AS a_payer
    FROM p CROSS JOIN LATERAL "FUNC_MB_echeances"(profil, p."periodStart", p."periodEnd", jour) x
    WHERE NOT x.settled
    GROUP BY p."periodKey", x."budgetId"
  ),
  t AS (
    SELECT p."periodKey", b.id AS budget, coalesce(r.recu, 0) AS recu, coalesce(r.depense, 0) AS depense,
           coalesce(r.solde, 0) AS solde, coalesce(e.a_recevoir, 0) AS a_recevoir, coalesce(e.a_payer, 0) AS a_payer
    FROM p
    CROSS JOIN "MB_budgets" b
    LEFT JOIN r ON (r."periodKey", r."budgetId") = (p."periodKey", b.id)
    LEFT JOIN e ON (e."periodKey", e."budgetId") = (p."periodKey", b.id)
    WHERE b.user_id = profil
  )
  SELECT t."periodKey" || '|' || t.budget, t."periodKey", t.budget, t.recu, t.depense, t.solde, t.a_recevoir, t.a_payer,
         t.recu - t.depense + t.a_recevoir - t.a_payer
  FROM t
  ORDER BY 1 $$;

-- Perspectives du budget de vie de chaque composition du profil :
--  - plafonds : nombre de postes plafonnés et somme de leurs plafonds (cycle.sommeDesPlafonds ; aucune somme sans
--    plafond) ;
--  - échéances : les lignes prévues non réglées de tous les budgets du profil, de la première période ouverte du cycle
--    actif (au plus tôt deux ans avant le jour, au plus tard un an avant) jusqu'au jour. Celles d'une période close sont
--    non réalisées : leur nombre et leur effet sur le résultat (budget.nonRealiseSigne) ; les autres font le solde à
--    traiter (budget.soldePrevu) ;
--  - objectifs datés du profil (non retirés) : somme de leurs montants visés en euros d'aujourd'hui
--    (patrimoine.ciblesDesObjectifs).
CREATE OR REPLACE FUNCTION "FUNC_MB_perspectives"(profil text, jour date)
RETURNS TABLE (id text, "capsCount" integer, "capsSumCents" bigint, "dueTotalCents" bigint,
               "dueUnrealizedCount" integer, "dueUnrealizedNetCents" bigint, "goalsTargetTodayCents" bigint)
LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH v AS (SELECT DISTINCT m."budgetId" AS vie FROM "CL_bpm_compositions" m WHERE m.user_id = $1),
    l AS (SELECT k.id FROM "CL_cycle_links" k WHERE k.user_id = $1 AND k.state = 'active' ORDER BY k.id LIMIT 1),
    o AS (SELECT min(c."ouvertDepuis") AS ouvert FROM "FUNC_CL_vie_cadre"($1, $2) c JOIN l ON l.id = c."cycleLinkId"),
    f AS (
      SELECT greatest(least(coalesce(o.ouvert, $2 - 366), $2 - 366), $2 - 730) AS debut FROM o
    ),
    x AS (
      SELECT e.direction, e."plannedCents",
             EXISTS (SELECT 1 FROM "CL_closures" k JOIN l ON l.id = k."cycleLinkId"
                     WHERE k.user_id = $1 AND outils."FUNC_dans_periode"(e."plannedDate", k."periodStart", k."periodEnd")) AS non_realise
      FROM f CROSS JOIN LATERAL "FUNC_MB_echeances"($1, f.debut, $2, $2) e
      WHERE NOT e.settled
    ),
    d AS (
      SELECT outils."FUNC_arrondi"(coalesce(sum(%1$s) FILTER (WHERE NOT x.non_realise), 0), %2$s)::bigint AS solde,
             count(*) FILTER (WHERE x.non_realise)::integer AS nb,
             outils."FUNC_arrondi"(coalesce(sum(%3$s), 0), %4$s)::bigint AS non_realise
      FROM x
    ),
    p AS (
      SELECT v.vie, count(c."capCents")::integer AS nb,
             CASE WHEN count(c."capCents") > 0 THEN outils."FUNC_arrondi"(sum(%5$s), %6$s)::bigint END AS somme
      FROM v LEFT JOIN "VIEW_MB_plafonds" c ON (c.user_id, c."budgetId") = ($1, v.vie)
      GROUP BY v.vie
    ),
    g AS (
      SELECT outils."FUNC_arrondi"(coalesce(sum(%7$s), 0), %8$s)::bigint AS cibles
      FROM "PT_life_goals" o WHERE o.user_id = $1 AND NOT coalesce(o.removed, false)
    )
    SELECT p.vie, p.nb, p.somme, d.solde, d.nb, d.non_realise, g.cibles
    FROM p CROSS JOIN d CROSS JOIN g
    ORDER BY 1
  $q$,
    outils."FUNC_formule_appliquee"('budget.soldePrevu', ARRAY['montantPrevu', 'estEntree'], ARRAY['x."plannedCents"', '(x.direction = ''income'')::integer']),
    coalesce(outils."FUNC_formule_decimales"('budget.soldePrevu')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('budget.nonRealiseSigne', ARRAY['montantPrevu', 'estEntree', 'estNonRealise'],
      ARRAY['x."plannedCents"', '(x.direction = ''income'')::integer', 'x.non_realise::integer']),
    coalesce(outils."FUNC_formule_decimales"('budget.nonRealiseSigne')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('cycle.sommeDesPlafonds', ARRAY['montant'], ARRAY['c."capCents"']),
    coalesce(outils."FUNC_formule_decimales"('cycle.sommeDesPlafonds')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('patrimoine.ciblesDesObjectifs', ARRAY['montant'], ARRAY['coalesce(o."targetTodayCents", 0)']),
    coalesce(outils."FUNC_formule_decimales"('patrimoine.ciblesDesObjectifs')::text, 'NULL'))
  USING profil, jour;
END $$;

-- ===================================================================================================================
-- Procédures (mécanisme commun, voir 08-procedures.sql)
-- ===================================================================================================================

-- Entrées communes des perspectives : budgets (plafonds), mouvements et définitions récurrentes (poste, montants, dates),
-- postes du profil et son type d'utilisateur, compositions, liaisons, cycles et clôtures (plafonds figés),
-- imputations des mouvements de projet, le réglage des postes standards, puis les formules en vigueur.
CREATE OR REPLACE FUNCTION "FUNC_MB_perspectives_entrees_communes"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$
  SELECT x.sorte, x.id, x.valeurs FROM (
    SELECT 'budget' AS sorte, b.id, row(b.role, b."parentBudgetId", b.name)::text AS valeurs
    FROM "MB_budgets" b WHERE b.user_id = profil
    UNION ALL
    SELECT 'plafond', bc.id, row(bc."budgetId", bc."costCenterRef", bc."capCents", bc.state)::text
    FROM "MB_budget_caps" bc WHERE bc.user_id = profil AND bc.state = 'active'
    UNION ALL
    SELECT 'mouvement', o.id, row(o."budgetId", o.status, o.direction, o."amountCents", o."realizedAmountCents", o.date,
                                  o."accountingDate", o."realizedDate", o."recurrenceId", o."occurrenceDate", o.label,
                                  o."costCenterId", o."standardCostCenter", o."fundingSource")::text
    FROM "MQ_operations" o WHERE o.user_id = profil
    UNION ALL
    SELECT 'recurrence', r.id, row(r."budgetId", r.direction, r."amountCents", r.cadence, r."firstDate", r."endDate",
                                   r."cancelledAt", r.label, r."costCenterId", r."standardCostCenter")::text
    FROM "MB_recurrences" r WHERE r.user_id = profil
    UNION ALL
    SELECT 'poste', c.id, row(c.label, c.direction, c.ord)::text FROM "MB_cost_centers" c WHERE c.user_id = profil
    UNION ALL
    SELECT 'utilisateur', u.id, row(u."userType")::text FROM "SY_users" u WHERE u.id = profil
    UNION ALL
    SELECT 'composition', m.id, row(m."budgetId")::text FROM "CL_bpm_compositions" m WHERE m.user_id = profil
    UNION ALL
    SELECT 'liaison', l.id, row(l."bpmCompositionId", l."anchorDay", l."startDate", l.state)::text
    FROM "CL_cycle_links" l WHERE l.user_id = profil
    UNION ALL
    SELECT 'cycle', c.id, row(c."cycleLinkId", c."periodKey", c."idCycle")::text FROM "CL_cycles" c WHERE c.user_id = profil
    UNION ALL
    SELECT 'cloture', k.id, row(k."cycleLinkId", k."periodKey", k."capsFrozen")::text FROM "CL_closures" k WHERE k.user_id = profil
    UNION ALL
    SELECT 'plafond_cloture', cc.id, row(cc."closureId", cc."costCenterRef", cc."capCents")::text
    FROM "CL_closure_caps" cc WHERE cc.user_id = profil
    UNION ALL
    SELECT 'imputation', i.id, row(i."budgetId", i."parentBudgetId", i."effectiveFundingSource", i."effectiveAccountingDate")::text
    FROM "VIEW_MP_imputations" i WHERE i.user_id = profil
    UNION ALL
    SELECT 'objectif', o.id, row(o."targetTodayCents", o.removed)::text FROM "PT_life_goals" o WHERE o.user_id = profil
    UNION ALL
    SELECT 'reglage', r.cle, outils."FUNC_reglage"(r.cle)::text
    FROM unnest(ARRAY['budget.centresStandards', 'bpm.chargesIndispensables']) AS r(cle)
    UNION ALL
    SELECT 'formule', f.cle, outils."FUNC_formule_sql"(f.cle)
    FROM unnest(ARRAY['budget.soldePrevu', 'budget.nonRealiseSigne', 'cycle.sommeDesPlafonds', 'patrimoine.ciblesDesObjectifs']) AS f(cle)
  ) x
  ORDER BY x.sorte, x.id $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_impact_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MB_perspectives_entrees_communes"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_perspectives_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MB_perspectives_entrees_communes"(profil) e $$;

-- Tables des entrées enregistrées et des résultats enregistrés (mêmes colonnes que les fonctions de calcul).
CREATE TABLE IF NOT EXISTS "MB_ent_impact" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "MB_res_impact" (
  user_id text NOT NULL, id text NOT NULL, "periodKey" text, "budgetId" text, "receivedCents" bigint, "spentCents" bigint, "netCents" bigint, "toReceiveCents" bigint, "toPayCents" bigint, "expectedNetCents" bigint,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "MB_ent_perspectives" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "MB_res_perspectives" (
  user_id text NOT NULL, id text NOT NULL, "capsCount" integer, "capsSumCents" bigint, "dueTotalCents" bigint, "dueUnrealizedCount" integer, "dueUnrealizedNetCents" bigint, "goalsTargetTodayCents" bigint,
  PRIMARY KEY (user_id, id));

-- Impact de chaque budget dans chaque période lisible du cycle (calcul : "FUNC_MB_impact").
CREATE OR REPLACE PROCEDURE "PROC_MB_impact"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MB_impact';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `perspectives` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('perspectives', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MB_perspectives_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MB_ent_impact" WHERE user_id = profil;
      INSERT INTO "MB_ent_impact" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MB_impact_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MB_impact_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."periodKey", r."budgetId", r."receivedCents", r."spentCents", r."netCents", r."toReceiveCents",
        r."toPayCents", r."expectedNetCents"
        FROM "MB_res_impact" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."periodKey", f."budgetId", f."receivedCents", f."spentCents", f."netCents", f."toReceiveCents",
        f."toPayCents", f."expectedNetCents"
        FROM "FUNC_MB_impact"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MB_ent_impact" WHERE user_id = profil;
    INSERT INTO "MB_ent_impact" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MB_impact_entrees"(profil) e;
    DELETE FROM "MB_res_impact" WHERE user_id = profil;
    INSERT INTO "MB_res_impact" (user_id, id, "periodKey", "budgetId", "receivedCents", "spentCents", "netCents", "toReceiveCents", "toPayCents",
      "expectedNetCents")
    SELECT profil, f.id, f."periodKey", f."budgetId", f."receivedCents", f."spentCents", f."netCents", f."toReceiveCents",
      f."toPayCents", f."expectedNetCents"
    FROM "FUNC_MB_impact"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."periodKey", r."budgetId", r."receivedCents", r."spentCents", r."netCents", r."toReceiveCents",
    r."toPayCents", r."expectedNetCents"
    FROM "MB_res_impact" r WHERE r.user_id = profil;
END $$;

-- Perspectives du budget de vie (plafonds, échéances à régler) (calcul : "FUNC_MB_perspectives").
CREATE OR REPLACE PROCEDURE "PROC_MB_perspectives"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MB_perspectives';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `perspectives` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('perspectives', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MB_perspectives_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MB_ent_perspectives" WHERE user_id = profil;
      INSERT INTO "MB_ent_perspectives" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MB_perspectives_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MB_perspectives_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."capsCount", r."capsSumCents", r."dueTotalCents", r."dueUnrealizedCount",
        r."dueUnrealizedNetCents", r."goalsTargetTodayCents"
        FROM "MB_res_perspectives" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."capsCount", f."capsSumCents", f."dueTotalCents", f."dueUnrealizedCount",
        f."dueUnrealizedNetCents", f."goalsTargetTodayCents"
        FROM "FUNC_MB_perspectives"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MB_ent_perspectives" WHERE user_id = profil;
    INSERT INTO "MB_ent_perspectives" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MB_perspectives_entrees"(profil) e;
    DELETE FROM "MB_res_perspectives" WHERE user_id = profil;
    INSERT INTO "MB_res_perspectives" (user_id, id, "capsCount", "capsSumCents", "dueTotalCents", "dueUnrealizedCount", "dueUnrealizedNetCents",
      "goalsTargetTodayCents")
    SELECT profil, f.id, f."capsCount", f."capsSumCents", f."dueTotalCents", f."dueUnrealizedCount",
      f."dueUnrealizedNetCents", f."goalsTargetTodayCents"
    FROM "FUNC_MB_perspectives"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."capsCount", r."capsSumCents", r."dueTotalCents", r."dueUnrealizedCount",
    r."dueUnrealizedNetCents", r."goalsTargetTodayCents"
    FROM "MB_res_perspectives" r WHERE r.user_id = profil;
END $$;
