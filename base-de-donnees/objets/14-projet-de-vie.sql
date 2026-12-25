-- Gestion du projet de vie (page /api/bpm/life, section CL_).

CREATE OR REPLACE FUNCTION "FUNC_CL_vie_lignes"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, projet boolean, direction text, "plannedDate" date, "plannedCents" bigint,
               "realizedDate" date, "realizedCents" bigint, settled boolean, status text, ref text, nature text,
               "ecartCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT l.id, l."budgetId", l.projet, l.direction, l."plannedDate", l."plannedCents", l."realizedDate",
         l."realizedCents", l.settled, l.status, l.ref, l.nature, l."ecartCents"
  FROM "FUNC_CL_liaisons_cadre"(profil, jour) c
  CROSS JOIN LATERAL "FUNC_MB_lignes_prevues_cadre"(
    profil, c.vie, c."cycleLinkId",
    least("FUNC_CL_periode_debut"(c.premier, c.ancrage, c.frequence), c."ouvertDepuis"),
    greatest("FUNC_CL_periode_fin"(c.courant, c.ancrage, c.frequence), c."ouvertJusqua"),
    jour, 'cycle') l $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_vie_cycle"(profil text, jour date)
RETURNS TABLE (id text, "periodKey" text, "incomeCount" integer, "receivedCount" integer, "incomeGapCents" bigint,
               "advanceReceivedCount" integer, "unrealizedIncomeCents" bigint, "unrealizedIncomeCount" integer,
               "unrealizedChargeCents" bigint, "unrealizedChargeCount" integer, "lateIncomeCents" bigint,
               "lateIncomeCount" integer, "toCloseCount" integer)
LANGUAGE sql STABLE AS $$
  WITH c AS (SELECT x."periodKey", x."periodStart", x."periodEnd", x.courante, x."ouvertDepuis", x."ouvertJusqua",
                    x."aCloturer"
             FROM "FUNC_CL_cadre_periodes"(profil, jour) x),
  l AS (SELECT x.id, x.direction, x."plannedDate", x."plannedCents", x."realizedDate", x.settled, x.status, x."ecartCents"
        FROM "FUNC_CL_vie_lignes"(profil, jour) x WHERE NOT x.projet)
  SELECT c."periodKey", c."periodKey",
         count(*) FILTER (WHERE l.direction = 'income' AND p.dedans)::integer,
         count(*) FILTER (WHERE l.direction = 'income' AND p.dedans AND l.settled)::integer,
         coalesce(sum(l."ecartCents") FILTER (WHERE l.direction = 'income' AND p.dedans AND l.settled), 0)::bigint,
         count(*) FILTER (WHERE l.direction = 'income' AND p.dedans AND l.settled AND l."realizedDate" < c."periodStart")::integer,
         coalesce(sum(l."plannedCents") FILTER (WHERE l.direction = 'income' AND p.dedans AND l.status = 'unrealized'), 0)::bigint,
         count(*) FILTER (WHERE l.direction = 'income' AND p.dedans AND l.status = 'unrealized')::integer,
         coalesce(sum(l."plannedCents") FILTER (WHERE l.direction = 'charge' AND p.dedans AND l.status = 'unrealized'), 0)::bigint,
         count(*) FILTER (WHERE l.direction = 'charge' AND p.dedans AND l.status = 'unrealized')::integer,
         coalesce(sum(l."plannedCents") FILTER (WHERE l.direction = 'income' AND p.retard), 0)::bigint,
         count(*) FILTER (WHERE l.direction = 'income' AND p.retard)::integer,
         min(c."aCloturer")
  FROM c
  LEFT JOIN l ON true
  CROSS JOIN LATERAL (
    SELECT "M_FUNC_dans_periode"(l."plannedDate", c."periodStart", c."periodEnd") AS dedans,
           l.status = 'late' AND "M_FUNC_dans_periode"(l."plannedDate", c."ouvertDepuis", c."ouvertJusqua")
             AND l."plannedDate" <= c."periodEnd" AND (c.courante OR l."plannedDate" >= c."periodStart") AS retard
  ) p
  GROUP BY c."periodKey" $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_vie_natures"(profil text, jour date)
