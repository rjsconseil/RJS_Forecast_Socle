-- CODE D'INSTALLATION DE LA BASE — postes et plafonds du budget de vie (section Mon budget, MB_).
-- Pages Postes, Entrées, détail d'un poste et Plafonds : pour chaque période lisible du cycle (de la première à la
-- courante), ce que chaque poste a payé ou reçu, ce qui reste à payer, son plafond et sa marge, et les totaux de la
-- période (base des parts, reste, postes plafonnés). Mêmes lignes que le registre : les règlements du budget de vie et
-- les charges de projet validées imputées au cycle ("FUNC_MB_lignes_reglees"), les échéances du budget de vie
-- ("FUNC_MB_echeances"). Les sommes et les marges passent par les formules réglables (Réglages › Calculs de base).

-- Postes de chaque période lue. Une ligne par période et par poste :
--  - les postes du profil (postes standards du réglage selon son type d'utilisateur, puis ses propres fiches) ;
--  - les postes retirés qu'une ligne de la période porte encore (connu = false), à la suite.
-- Payé : règlements de la période (date réelle ; charges de projet validées à leur date d'imputation).
-- Reste à payer : échéances du budget de vie non réglées, hors échéances non réalisées d'un cycle clos.
-- Non réalisé : échéances jamais réglées d'un cycle clos (budget.nonRealise). Prévu : montant prévu de toutes ces
-- lignes (budget.prevu). Plafond : celui du budget de vie (capCents) et celui qui vaut pour la période — figé par sa
-- clôture, sinon celui du budget (periodCapCents) ; marges budget.marge, engagé budget.engage, consommation
-- budget.consommationPlafond. Part du poste (budget.partDuPoste) : sur les entrées reçues si elles couvrent les
-- dépenses, sinon sur les dépenses.
CREATE OR REPLACE FUNCTION "FUNC_MB_postes"(profil text, jour date)
RETURNS TABLE (id text, "periodKey" text, ref text, key text, direction text, label text, standard boolean,
               connu boolean, ordre integer, "paidCents" bigint, "remainingCents" bigint, "unrealizedCents" bigint,
               "plannedCents" bigint, "engagedCents" bigint, "capCents" bigint, "marginCents" bigint,
               "periodCapCents" bigint, "periodMarginCents" bigint, "usedPct" double precision, "sharePct" double precision)
LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH p AS (
      SELECT c."periodKey", c."periodStart", c."periodEnd", c.vie, k.id AS cloture,
             coalesce(k."capsFrozen", false) AS "capsFrozen"
      FROM "FUNC_CL_vie_cadre"($1, $2) c
      JOIN "CL_cycle_links" l ON (l.user_id, l.id) = ($1, c."cycleLinkId")
      LEFT JOIN "CL_closures" k ON (k.user_id, k."cycleLinkId", k."periodKey") = ($1, c."cycleLinkId", c."periodKey")
      WHERE l.state = 'active'
    ),
    -- Lignes de la période, sur un même format : 0 règlement du budget de vie, 1 charge de projet validée,
    -- 2 échéance du budget de vie non réglée (attendue, ou non réalisée si la période est close).
    x AS (
      SELECT p."periodKey", CASE WHEN r."projectCharge" THEN 1 ELSE 0 END AS groupe, r."realizedDate" AS d, r.label,
             r.direction, r."costCenterRef" AS ref, r."realizedCents" AS regle, o."amountCents" AS prevu,
             1 AS est_regle, 0 AS est_ouvert, 0 AS est_non_realise
      FROM p CROSS JOIN LATERAL "FUNC_MB_lignes_reglees"($1, p.vie, p."periodStart", p."periodEnd") r
      JOIN "MQ_operations" o ON (o.user_id, o.id) = ($1, r.id)
      UNION ALL
      SELECT p."periodKey", 2, e."plannedDate", e.label, e.direction,
             "FUNC_MB_ref_poste"(e."costCenterId", e."standardCostCenter"), NULL, e."plannedCents",
             0, (p.cloture IS NULL)::integer, (p.cloture IS NOT NULL)::integer
      FROM p CROSS JOIN LATERAL "FUNC_MB_echeances"($1, p."periodStart", p."periodEnd", $2) e
      WHERE e."budgetId" = p.vie AND NOT e.settled
    ),
    -- Postes du profil : standards du réglage (selon son type d'utilisateur), puis ses propres fiches.
    k AS (
      SELECT 'std:' || (s.v ->> 'key') AS ref, s.v ->> 'key' AS cle, s.v ->> 'label' AS libelle, s.v ->> 'direction' AS sens,
             true AS std, s.n::integer AS ordre
      FROM jsonb_array_elements(coalesce(outils."FUNC_reglage"('budget.centresStandards'), '[]'::jsonb)) WITH ORDINALITY AS s(v, n)
      WHERE s.v -> 'userTypes' IS NULL OR jsonb_typeof(s.v -> 'userTypes') = 'null'
         OR (s.v -> 'userTypes') ? (SELECT u."userType" FROM "SY_users" u WHERE u.id = $1)
      UNION ALL
      SELECT c.id, c.id, c.label, c.direction, false, (1000000 + c.ord)::integer FROM "MB_cost_centers" c WHERE c.user_id = $1
    ),
    -- Postes retirés encore portés par une ligne de la période, dans l'ordre où les lignes les citent.
    r AS (
      SELECT x."periodKey", x.ref, x.direction,
             (2000000 + row_number() OVER (PARTITION BY x."periodKey", x.direction ORDER BY min(x.groupe), min(x.d), min(x.label)))::integer AS ordre
      FROM x
      WHERE NOT EXISTS (SELECT 1 FROM k WHERE k.ref = x.ref AND k.sens = x.direction)
      GROUP BY x."periodKey", x.ref, x.direction
    ),
    q AS (
      SELECT p."periodKey", k.ref, k.cle, k.sens, k.libelle, k.std, true AS connu, k.ordre, p.vie, p.cloture, p."capsFrozen"
      FROM p CROSS JOIN k
      UNION ALL
      SELECT r."periodKey", r.ref, replace(r.ref, 'std:', ''), r.direction, replace(r.ref, 'std:', '') || ' (retiré)',
             r.ref LIKE 'std:%%', false, r.ordre, p.vie, p.cloture, p."capsFrozen"
      FROM r JOIN p ON p."periodKey" = r."periodKey"
    ),
    m AS (
      SELECT q."periodKey", q.ref, q.cle, q.sens, q.libelle, q.std, q.connu, q.ordre,
             coalesce(sum(x.regle) FILTER (WHERE x.est_regle = 1), 0)::bigint AS paye,
             coalesce(sum(x.prevu) FILTER (WHERE x.est_ouvert = 1), 0)::bigint AS reste,
             outils."FUNC_arrondi"(coalesce(sum(%1$s), 0), %2$s)::bigint AS non_realise,
             outils."FUNC_arrondi"(coalesce(sum(%3$s), 0), %4$s)::bigint AS prevu,
             CASE WHEN q.sens = 'charge' THEN bc."capCents" END AS plafond,
             CASE WHEN q.sens = 'charge' THEN CASE WHEN q."capsFrozen" THEN cc."capCents" ELSE bc."capCents" END END AS plafond_periode
      FROM q
      LEFT JOIN "MB_budget_caps" bc ON q.sens = 'charge' AND (bc.user_id, bc."budgetId", bc."costCenterRef") = ($1, q.vie, q.ref) AND bc.state = 'active'
      LEFT JOIN "CL_closure_caps" cc ON q.sens = 'charge' AND q."capsFrozen" AND (cc.user_id, cc."closureId", cc."costCenterRef") = ($1, q.cloture, q.ref)
      LEFT JOIN x ON (x."periodKey", x.ref, x.direction) = (q."periodKey", q.ref, q.sens)
      GROUP BY q."periodKey", q.ref, q.cle, q.sens, q.libelle, q.std, q.connu, q.ordre, q."capsFrozen", bc."capCents", cc."capCents"
    ),
    -- Base des parts de chaque période : les entrées reçues si elles sont positives et couvrent les dépenses.
    b AS (
      SELECT m."periodKey",
             sum(m.paye) FILTER (WHERE m.sens = 'income') AS recu, sum(m.paye) FILTER (WHERE m.sens = 'charge') AS depense
      FROM m GROUP BY m."periodKey"
    ),
    n AS (
      SELECT m.*, (%5$s)::bigint AS engage,
             CASE WHEN m.sens = 'income' OR (b.recu > 0 AND b.recu >= b.depense) THEN b.recu ELSE b.depense END AS base
      FROM m JOIN b ON b."periodKey" = m."periodKey"
    )
    SELECT n."periodKey" || '|' || n.ref || '|' || n.sens, n."periodKey", n.ref, n.cle, n.sens, n.libelle, n.std, n.connu,
           n.ordre, n.paye, n.reste, n.non_realise, n.prevu, n.engage, n.plafond, (%6$s)::bigint, n.plafond_periode,
           (%7$s)::bigint, (%8$s)::double precision, (%9$s)::double precision
    FROM n
    ORDER BY n."periodKey", n.sens, n.ordre
  $q$,
    outils."FUNC_formule_appliquee"('budget.nonRealise', ARRAY['montantPrevu', 'estNonRealise'], ARRAY['x.prevu', 'x.est_non_realise']),
    coalesce(outils."FUNC_formule_decimales"('budget.nonRealise')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('budget.prevu', ARRAY['montantPrevu'], ARRAY['x.prevu']),
    coalesce(outils."FUNC_formule_decimales"('budget.prevu')::text, 'NULL'),
    outils."FUNC_formule_arrondie"('budget.engage', ARRAY['paye', 'aPayer'], ARRAY['m.paye', 'm.reste']),
    outils."FUNC_formule_arrondie"('budget.marge', ARRAY['plafond', 'paye', 'aPayer'], ARRAY['n.plafond', 'n.paye', 'n.reste']),
    outils."FUNC_formule_arrondie"('budget.marge', ARRAY['plafond', 'paye', 'aPayer'], ARRAY['n.plafond_periode', 'n.paye', 'n.reste']),
    outils."FUNC_formule_arrondie"('budget.consommationPlafond', ARRAY['engage', 'plafond'], ARRAY['n.engage', 'n.plafond_periode']),
    outils."FUNC_formule_arrondie"('budget.partDuPoste', ARRAY['paye', 'base'], ARRAY['n.paye', 'n.base']))
  USING profil, jour;
END $$;

-- Totaux de chaque période lue ("FUNC_MB_postes") : entrées reçues et dépenses payées, base des parts (reçu si les
-- entrées sont positives et couvrent les dépenses, sinon dépensé) et reste non dépensé avec sa part de la base ;
-- par sens, payé, reste à payer, non réalisé et prévu de tous ses postes ; postes plafonnés de la période (plafond
-- figé par la clôture, sinon celui du budget) : nombre, total des plafonds et des engagés, ce qui est à compenser
-- (dépassements) et la marge restante sous les plafonds respectés.
CREATE OR REPLACE FUNCTION "FUNC_MB_postes_totaux"(profil text, jour date)
RETURNS TABLE (id text, "receivedCents" bigint, "spentCents" bigint, "baseKind" text, "baseCents" bigint,
               "restCents" bigint, "restSharePct" double precision, "incomePaidCents" bigint, "incomeRemainingCents" bigint,
               "incomeUnrealizedCents" bigint, "incomePlannedCents" bigint, "chargePaidCents" bigint,
               "chargeRemainingCents" bigint, "chargeUnrealizedCents" bigint, "chargePlannedCents" bigint,
               "cappedCount" integer, "capTotalCents" bigint, "engagedTotalCents" bigint, "toCompensateCents" bigint,
               "headroomCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH t AS (
    SELECT s."periodKey",
           coalesce(sum(s."paidCents") FILTER (WHERE s.direction = 'income'), 0)::bigint AS recu,
           coalesce(sum(s."paidCents") FILTER (WHERE s.direction = 'charge'), 0)::bigint AS depense,
           coalesce(sum(s."remainingCents") FILTER (WHERE s.direction = 'income'), 0)::bigint AS e_reste,
           coalesce(sum(s."unrealizedCents") FILTER (WHERE s.direction = 'income'), 0)::bigint AS e_non_realise,
           coalesce(sum(s."plannedCents") FILTER (WHERE s.direction = 'income'), 0)::bigint AS e_prevu,
           coalesce(sum(s."remainingCents") FILTER (WHERE s.direction = 'charge'), 0)::bigint AS c_reste,
           coalesce(sum(s."unrealizedCents") FILTER (WHERE s.direction = 'charge'), 0)::bigint AS c_non_realise,
           coalesce(sum(s."plannedCents") FILTER (WHERE s.direction = 'charge'), 0)::bigint AS c_prevu,
           count(*) FILTER (WHERE s.connu AND s."periodCapCents" IS NOT NULL AND s.direction = 'charge')::integer AS plafonnes,
           coalesce(sum(s."periodCapCents") FILTER (WHERE s.connu AND s.direction = 'charge'), 0)::bigint AS plafonds,
           coalesce(sum(s."engagedCents") FILTER (WHERE s.connu AND s."periodCapCents" IS NOT NULL AND s.direction = 'charge'), 0)::bigint AS engages,
           coalesce(sum(-s."periodMarginCents") FILTER (WHERE s.connu AND s.direction = 'charge'
             AND s."periodCapCents" IS NOT NULL AND s."engagedCents" > s."periodCapCents"), 0)::bigint AS a_compenser,
           coalesce(sum(s."periodMarginCents") FILTER (WHERE s.connu AND s.direction = 'charge'
             AND s."periodCapCents" IS NOT NULL AND s."engagedCents" <= s."periodCapCents"), 0)::bigint AS marge
    FROM "FUNC_MB_postes"(profil, jour) s
    GROUP BY s."periodKey"
  ),
  u AS (SELECT t.*, CASE WHEN t.recu > 0 AND t.recu >= t.depense THEN 'received' ELSE 'spent' END AS sorte FROM t)
  SELECT u."periodKey", u.recu, u.depense, u.sorte, CASE WHEN u.sorte = 'received' THEN u.recu ELSE u.depense END,
         CASE WHEN u.sorte = 'received' THEN u.recu - u.depense END,
         CASE WHEN u.sorte = 'received' AND u.recu - u.depense > 0 THEN round((u.recu - u.depense) * 100.0 / u.recu, 1)::double precision END,
         u.recu, u.e_reste, u.e_non_realise, u.e_prevu, u.depense, u.c_reste, u.c_non_realise, u.c_prevu,
         u.plafonnes, u.plafonds, u.engages, u.a_compenser, u.marge
  FROM u
  ORDER BY 1 $$;

-- ===================================================================================================================
-- Procédures (mécanisme commun, voir 08-procedures.sql)
-- ===================================================================================================================

-- Entrées communes des postes : budgets (plafonds), mouvements et définitions récurrentes (poste, montants, dates),
-- postes du profil et son type d'utilisateur, compositions, liaisons, cycles et clôtures (plafonds figés),
-- imputations des mouvements de projet, le réglage des postes standards, puis les formules en vigueur.
CREATE OR REPLACE FUNCTION "FUNC_MB_postes_entrees_communes"(profil text)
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
    SELECT 'reglage', r.cle, outils."FUNC_reglage"(r.cle)::text
    FROM unnest(ARRAY['budget.centresStandards', 'bpm.chargesIndispensables']) AS r(cle)
    UNION ALL
    SELECT 'formule', f.cle, outils."FUNC_formule_sql"(f.cle)
    FROM unnest(ARRAY['budget.nonRealise', 'budget.prevu', 'budget.engage', 'budget.marge', 'budget.consommationPlafond',
                      'budget.partDuPoste']) AS f(cle)
  ) x
  ORDER BY x.sorte, x.id $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_postes_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MB_postes_entrees_communes"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_MB_postes_totaux_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MB_postes_entrees_communes"(profil) e $$;

-- Tables des entrées enregistrées et des résultats enregistrés (mêmes colonnes que les fonctions de calcul).
CREATE TABLE IF NOT EXISTS "MB_ent_postes" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "MB_res_postes" (
  user_id text NOT NULL, id text NOT NULL, "periodKey" text, ref text, key text, direction text, label text, standard boolean, connu boolean, ordre integer, "paidCents" bigint, "remainingCents" bigint, "unrealizedCents" bigint, "plannedCents" bigint, "engagedCents" bigint, "capCents" bigint, "marginCents" bigint, "periodCapCents" bigint, "periodMarginCents" bigint, "usedPct" double precision, "sharePct" double precision,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "MB_ent_postes_totaux" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "MB_res_postes_totaux" (
  user_id text NOT NULL, id text NOT NULL, "receivedCents" bigint, "spentCents" bigint, "baseKind" text, "baseCents" bigint, "restCents" bigint, "restSharePct" double precision, "incomePaidCents" bigint, "incomeRemainingCents" bigint, "incomeUnrealizedCents" bigint, "incomePlannedCents" bigint, "chargePaidCents" bigint, "chargeRemainingCents" bigint, "chargeUnrealizedCents" bigint, "chargePlannedCents" bigint, "cappedCount" integer, "capTotalCents" bigint, "engagedTotalCents" bigint, "toCompensateCents" bigint, "headroomCents" bigint,
  PRIMARY KEY (user_id, id));

-- Postes du budget de vie de chaque période lisible du cycle (calcul : "FUNC_MB_postes").
CREATE OR REPLACE PROCEDURE "PROC_MB_postes"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MB_postes';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `postes` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('postes', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MB_postes_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MB_ent_postes" WHERE user_id = profil;
      INSERT INTO "MB_ent_postes" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MB_postes_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MB_postes_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."periodKey", r.ref, r.key, r.direction, r.label, r.standard, r.connu, r.ordre, r."paidCents",
        r."remainingCents", r."unrealizedCents", r."plannedCents", r."engagedCents", r."capCents",
        r."marginCents", r."periodCapCents", r."periodMarginCents", r."usedPct", r."sharePct"
        FROM "MB_res_postes" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."periodKey", f.ref, f.key, f.direction, f.label, f.standard, f.connu, f.ordre, f."paidCents",
        f."remainingCents", f."unrealizedCents", f."plannedCents", f."engagedCents", f."capCents",
        f."marginCents", f."periodCapCents", f."periodMarginCents", f."usedPct", f."sharePct"
        FROM "FUNC_MB_postes"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MB_ent_postes" WHERE user_id = profil;
    INSERT INTO "MB_ent_postes" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MB_postes_entrees"(profil) e;
    DELETE FROM "MB_res_postes" WHERE user_id = profil;
    INSERT INTO "MB_res_postes" (user_id, id, "periodKey", ref, key, direction, label, standard, connu, ordre, "paidCents", "remainingCents",
      "unrealizedCents", "plannedCents", "engagedCents", "capCents", "marginCents", "periodCapCents",
      "periodMarginCents", "usedPct", "sharePct")
    SELECT profil, f.id, f."periodKey", f.ref, f.key, f.direction, f.label, f.standard, f.connu, f.ordre, f."paidCents",
      f."remainingCents", f."unrealizedCents", f."plannedCents", f."engagedCents", f."capCents",
      f."marginCents", f."periodCapCents", f."periodMarginCents", f."usedPct", f."sharePct"
    FROM "FUNC_MB_postes"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."periodKey", r.ref, r.key, r.direction, r.label, r.standard, r.connu, r.ordre, r."paidCents",
    r."remainingCents", r."unrealizedCents", r."plannedCents", r."engagedCents", r."capCents", r."marginCents",
    r."periodCapCents", r."periodMarginCents", r."usedPct", r."sharePct"
    FROM "MB_res_postes" r WHERE r.user_id = profil;
END $$;

-- Totaux des postes de chaque période lisible du cycle (calcul : "FUNC_MB_postes_totaux").
CREATE OR REPLACE PROCEDURE "PROC_MB_postes_totaux"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MB_postes_totaux';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `postes` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('postes', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MB_postes_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MB_ent_postes_totaux" WHERE user_id = profil;
      INSERT INTO "MB_ent_postes_totaux" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MB_postes_totaux_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MB_postes_totaux_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."receivedCents", r."spentCents", r."baseKind", r."baseCents", r."restCents", r."restSharePct",
        r."incomePaidCents", r."incomeRemainingCents", r."incomeUnrealizedCents", r."incomePlannedCents",
        r."chargePaidCents", r."chargeRemainingCents", r."chargeUnrealizedCents", r."chargePlannedCents",
        r."cappedCount", r."capTotalCents", r."engagedTotalCents", r."toCompensateCents", r."headroomCents"
        FROM "MB_res_postes_totaux" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."receivedCents", f."spentCents", f."baseKind", f."baseCents", f."restCents", f."restSharePct",
        f."incomePaidCents", f."incomeRemainingCents", f."incomeUnrealizedCents", f."incomePlannedCents",
        f."chargePaidCents", f."chargeRemainingCents", f."chargeUnrealizedCents", f."chargePlannedCents",
        f."cappedCount", f."capTotalCents", f."engagedTotalCents", f."toCompensateCents", f."headroomCents"
        FROM "FUNC_MB_postes_totaux"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MB_ent_postes_totaux" WHERE user_id = profil;
    INSERT INTO "MB_ent_postes_totaux" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MB_postes_totaux_entrees"(profil) e;
    DELETE FROM "MB_res_postes_totaux" WHERE user_id = profil;
    INSERT INTO "MB_res_postes_totaux" (user_id, id, "receivedCents", "spentCents", "baseKind", "baseCents", "restCents", "restSharePct",
      "incomePaidCents", "incomeRemainingCents", "incomeUnrealizedCents", "incomePlannedCents",
      "chargePaidCents", "chargeRemainingCents", "chargeUnrealizedCents", "chargePlannedCents", "cappedCount",
      "capTotalCents", "engagedTotalCents", "toCompensateCents", "headroomCents")
    SELECT profil, f.id, f."receivedCents", f."spentCents", f."baseKind", f."baseCents", f."restCents", f."restSharePct",
      f."incomePaidCents", f."incomeRemainingCents", f."incomeUnrealizedCents", f."incomePlannedCents",
      f."chargePaidCents", f."chargeRemainingCents", f."chargeUnrealizedCents", f."chargePlannedCents",
      f."cappedCount", f."capTotalCents", f."engagedTotalCents", f."toCompensateCents", f."headroomCents"
    FROM "FUNC_MB_postes_totaux"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."receivedCents", r."spentCents", r."baseKind", r."baseCents", r."restCents", r."restSharePct",
    r."incomePaidCents", r."incomeRemainingCents", r."incomeUnrealizedCents", r."incomePlannedCents",
    r."chargePaidCents", r."chargeRemainingCents", r."chargeUnrealizedCents", r."chargePlannedCents",
    r."cappedCount", r."capTotalCents", r."engagedTotalCents", r."toCompensateCents", r."headroomCents"
    FROM "MB_res_postes_totaux" r WHERE r.user_id = profil;
END $$;
