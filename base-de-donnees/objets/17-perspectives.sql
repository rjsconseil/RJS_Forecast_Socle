-- Perspectives du budget (section Mon budget, MB_).

CREATE OR REPLACE FUNCTION "FUNC_MB_impact"(profil text, jour date)
RETURNS TABLE (id text, "periodKey" text, "budgetId" text, "receivedCents" bigint, "spentCents" bigint,
               "netCents" bigint, "toReceiveCents" bigint, "toPayCents" bigint, "expectedNetCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH p AS (
    SELECT c."periodKey", c."periodStart", c."periodEnd"
    FROM "FUNC_CL_cadre_periodes"(profil, jour) c
  ),
  r AS (
    SELECT p."periodKey", d."budgetId", sum(d."incomeCents")::bigint AS recu, sum(d."expenseCents")::bigint AS depense,
           sum(d."netCents")::bigint AS solde
    FROM p JOIN "FUNC_MQ_flux_jour"(profil) d ON "M_FUNC_dans_periode"(d."realizedDate", p."periodStart", p."periodEnd")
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
    WHERE b.user_id = profil AND b.shared IS NOT TRUE
  )
  SELECT t."periodKey" || '|' || t.budget, t."periodKey", t.budget, t.recu, t.depense, t.solde, t.a_recevoir, t.a_payer,
         t.recu - t.depense + t.a_recevoir - t.a_payer
  FROM t
  ORDER BY 1 $$;

CALL "M_PROC_declarer_traitement"(
  'FUNC_MB_perspectives',
  'profil text, jour date',
  $$TABLE (id text, "capsCount" integer, "capsSumCents" bigint, "dueTotalCents" bigint,
           "dueUnrealizedCount" integer, "dueUnrealizedNetCents" bigint, "goalsTargetTodayCents" bigint)$$,
  $q$
    WITH v AS (SELECT DISTINCT m."budgetId" AS vie FROM "CL_bpm_compositions" m WHERE m.user_id = $1),
    l AS (SELECT k.id FROM "M_cycle_links" k WHERE k.user_id = $1 AND k.shared IS NOT TRUE AND "FUNC_CL_cycle_actif"(k.state) ORDER BY k.id LIMIT 1),
    o AS (SELECT min(c."ouvertDepuis") AS ouvert FROM "FUNC_CL_liaisons_cadre"($1, $2) c JOIN l ON l.id = c."cycleLinkId"),
    f AS (
      SELECT greatest(least(coalesce(o.ouvert, $2 - 366), $2 - 366), $2 - 730) AS debut FROM o
    ),
    x AS (
      SELECT e.direction, e."plannedCents",
             EXISTS (SELECT 1 FROM "M_closures" k JOIN l ON l.id = k."cycleLinkId"
                     WHERE k.user_id = $1 AND "M_FUNC_dans_periode"(e."plannedDate", k."periodStart", k."periodEnd")) AS non_realise
      FROM f CROSS JOIN LATERAL "FUNC_MB_echeances"($1, f.debut, $2, $2) e
      WHERE NOT e.settled
    ),
    d AS (
      SELECT (@somme_filtre(budget.soldePrevu ; NOT x.non_realise | montantPrevu => x."plannedCents", estEntree => (x.direction = 'income')::integer))::bigint AS solde,
             count(*) FILTER (WHERE x.non_realise)::integer AS nb,
             (@somme(budget.nonRealiseSigne | montantPrevu => x."plannedCents", estEntree => (x.direction = 'income')::integer, estNonRealise => x.non_realise::integer))::bigint AS non_realise
      FROM x
    ),
    p AS (
      SELECT v.vie, count(c."capCents")::integer AS nb,
             CASE WHEN count(c."capCents") > 0 THEN (@somme_brute(cycle.sommeDesPlafonds | montant => c."capCents"))::bigint END AS somme
      FROM v LEFT JOIN "FUNC_MB_plafonds"($1) c ON c."budgetId" = v.vie
      GROUP BY v.vie
    ),
    g AS (
      SELECT (@somme(patrimoine.ciblesDesObjectifs | montant => coalesce(o."targetTodayCents", 0)))::bigint AS cibles
      FROM "PT_life_goals" o WHERE o.user_id = $1 AND o.shared IS NOT TRUE AND "FUNC_PT_objectif_visible"(o.removed)
    )
    SELECT p.vie, p.nb, p.somme, d.solde, d.nb, d.non_realise, g.cibles
    FROM p CROSS JOIN d CROSS JOIN g
    ORDER BY 1
  $q$,
  '17-perspectives.sql'
);

-- Consolidation financière multi-budgets (Évolution D / contrôle C05) :
-- sépare explicitement la consolidation « trésorerie bancaire » (tous budgets à date réelle, rapprochable du relevé)
-- et la consolidation « comptable cycle » (budget de vie + projets financés sur le cycle à date d'imputation, égale à
-- bpm.resultatPeriode), tout en isolant les prélèvements patrimoine et les projets sans enveloppe (périmètre exclu).
CREATE OR REPLACE FUNCTION "FUNC_MB_impact_consolidation"(profil text, jour date)
RETURNS TABLE (id text, "periodKey" text,
               "bankReceivedCents" bigint, "bankSpentCents" bigint, "bankNetCents" bigint,
               "bankToReceiveCents" bigint, "bankToPayCents" bigint, "bankExpectedNetCents" bigint,
               "cycleReceivedCents" bigint, "cycleSpentCents" bigint, "cycleNetCents" bigint,
               "cycleToReceiveCents" bigint, "cycleToPayCents" bigint, "cycleExpectedNetCents" bigint,
               "patrimoineWithdrawnCents" bigint,
               "excludedCount" integer, "excludedBudgetIds" text[], "excludedNetCents" bigint, coherent boolean)