RETURNS TABLE (id text, "periodKey" text, nature text, ref text, "paidCents" bigint, "toPayCents" bigint, "plannedCents" bigint,
               "capCents" bigint, "engagedCents" bigint, "marginCents" bigint, over boolean, "overCount" integer,
               "lateCount" integer, "lateCents" bigint, "dueTodayCount" integer, "lineCount" integer,
               "settledCount" integer, "realizationGapCents" bigint, "otherCyclePaidCents" bigint,
               "monthlyAverageCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH c AS (SELECT x."periodKey", x."periodStart", x."periodEnd", x.courante, x."ouvertDepuis", x."ouvertJusqua", x.vie
             FROM "FUNC_CL_cadre_periodes"(profil, jour) x),
  natureDe AS (SELECT 'indispensable'::text AS nature UNION ALL SELECT 'courante'),
  postes AS (
    SELECT p.ref, "FUNC_MB_nature_charge"('charge', p.ref, false, false, (SELECT "FUNC_MB_charges_indispensables"())) AS nature
    FROM "FUNC_MB_postes_profil"(profil, 'charge') p
  ),
  plafonds AS (
    SELECT pf.ref, pf."capCents" AS cents
    FROM (SELECT DISTINCT vie FROM c) v
    CROSS JOIN LATERAL "M_EXT_2_plafonds"(profil, v.vie, NULL) pf
  ),
  prevues AS (SELECT x.* FROM "FUNC_CL_vie_lignes"(profil, jour) x WHERE NOT x.projet AND x.direction = 'charge'),
  avecNature AS (
    SELECT o.id, o.date AS prevue, o."realizedDate", o."realizedAmountCents" AS cents,
           "FUNC_MB_ref_poste"(o."costCenterId", o."standardCostCenter") AS ref,
           "FUNC_MB_nature_charge"('charge', "FUNC_MB_ref_poste"(o."costCenterId", o."standardCostCenter"), false, false,
                                   (SELECT "FUNC_MB_charges_indispensables"())) AS nature
    FROM (SELECT DISTINCT x.vie FROM c x) v
    JOIN "MQ_operations" o ON o.user_id = profil AND o."budgetId" = v.vie
    WHERE o.direction = 'charge' AND "FUNC_MQ_mouvement_regle"(o.status)
  ),
  parPoste AS (
    SELECT c."periodKey", n.nature, x.ref,
           (SELECT coalesce(sum(a.cents), 0) FROM avecNature a
            WHERE a.nature = n.nature AND a.ref IS NOT DISTINCT FROM x.ref
              AND "M_FUNC_dans_periode"(a."realizedDate", c."periodStart", c."periodEnd"))::bigint AS paye,
           coalesce(sum(l."plannedCents") FILTER (WHERE l.dedans AND l.status IN ('late', 'due', 'pending')), 0)::bigint AS reste,
           coalesce(sum(l."plannedCents") FILTER (WHERE l.dedans), 0)::bigint AS prevu,
           count(*) FILTER (WHERE l.dedans)::integer AS lignes,
           count(*) FILTER (WHERE l.retard AND l.status = 'late')::integer AS retards
    FROM c
    CROSS JOIN natureDe n
    CROSS JOIN LATERAL (
      SELECT p.ref FROM postes p WHERE p.nature = n.nature
      UNION
      SELECT a.ref FROM avecNature a
      WHERE a.nature = n.nature AND "M_FUNC_dans_periode"(a."realizedDate", c."periodStart", c."periodEnd")
      UNION
      SELECT l.ref FROM prevues l
      WHERE l.nature = n.nature AND "M_FUNC_dans_periode"(l."plannedDate", c."periodStart", c."periodEnd")
    ) x
    LEFT JOIN LATERAL (
      SELECT l.*, "M_FUNC_dans_periode"(l."plannedDate", c."periodStart", c."periodEnd") AS dedans,
             NOT l.settled AND "M_FUNC_dans_periode"(l."plannedDate", c."ouvertDepuis", c."ouvertJusqua")
               AND l."plannedDate" <= c."periodEnd" AND (c.courante OR l."plannedDate" >= c."periodStart") AS retard
      FROM prevues l WHERE l.nature = n.nature AND l.ref IS NOT DISTINCT FROM x.ref
    ) l ON true
    GROUP BY c."periodKey", c."periodStart", c."periodEnd", n.nature, x.ref
  ),
  lignesPoste AS (
    SELECT p."periodKey", p.nature, p.ref, p.paye, p.reste, p.prevu, k.cents AS plafond, p.paye + p.reste AS engage,
           k.cents - p.paye - p.reste AS marge, k.cents IS NOT NULL AND p.paye + p.reste > k.cents AS depasse,
           p.retards, p.lignes
    FROM parPoste p
    LEFT JOIN plafonds k ON k.ref = p.ref
    WHERE p.paye <> 0 OR p.reste <> 0 OR p.prevu <> 0 OR k.cents IS NOT NULL
  ),
  totaux AS (
    SELECT c."periodKey", n.nature,
           (SELECT coalesce(sum(a.cents), 0) FROM avecNature a
            WHERE a.nature = n.nature AND "M_FUNC_dans_periode"(a."realizedDate", c."periodStart", c."periodEnd"))::bigint AS paye,
           (SELECT coalesce(sum(a.cents), 0) FROM avecNature a
            WHERE a.nature = n.nature AND "M_FUNC_dans_periode"(a."realizedDate", c."periodStart", c."periodEnd")
              AND NOT "M_FUNC_dans_periode"(a.prevue, c."periodStart", c."periodEnd"))::bigint AS autres,
           coalesce(sum(l."plannedCents") FILTER (WHERE l.dedans AND l.status IN ('late', 'due', 'pending')), 0)::bigint AS reste,
           coalesce(sum(l."plannedCents") FILTER (WHERE l.dedans), 0)::bigint AS prevu,
           count(*) FILTER (WHERE l.dedans)::integer AS lignes,
           count(*) FILTER (WHERE l.dedans AND l.settled)::integer AS reglees,
           coalesce(sum(l."ecartCents") FILTER (WHERE l.dedans AND l.settled), 0)::bigint AS ecart,
           count(*) FILTER (WHERE l.retard AND l.status = 'late')::integer AS retards,
           coalesce(sum(l."plannedCents") FILTER (WHERE l.retard AND l.status = 'late'), 0)::bigint AS retardCents,
           count(*) FILTER (WHERE l.retard AND l.status = 'due')::integer AS jour
    FROM c
    CROSS JOIN natureDe n
    LEFT JOIN LATERAL (
      SELECT l.*, "M_FUNC_dans_periode"(l."plannedDate", c."periodStart", c."periodEnd") AS dedans,
             NOT l.settled AND "M_FUNC_dans_periode"(l."plannedDate", c."ouvertDepuis", c."ouvertJusqua")
               AND l."plannedDate" <= c."periodEnd" AND (c.courante OR l."plannedDate" >= c."periodStart") AS retard
      FROM prevues l WHERE l.nature = n.nature
    ) l ON true
    GROUP BY c."periodKey", c."periodStart", c."periodEnd", n.nature
  ),
  moyennes AS (
    SELECT n.nature, coalesce(sum("FUNC_MB_moyenne_mensuelle"(r."amountCents", r.cadence)), 0)::bigint AS cents
    FROM natureDe n
    LEFT JOIN "MB_recurrences" r
      ON r.user_id = profil
     AND r."budgetId" IN (SELECT m."budgetId" FROM "CL_bpm_compositions" m WHERE m.user_id = profil)
     AND r.direction = 'charge'
     AND "FUNC_MB_recurrence_active"(r."cancelledAt", r."endDate", jour)
     AND "FUNC_MB_ref_poste"(r."costCenterId", r."standardCostCenter") IS NOT NULL
     AND "FUNC_MB_nature_charge"('charge', "FUNC_MB_ref_poste"(r."costCenterId", r."standardCostCenter"), false, false,
                                 (SELECT "FUNC_MB_charges_indispensables"())) = n.nature
    GROUP BY n.nature
  )
  SELECT x."periodKey" || '|' || x.nature || '|' || x.ref, x."periodKey", x.nature, x.ref, x.paye, x.reste, x.prevu, x.plafond, x.engage, x.marge, x.depasse, NULL::integer,
         x.retards, NULL::bigint, NULL::integer, x.lignes, NULL::integer, NULL::bigint, NULL::bigint, NULL::bigint
  FROM lignesPoste x
  UNION ALL
  SELECT t."periodKey" || '|' || t.nature || '|', t."periodKey", t.nature, NULL, t.paye, t.reste, t.prevu,
         (SELECT sum(x.plafond) FROM lignesPoste x WHERE (x."periodKey", x.nature) = (t."periodKey", t.nature))::bigint,
         t.paye + t.reste,
         (SELECT sum(x.marge) FROM lignesPoste x WHERE (x."periodKey", x.nature) = (t."periodKey", t.nature))::bigint,
         NULL,
         (SELECT count(*) FROM lignesPoste x WHERE (x."periodKey", x.nature) = (t."periodKey", t.nature) AND x.depasse)::integer,
         t.retards, t.retardCents, t.jour, t.lignes, t.reglees, t.ecart, t.autres, NULL::bigint
  FROM totaux t
  UNION ALL
  SELECT 'moyenne|' || m.nature, NULL, m.nature, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL,
         NULL, NULL, NULL, m.cents
  FROM moyennes m $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_vie_a_traiter"(profil text, jour date)
RETURNS TABLE (id text, "incomeCount" integer, "chargeCount" integer, "incomeCents" bigint, "chargeCents" bigint,
               "lateCount" integer, "projectCount" integer)
LANGUAGE sql STABLE AS $$
  WITH c AS (SELECT DISTINCT x."ouvertDepuis", x."ouvertJusqua" FROM "FUNC_CL_liaisons_cadre"(profil, jour) x),
  l AS (
    SELECT x.direction, x."plannedCents", x.status, x.projet
    FROM c
    JOIN "FUNC_CL_vie_lignes"(profil, jour) x
      ON "M_FUNC_dans_periode"(x."plannedDate", c."ouvertDepuis", c."ouvertJusqua")
    WHERE NOT x.settled AND x.status IN ('late', 'due', 'pending')
  )
  SELECT 'a-traiter'::text, count(*) FILTER (WHERE l.direction = 'income')::integer,
         count(*) FILTER (WHERE l.direction <> 'income')::integer,
         coalesce(sum(l."plannedCents") FILTER (WHERE l.direction = 'income'), 0)::bigint,
         coalesce(sum(l."plannedCents") FILTER (WHERE l.direction <> 'income'), 0)::bigint,
         count(*) FILTER (WHERE l.status = 'late')::integer,
         count(*) FILTER (WHERE l.projet)::integer
  FROM l $$;