LANGUAGE sql STABLE AS $$
  WITH p AS (
    SELECT c."periodKey", c."periodStart", c."periodEnd", c.vie
    FROM "FUNC_CL_cadre_periodes"(profil, jour) c
  ),
  imp AS (
    SELECT x."periodKey", x."budgetId", x."receivedCents", x."spentCents", x."netCents",
           x."toReceiveCents", x."toPayCents", x."expectedNetCents"
    FROM "FUNC_MB_impact"(profil, jour) x
  ),
  bank AS (
    SELECT imp."periodKey",
           coalesce(sum(imp."receivedCents"), 0)::bigint AS recu,
           coalesce(sum(imp."spentCents"), 0)::bigint AS depense,
           coalesce(sum(imp."netCents"), 0)::bigint AS solde,
           coalesce(sum(imp."toReceiveCents"), 0)::bigint AS a_recevoir,
           coalesce(sum(imp."toPayCents"), 0)::bigint AS a_payer,
           coalesce(sum(imp."expectedNetCents"), 0)::bigint AS attendu
    FROM imp
    GROUP BY imp."periodKey"
  ),
  hors AS (
    SELECT b.id
    FROM "FUNC_MB_budgets"(profil) b
    WHERE "FUNC_MB_budget_de_projet"(b.role)
      AND NOT coalesce("FUNC_FN_enveloppe_en_regime"(b."allocationCents", b."allocationDate"), false)
  ),
  excl AS (
    SELECT p."periodKey",
           count(h.id)::integer AS nb,
           coalesce(array_agg(h.id ORDER BY h.id) FILTER (WHERE h.id IS NOT NULL), '{}'::text[]) AS ids,
           coalesce(sum(imp."netCents"), 0)::bigint AS net
    FROM p
    LEFT JOIN hors h ON true
    LEFT JOIN imp ON (imp."periodKey", imp."budgetId") = (p."periodKey", h.id)
    GROUP BY p."periodKey"
  ),
  s AS (
    SELECT x."budgetId", x."periodStart", x."periodEnd",
           x."incomeRealizedCents", x."chargeRealizedCents", x."incomeRemainingCents", x."chargeRemainingCents",
           x."projectIncomesCents", x."projectChargesCents", x."projectIncomeRemainingCents", x."projectChargeRemainingCents",
           x."patrimoineDrawnCents"
    FROM "FUNC_MB_sommes_periodes"(profil, jour) x
  )
  SELECT p."periodKey", p."periodKey",
         coalesce(bk.recu, 0), coalesce(bk.depense, 0), coalesce(bk.solde, 0),
         coalesce(bk.a_recevoir, 0), coalesce(bk.a_payer, 0), coalesce(bk.attendu, 0),
         (coalesce(s."incomeRealizedCents", 0) + coalesce(s."projectIncomesCents", 0))::bigint,
         (coalesce(s."chargeRealizedCents", 0) + coalesce(s."projectChargesCents", 0))::bigint,
         ((coalesce(s."incomeRealizedCents", 0) + coalesce(s."projectIncomesCents", 0))
           - (coalesce(s."chargeRealizedCents", 0) + coalesce(s."projectChargesCents", 0)))::bigint,
         (coalesce(s."incomeRemainingCents", 0) + coalesce(s."projectIncomeRemainingCents", 0))::bigint,
         (coalesce(s."chargeRemainingCents", 0) + coalesce(s."projectChargeRemainingCents", 0))::bigint,
         (((coalesce(s."incomeRealizedCents", 0) + coalesce(s."projectIncomesCents", 0))
           - (coalesce(s."chargeRealizedCents", 0) + coalesce(s."projectChargesCents", 0)))
           + (coalesce(s."incomeRemainingCents", 0) + coalesce(s."projectIncomeRemainingCents", 0))
           - (coalesce(s."chargeRemainingCents", 0) + coalesce(s."projectChargeRemainingCents", 0)))::bigint,
         coalesce(s."patrimoineDrawnCents", 0)::bigint,
         coalesce(ex.nb, 0), coalesce(ex.ids, '{}'::text[]), coalesce(ex.net, 0),
         true
  FROM p
  LEFT JOIN bank bk ON bk."periodKey" = p."periodKey"
  LEFT JOIN excl ex ON ex."periodKey" = p."periodKey"
  LEFT JOIN s ON (s."budgetId", s."periodStart", s."periodEnd") = (p.vie, p."periodStart", p."periodEnd")
  ORDER BY 1 $$;

CALL "M_PROC_declarer_procedure"('MB', 'impact', 50, '17-perspectives.sql', p_lecture => 'impactBudgets');
CALL "M_PROC_declarer_procedure"('MB', 'impact_consolidation', 55, '17-perspectives.sql', p_lecture => 'impactConsolidation');
CALL "M_PROC_declarer_procedure"('MB', 'perspectives', 60, '17-perspectives.sql', p_lecture => 'perspectives');