CALL "M_PROC_declarer_traitement"(
  'FUNC_CL_vie_resultats',
  'profil text, jour date',
  $$TABLE (id text, "cycleLinkId" text, "periodKey" text, "targetCents" bigint, "meetsTarget" boolean,
           count integer, "metCount" integer, "totalCents" bigint, "averageCents" bigint)$$,
  $q$
    WITH l AS (
      SELECT l.id AS lien, l."budgetId" AS vie, b."savingsTargetCents" AS epargne,
             (b."surplusTargetCents" IS NOT NULL AND b."surplusPeriods" IS NOT NULL AND b."surplusStartKey" IS NOT NULL) AS excedent
      FROM "M_cycle_links" l
      JOIN "CL_bpm_compositions" m ON (m.user_id, m."budgetId") = ($1, l."budgetId")
      JOIN "MB_budgets" b ON (b.user_id, b.id) = ($1, l."budgetId")
      WHERE l.user_id = $1
    ),
    k AS (
      SELECT k.id, l.lien, k."periodKey", k."resultCents" AS resultat,
             CASE WHEN l.excedent AND k."periodKey" >= p."startKey" THEN p."perPeriodCents"
                  WHEN k."savingsTargetCents" IS NOT NULL OR "M_FUNC_champ_efface"('M_closures', k.id, 'savingsTargetCents')
                    THEN k."savingsTargetCents"
                  ELSE l.epargne END AS cible
      FROM l
      JOIN "M_closures" k ON k.user_id = $1 AND k."cycleLinkId" = l.lien
      LEFT JOIN "FUNC_MB_progression_excedent"($1, $2) p ON p.id = l.vie || '|' || l.lien
    ),
    r AS (
      SELECT k.id, k.lien, k."periodKey", k.resultat, k.cible,
             CASE WHEN k.cible IS NOT NULL
                  THEN k.resultat * 100 >= k.cible * "M_FUNC_reglage_entier"('seuil.epargne.atteinte', $1) END AS atteint
      FROM k
    ),
    t AS (
      SELECT l.lien, count(r.id)::integer AS nombre, count(r.id) FILTER (WHERE r.atteint)::integer AS atteints,
             (@somme(cycle.totalDesResultats | montant => r.resultat))::bigint AS total
      FROM l LEFT JOIN r ON r.lien = l.lien
      GROUP BY l.lien
    )
    SELECT r.id, r.lien, r."periodKey", r.cible, r.atteint, NULL::integer, NULL::integer, NULL::bigint, NULL::bigint
    FROM r
    UNION ALL
    SELECT 'total|' || t.lien, t.lien, NULL, NULL, NULL, t.nombre, t.atteints, t.total,
           (@formule(cycle.moyenneDesResultats | total => t.total, cycles => t.nombre))::bigint
    FROM t
    ORDER BY 1
  $q$,
  '14-projet-de-vie.sql'
);

CALL "M_PROC_declarer_traitement"(
  'FUNC_CL_vie_projets',
  'profil text, jour date',
  $$TABLE (id text, "periodKey" text, "budgetId" text, "periodPaidCents" bigint, "paidFromWealthCents" bigint)$$,
  $q$
    WITH p AS (SELECT DISTINCT x."periodKey", x."periodStart", x."periodEnd", x.vie FROM "FUNC_CL_cadre_periodes"($1, $2) x),
    r AS (
      SELECT p."periodKey", l."budgetId", sum(l."realizedCents")::bigint AS regle
      FROM p CROSS JOIN LATERAL "FUNC_MB_lignes_reglees"($1, p.vie, p."periodStart", p."periodEnd") l
      WHERE l."projectCharge"
      GROUP BY p."periodKey", l."budgetId"
    ),
    v AS (SELECT DISTINCT x.vie FROM "FUNC_CL_liaisons_cadre"($1, $2) x)
    SELECT r."periodKey" || '|' || r."budgetId", r."periodKey", r."budgetId", r.regle, NULL::bigint
    FROM r
    UNION ALL
    SELECT 'patrimoine|' || v.vie, NULL, v.vie, NULL,
           (@somme(financement.regleHorsCycle | depense => f."paidCents", financeParLeCycle => (e."fundingSource" = 'cycle')::integer, financeParLePatrimoine => (e."fundingSource" = 'patrimoine')::integer))::bigint
    FROM v
    LEFT JOIN LATERAL "FUNC_MB_budgets_cycle"($1, v.vie, false, false) e ON true
    LEFT JOIN "FUNC_FN_enveloppes"($1, $2) f ON f.id = e."envelopeId"
    GROUP BY v.vie
    ORDER BY 1
  $q$,
  '14-projet-de-vie.sql'
);

CALL "M_PROC_declarer_procedure"('CL', 'vie_cycle', 40, '14-projet-de-vie.sql', p_lecture => 'vieCycle');
CALL "M_PROC_declarer_procedure"('CL', 'vie_natures', 41, '14-projet-de-vie.sql', p_lecture => 'vieNatures');
CALL "M_PROC_declarer_procedure"('CL', 'vie_a_traiter', 42, '14-projet-de-vie.sql', p_lecture => 'vieATraiter');
CALL "M_PROC_declarer_procedure"('CL', 'vie_resultats', 43, '14-projet-de-vie.sql', p_lecture => 'vieResultats');
CALL "M_PROC_declarer_procedure"('CL', 'vie_projets', 44, '14-projet-de-vie.sql', p_lecture => 'vieProjets');
