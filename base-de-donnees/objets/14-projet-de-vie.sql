-- Gestion du projet de vie (page /api/bpm/life) : le cycle en cours, les charges indispensables et courantes, les
-- échéances à traiter, les résultats des cycles et les projets financés, calculés par la base. Le site présente les lignes et les chiffres rendus ici, sans calcul.
-- Mécanisme commun des procédures : voir 08-procedures.sql et docs/PROCEDURES.md.

-- ===================================================================================================================
-- Cadre et lignes (fonctions d'appoint des procédures)
-- ===================================================================================================================

-- Cadre de la page : chaque période lisible du cycle de la composition du profil, de la première à la courante
-- ("FUNC_CL_periodes"), reliée à sa liaison de cycle et au budget de vie de sa composition. La première période non
-- close est celle qui suit la dernière clôture (la première du cycle sans clôture) ; les échéances à traiter partent
-- de son début, ou du jour s'il est plus tôt, et vont jusqu'à sept jours après le jour. Le nombre de périodes à
-- clore compte les périodes terminées entre la première non close et la courante.
CREATE OR REPLACE FUNCTION "FUNC_CL_vie_cadre"(profil text, jour date)
RETURNS TABLE ("cycleLinkId" text, vie text, "periodKey" text, "periodStart" date, "periodEnd" date, rank integer,
               courante boolean, "ouvertDepuis" date, "ouvertJusqua" date, "aCloturer" integer)
LANGUAGE sql STABLE AS $$
  WITH p AS (
    SELECT x."cycleLinkId", m."budgetId" AS vie, x."periodKey", x."periodStart", x."periodEnd", x.rank, x."current"
    FROM "FUNC_CL_periodes"(profil, jour) x
    JOIN "CL_cycle_links" l ON (l.user_id, l.id) = (profil, x."cycleLinkId")
    JOIN "CL_bpm_compositions" m ON (m.user_id, m.id) = (profil, l."bpmCompositionId")
  ),
  -- Première période non close de chaque liaison : celle qui suit la dernière clôture, sinon la première.
  o AS (
    SELECT p."cycleLinkId",
           coalesce((SELECT max(q.rank) + 1 FROM p q
                     JOIN "CL_closures" k ON (k.user_id, k."cycleLinkId", k."periodKey") = (profil, q."cycleLinkId", q."periodKey")
                     WHERE q."cycleLinkId" = p."cycleLinkId"), 1) AS premier,
           max(p.rank) AS courant
    FROM p GROUP BY p."cycleLinkId"
  )
  SELECT p."cycleLinkId", p.vie, p."periodKey", p."periodStart", p."periodEnd", p.rank, p."current",
         least(coalesce(f."periodStart", jour), jour), jour + 7, greatest(o.courant - o.premier, 0)
  FROM p
  JOIN o ON o."cycleLinkId" = p."cycleLinkId"
  LEFT JOIN p f ON f."cycleLinkId" = p."cycleLinkId" AND f.rank = o.premier $$;

-- Lignes prévues du budget de vie et des budgets de projet qu'il finance, de la première période lisible jusqu'à la
-- fin des échéances à traiter ("FUNC_MB_echeances"), avec leur état au jour : réglée ; non réalisée quand sa date
-- tombe dans une période close (sauf une ligne de projet prélevée sur le patrimoine, qui reste ouverte) ; en retard,
-- du jour ou à venir sinon. Chaque ligne porte son poste, sa nature (pour une charge du budget de vie : indispensable
-- si son poste est dans le réglage bpm.chargesIndispensables, courante sinon) et son écart réglé − prévu (celui du
-- mouvement, à défaut celui de la ligne). Le mouvement et la récurrence, quand ils existent, donnent la source de
-- financement d'une ligne de projet, d'où les jointures ouvertes.
CREATE OR REPLACE FUNCTION "FUNC_CL_vie_lignes"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, projet boolean, direction text, "plannedDate" date, "plannedCents" bigint,
               "realizedDate" date, "realizedCents" bigint, settled boolean, status text, ref text, nature text,
               "ecartCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH c AS (
    SELECT x."cycleLinkId" AS lien, x.vie, min(x."periodStart") AS debut, max(x."ouvertDepuis") AS ouvert,
           greatest(max(x."periodEnd"), max(x."ouvertJusqua")) AS fin
    FROM "FUNC_CL_vie_cadre"(profil, jour) x
    GROUP BY x."cycleLinkId", x.vie
  ),
  b AS (
    SELECT c.lien, c.vie, c.debut, c.ouvert, c.fin, x.id, x.id <> c.vie AS projet, e."fundingSource"
    FROM c
    JOIN "MB_budgets" x ON x.user_id = profil AND (x.id = c.vie OR (x."parentBudgetId" = c.vie AND x.role = 'standard'))
    LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (x.user_id, x."coreProjectId")
    LEFT JOIN "FN_envelopes" e ON (e.user_id, e.id) = (p.user_id, p."envelopeId")
  ),
  e AS (
    SELECT b.lien, b.projet, b."fundingSource" AS source, x.*
    FROM (SELECT min(least(b.debut, b.ouvert)) AS debut, max(b.fin) AS fin FROM b) w
    CROSS JOIN LATERAL "FUNC_MB_echeances"(profil, w.debut, w.fin, jour) x
    JOIN b ON b.id = x."budgetId"
  )
  SELECT e.id, e."budgetId", e.projet, e.direction, e."plannedDate", e."plannedCents", e."realizedDate",
         e."realizedCents", e.settled,
         CASE WHEN e.settled THEN 'settled'
              WHEN NOT (e.projet AND "FUNC_MP_source_financement"(o."fundingSource",
                                                                  CASE WHEN o.id IS NOT NULL THEN o."plannedFundingSource" ELSE r."plannedFundingSource" END,
                                                                  e.source) = 'patrimoine')
                   AND EXISTS (SELECT 1 FROM "CL_closures" k
                               WHERE k.user_id = profil AND k."cycleLinkId" = e.lien
                                 AND outils."FUNC_dans_periode"(e."plannedDate", k."periodStart", k."periodEnd")) THEN 'unrealized'
              WHEN e."plannedDate" < jour THEN 'late'
              WHEN e."plannedDate" = jour THEN 'due'
              ELSE 'pending' END,
         "FUNC_MB_ref_poste"(e."costCenterId", e."standardCostCenter"),
         CASE WHEN e.direction <> 'charge' OR e.projet THEN NULL
              WHEN coalesce(outils."FUNC_reglage"('bpm.chargesIndispensables'), '[]'::jsonb)
                   ? "FUNC_MB_ref_poste"(e."costCenterId", e."standardCostCenter") THEN 'indispensable'
              ELSE 'courante' END,
         coalesce("FUNC_MQ_ecart"(o.status, o."realizedAmountCents", o."amountCents"),
                  coalesce(e."realizedCents", e."plannedCents") - e."plannedCents")
  FROM e
  LEFT JOIN "MQ_operations" o ON (o.user_id, o.id) = (profil, e."operationId")
  LEFT JOIN "MB_recurrences" r ON (r.user_id, r.id) = (profil, e."recurrenceId") $$;

-- ===================================================================================================================
-- Calculs de la page
-- ===================================================================================================================

-- Cycle en cours, pour chaque période lisible : les entrées prévues de la période (combien, combien reçues, l'écart
-- reçu − prévu des reçues, celles reçues d'avance dans un cycle antérieur), les échéances restées sans règlement à la
-- clôture (entrées et charges), les entrées en retard qui concernent la période (la courante reprend les retards des
-- périodes non closes qui la précèdent), et le nombre de périodes terminées à clore. Lignes du budget de vie seules.
CREATE OR REPLACE FUNCTION "FUNC_CL_vie_cycle"(profil text, jour date)
RETURNS TABLE (id text, "periodKey" text, "incomeCount" integer, "receivedCount" integer, "incomeGapCents" bigint,
               "advanceReceivedCount" integer, "unrealizedIncomeCents" bigint, "unrealizedIncomeCount" integer,
               "unrealizedChargeCents" bigint, "unrealizedChargeCount" integer, "lateIncomeCents" bigint,
               "lateIncomeCount" integer, "toCloseCount" integer)
LANGUAGE sql STABLE AS $$
  WITH c AS (SELECT x."periodKey", x."periodStart", x."periodEnd", x.courante, x."ouvertDepuis", x."ouvertJusqua",
                    x."aCloturer"
             FROM "FUNC_CL_vie_cadre"(profil, jour) x),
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
    SELECT outils."FUNC_dans_periode"(l."plannedDate", c."periodStart", c."periodEnd") AS dedans,
           l.status = 'late' AND outils."FUNC_dans_periode"(l."plannedDate", c."ouvertDepuis", c."ouvertJusqua")
             AND l."plannedDate" <= c."periodEnd" AND (c.courante OR l."plannedDate" >= c."periodStart") AS retard
  ) p
  GROUP BY c."periodKey" $$;

-- Charges indispensables et courantes, pour chaque période lisible et chaque nature : une ligne par poste (réglé dans
-- la période à sa date réelle, reste à payer des échéances ouvertes de la période, prévu, plafond du budget de vie,
-- engagé = réglé + reste, marge, dépassement, retards qui concernent la période, échéances), puis une ligne de
-- total (poste vide) : sommes de la nature, plafonds et marges des seuls postes plafonnés, nombre de postes au-delà
-- du plafond, écart réglé − prévu des échéances réglées, réglé dans la période pour des échéances d'autres cycles ;
-- enfin, hors période (identifiant « moyenne|nature »), la moyenne mensuelle des charges récurrentes actives. Les postes de la nature (fiches personnelles et
-- postes standard du réglage budget.centresStandards ouverts au type du profil) sont listés même sans ligne ; un
-- poste sans montant ni plafond n'est pas rendu.
CREATE OR REPLACE FUNCTION "FUNC_CL_vie_natures"(profil text, jour date)
RETURNS TABLE (id text, "periodKey" text, nature text, ref text, "paidCents" bigint, "toPayCents" bigint, "plannedCents" bigint,
               "capCents" bigint, "engagedCents" bigint, "marginCents" bigint, over boolean, "overCount" integer,
               "lateCount" integer, "lateCents" bigint, "dueTodayCount" integer, "lineCount" integer,
               "settledCount" integer, "realizationGapCents" bigint, "otherCyclePaidCents" bigint,
               "monthlyAverageCents" bigint)
LANGUAGE sql STABLE AS $$
  WITH c AS (SELECT x."periodKey", x."periodStart", x."periodEnd", x.courante, x."ouvertDepuis", x."ouvertJusqua", x.vie
             FROM "FUNC_CL_vie_cadre"(profil, jour) x),
  essentiels AS (SELECT coalesce(outils."FUNC_reglage"('bpm.chargesIndispensables'), '[]'::jsonb) AS refs),
  natureDe AS (SELECT 'indispensable'::text AS nature UNION ALL SELECT 'courante'),
  -- Postes de charge du profil, avec leur nature.
  postes AS (
    SELECT 'std:' || (s.v ->> 'key') AS ref
    FROM jsonb_array_elements(coalesce(outils."FUNC_reglage"('budget.centresStandards'), '[]'::jsonb)) AS s(v)
    WHERE s.v ->> 'direction' = 'charge'
      AND (s.v -> 'userTypes' IS NULL OR jsonb_typeof(s.v -> 'userTypes') = 'null'
           OR (s.v -> 'userTypes') ? (SELECT u."userType" FROM "SY_users" u WHERE u.id = profil))
    UNION ALL
    SELECT cc.id FROM "MB_cost_centers" cc WHERE cc.user_id = profil AND cc.direction = 'charge'
  ),
  plafonds AS (
    SELECT k.key AS ref, k.value::bigint AS cents
    FROM c
    JOIN "MB_budgets" b ON (b.user_id, b.id) = (profil, c.vie)
    CROSS JOIN LATERAL jsonb_each_text(coalesce(b."capsCents", '{}'::jsonb)) k
    GROUP BY k.key, k.value
  ),
  prevues AS (SELECT x.* FROM "FUNC_CL_vie_lignes"(profil, jour) x WHERE NOT x.projet AND x.direction = 'charge'),
  -- Charges réglées du budget de vie, à leur date réelle (date prévue gardée pour les règlements d'autres cycles).
  reglees AS (
    SELECT o.id, o.date AS prevue, o."realizedDate", o."realizedAmountCents" AS cents,
           "FUNC_MB_ref_poste"(o."costCenterId", o."standardCostCenter") AS ref
    FROM (SELECT DISTINCT x.vie FROM c x) v
    JOIN "MQ_operations" o ON o.user_id = profil AND o."budgetId" = v.vie
    WHERE o.direction = 'charge' AND "FUNC_MQ_mouvement_regle"(o.status)
  ),
  avecNature AS (
    SELECT r.*, CASE WHEN (SELECT e.refs FROM essentiels e) ? r.ref THEN 'indispensable' ELSE 'courante' END AS nature
    FROM reglees r
  ),
  -- Par période, nature et poste : les sommes des lignes.
  parPoste AS (
    SELECT c."periodKey", n.nature, x.ref,
           (SELECT coalesce(sum(a.cents), 0) FROM avecNature a
            WHERE a.nature = n.nature AND a.ref IS NOT DISTINCT FROM x.ref
              AND outils."FUNC_dans_periode"(a."realizedDate", c."periodStart", c."periodEnd"))::bigint AS paye,
           coalesce(sum(l."plannedCents") FILTER (WHERE l.dedans AND l.status IN ('late', 'due', 'pending')), 0)::bigint AS reste,
           coalesce(sum(l."plannedCents") FILTER (WHERE l.dedans), 0)::bigint AS prevu,
           count(*) FILTER (WHERE l.dedans)::integer AS lignes,
           count(*) FILTER (WHERE l.retard AND l.status = 'late')::integer AS retards
    FROM c
    CROSS JOIN natureDe n
    CROSS JOIN LATERAL (
      SELECT p.ref FROM postes p WHERE ((SELECT e.refs FROM essentiels e) ? p.ref) = (n.nature = 'indispensable')
      UNION
      SELECT a.ref FROM avecNature a
      WHERE a.nature = n.nature AND outils."FUNC_dans_periode"(a."realizedDate", c."periodStart", c."periodEnd")
      UNION
      SELECT l.ref FROM prevues l
      WHERE l.nature = n.nature AND outils."FUNC_dans_periode"(l."plannedDate", c."periodStart", c."periodEnd")
    ) x
    LEFT JOIN LATERAL (
      SELECT l.*, outils."FUNC_dans_periode"(l."plannedDate", c."periodStart", c."periodEnd") AS dedans,
             NOT l.settled AND outils."FUNC_dans_periode"(l."plannedDate", c."ouvertDepuis", c."ouvertJusqua")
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
  -- Totaux de la nature : sur toutes ses lignes de la période (pas seulement les postes rendus).
  totaux AS (
    SELECT c."periodKey", n.nature,
           (SELECT coalesce(sum(a.cents), 0) FROM avecNature a
            WHERE a.nature = n.nature AND outils."FUNC_dans_periode"(a."realizedDate", c."periodStart", c."periodEnd"))::bigint AS paye,
           (SELECT coalesce(sum(a.cents), 0) FROM avecNature a
            WHERE a.nature = n.nature AND outils."FUNC_dans_periode"(a."realizedDate", c."periodStart", c."periodEnd")
              AND NOT outils."FUNC_dans_periode"(a.prevue, c."periodStart", c."periodEnd"))::bigint AS autres,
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
      SELECT l.*, outils."FUNC_dans_periode"(l."plannedDate", c."periodStart", c."periodEnd") AS dedans,
             NOT l.settled AND outils."FUNC_dans_periode"(l."plannedDate", c."ouvertDepuis", c."ouvertJusqua")
               AND l."plannedDate" <= c."periodEnd" AND (c.courante OR l."plannedDate" >= c."periodStart") AS retard
      FROM prevues l WHERE l.nature = n.nature
    ) l ON true
    GROUP BY c."periodKey", c."periodStart", c."periodEnd", n.nature
  ),
  -- Moyenne mensuelle des charges récurrentes actives du budget de vie de la composition, par nature (même sans
  -- cycle configuré).
  moyennes AS (
    SELECT n.nature, coalesce(sum(r."monthlyAverageCents"), 0)::bigint AS cents
    FROM natureDe n
    LEFT JOIN "VIEW_MB_recurrences" r
      ON r.user_id = profil
     AND r."budgetId" IN (SELECT m."budgetId" FROM "CL_bpm_compositions" m WHERE m.user_id = profil)
     AND r.direction = 'charge'
     AND "FUNC_MB_recurrence_active"(r."cancelledAt", r."endDate", jour)
     AND ((SELECT e.refs FROM essentiels e) ? "FUNC_MB_ref_poste"(r."costCenterId", r."standardCostCenter")) = (n.nature = 'indispensable')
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

-- Échéances à traiter : les échéances non réglées du budget de vie et des budgets de projet qu'il finance, de la
-- première période non close (ou du jour) à sept jours après le jour, en retard, du jour ou à venir — combien
-- d'entrées et de charges, leurs montants prévus, combien en retard, combien viennent des projets.
CREATE OR REPLACE FUNCTION "FUNC_CL_vie_a_traiter"(profil text, jour date)
RETURNS TABLE (id text, "incomeCount" integer, "chargeCount" integer, "incomeCents" bigint, "chargeCents" bigint,
               "lateCount" integer, "projectCount" integer)
LANGUAGE sql STABLE AS $$
  WITH c AS (SELECT DISTINCT x."ouvertDepuis", x."ouvertJusqua" FROM "FUNC_CL_vie_cadre"(profil, jour) x),
  l AS (
    SELECT x.direction, x."plannedCents", x.status, x.projet
    FROM c
    JOIN "FUNC_CL_vie_lignes"(profil, jour) x
      ON outils."FUNC_dans_periode"(x."plannedDate", c."ouvertDepuis", c."ouvertJusqua")
    WHERE NOT x.settled AND x.status IN ('late', 'due', 'pending')
  )
  SELECT 'a-traiter'::text, count(*) FILTER (WHERE l.direction = 'income')::integer,
         count(*) FILTER (WHERE l.direction <> 'income')::integer,
         coalesce(sum(l."plannedCents") FILTER (WHERE l.direction = 'income'), 0)::bigint,
         coalesce(sum(l."plannedCents") FILTER (WHERE l.direction <> 'income'), 0)::bigint,
         count(*) FILTER (WHERE l.status = 'late')::integer,
         count(*) FILTER (WHERE l.projet)::integer
  FROM l $$;



-- Résultats des cycles : chaque clôture de chaque liaison de cycle du profil, jugée sur son épargne visée — le montant
-- par période de l'objectif d'excédent pour une période à partir de son début ("FUNC_MB_progression_excedent"),
-- sinon l'épargne visée figée à la clôture (colonne de la clôture, ou à défaut celle de son bilan enregistré),
-- sinon l'épargne visée du budget de vie de la composition. Le cycle atteint son épargne visée quand son résultat
-- en atteint la part réglée (seuil.epargne.atteinte, en %). Une ligne de total par liaison : nombre de clôtures,
-- nombre qui atteignent l'épargne visée, total et moyenne des résultats (formules de Réglages).
-- La clôture est reliée à sa liaison puis à la composition qui donne le budget de vie ; l'objectif d'excédent n'existe
-- que pour un budget qui en a un, d'où la jointure ouverte.
CREATE OR REPLACE FUNCTION "FUNC_CL_vie_resultats"(profil text, jour date)
RETURNS TABLE (id text, "cycleLinkId" text, "periodKey" text, "targetCents" bigint, "meetsTarget" boolean,
               count integer, "metCount" integer, "totalCents" bigint, "averageCents" bigint)
LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH l AS (
      SELECT l.id AS lien, m."budgetId" AS vie, (b.objectives ->> 'savingsTargetCents')::bigint AS epargne,
             jsonb_typeof(b.objectives -> 'surplus') = 'object' AS excedent
      FROM "CL_cycle_links" l
      JOIN "CL_bpm_compositions" m ON (m.user_id, m.id) = ($1, l."bpmCompositionId")
      JOIN "MB_budgets" b ON (b.user_id, b.id) = ($1, m."budgetId")
      WHERE l.user_id = $1
    ),
    k AS (
      SELECT k.id, l.lien, k."periodKey", k."resultCents" AS resultat,
             CASE WHEN l.excedent AND k."periodKey" >= p."startKey" THEN p."perPeriodCents"
                  WHEN k."savingsTargetCents" IS NOT NULL OR 'savingsTargetCents' = ANY (k._forecast_json_nulls)
                    THEN k."savingsTargetCents"
                  WHEN jsonb_typeof(k.bilan -> 'flows') = 'object' AND k.bilan -> 'flows' ? 'savingsTargetCents'
                    THEN (k.bilan #>> '{flows,savingsTargetCents}')::bigint
                  ELSE l.epargne END AS cible
      FROM l
      JOIN "CL_closures" k ON k.user_id = $1 AND k."cycleLinkId" = l.lien
      LEFT JOIN "FUNC_MB_progression_excedent"($1, $2) p ON p.id = l.vie || '|' || l.lien
    ),
    r AS (
      SELECT k.id, k.lien, k."periodKey", k.resultat, k.cible,
             CASE WHEN k.cible IS NOT NULL
                  THEN k.resultat * 100 >= k.cible * outils."FUNC_reglage_entier"('seuil.epargne.atteinte', $1) END AS atteint
      FROM k
    ),
    t AS (
      SELECT l.lien, count(r.id)::integer AS nombre, count(r.id) FILTER (WHERE r.atteint)::integer AS atteints,
             outils."FUNC_arrondi"(coalesce(sum(%1$s), 0), %2$s)::bigint AS total
      FROM l LEFT JOIN r ON r.lien = l.lien
      GROUP BY l.lien
    )
    SELECT r.id, r.lien, r."periodKey", r.cible, r.atteint, NULL::integer, NULL::integer, NULL::bigint, NULL::bigint
    FROM r
    UNION ALL
    SELECT 'total|' || t.lien, t.lien, NULL, NULL, NULL, t.nombre, t.atteints, t.total, (%3$s)::bigint
    FROM t
    ORDER BY 1
  $q$,
    outils."FUNC_formule_appliquee"('cycle.totalDesResultats', ARRAY['montant'], ARRAY['r.resultat']),
    coalesce(outils."FUNC_formule_decimales"('cycle.totalDesResultats')::text, 'NULL'),
    outils."FUNC_formule_arrondie"('cycle.moyenneDesResultats', ARRAY['total', 'cycles'], ARRAY['t.total', 't.nombre']))
  USING profil, jour;
END $$;

-- Projets financés par le budget de vie : ce que chaque projet a réglé dans chaque période lisible (dépenses validées
-- imputées au cycle, à leur date d'imputation, "FUNC_MB_lignes_reglees"), et une ligne pour ce que les projets
-- financés par le patrimoine ont réglé en tout (réglé du financement, "FUNC_FN_enveloppes", formule de Réglages).
-- Les projets sont les budgets de projet rattachés au budget de vie de la composition du profil.
CREATE OR REPLACE FUNCTION "FUNC_CL_vie_projets"(profil text, jour date)
RETURNS TABLE (id text, "periodKey" text, "budgetId" text, "periodPaidCents" bigint, "paidFromWealthCents" bigint)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  financee constant text[] := ARRAY['depense', 'financeParLeCycle', 'financeParLePatrimoine'];
  financee_sql constant text[] := ARRAY['f."paidCents"', '(e."fundingSource" = ''cycle'')::integer',
                                        '(e."fundingSource" = ''patrimoine'')::integer'];
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH p AS (SELECT DISTINCT x."periodKey", x."periodStart", x."periodEnd", x.vie FROM "FUNC_CL_vie_cadre"($1, $2) x),
    r AS (
      SELECT p."periodKey", l."budgetId", sum(l."realizedCents")::bigint AS regle
      FROM p CROSS JOIN LATERAL "FUNC_MB_lignes_reglees"($1, p.vie, p."periodStart", p."periodEnd") l
      WHERE l."projectCharge"
      GROUP BY p."periodKey", l."budgetId"
    ),
    v AS (SELECT DISTINCT x.vie FROM "FUNC_CL_vie_cadre"($1, $2) x)
    SELECT r."periodKey" || '|' || r."budgetId", r."periodKey", r."budgetId", r.regle, NULL::bigint
    FROM r
    UNION ALL
    SELECT 'patrimoine|' || v.vie, NULL, v.vie, NULL,
           outils."FUNC_arrondi"(coalesce(sum(%1$s), 0), %2$s)::bigint
    FROM v
    LEFT JOIN "MB_budgets" b ON b.user_id = $1 AND b."parentBudgetId" = v.vie AND b.role = 'standard'
    LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (b.user_id, b."coreProjectId")
    LEFT JOIN "FN_envelopes" e ON (e.user_id, e.id) = (p.user_id, p."envelopeId")
    LEFT JOIN "FUNC_FN_enveloppes"($1, $2) f ON f.id = p."envelopeId"
    GROUP BY v.vie
    ORDER BY 1
  $q$,
    outils."FUNC_formule_appliquee"('financement.regleHorsCycle', financee, financee_sql),
    coalesce(outils."FUNC_formule_decimales"('financement.regleHorsCycle')::text, 'NULL'))
  USING profil, jour;
END $$;

-- ===================================================================================================================
-- Procédures (mécanisme commun, voir 08-procedures.sql)
-- ===================================================================================================================

-- Entrées communes de la page projet de vie : tout ce qui change ses chiffres, une ligne par objet lu (sorte,
-- identifiant, valeurs), dans un ordre fixe — budgets (plafonds compris), mouvements, récurrences, liaisons de cycle,
-- compositions, clôtures, postes, type du profil —, puis les réglages en vigueur (charges indispensables, postes
-- standard).
CREATE OR REPLACE FUNCTION "FUNC_CL_vie_entrees_communes"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$
  SELECT x.sorte, x.id, x.valeurs FROM (
    SELECT 'budget' AS sorte, b.id, row(b.role, b."parentBudgetId", b."coreProjectId", b."capsCents")::text AS valeurs
    FROM "MB_budgets" b WHERE b.user_id = profil
    UNION ALL
    SELECT 'projet', p.id, row(p."envelopeId")::text FROM "MP_core_projects" p WHERE p.user_id = profil
    UNION ALL
    SELECT 'enveloppe', e.id, row(e."fundingSource")::text FROM "FN_envelopes" e WHERE e.user_id = profil
    UNION ALL
    SELECT 'mouvement', o.id, row(o."budgetId", o.status, o.direction, o."amountCents", o."realizedAmountCents", o.date,
                                  o."realizedDate", o."recurrenceId", o."occurrenceDate", o."fundingSource",
                                  o."plannedFundingSource", o."costCenterId", o."standardCostCenter")::text
    FROM "MQ_operations" o WHERE o.user_id = profil
    UNION ALL
    SELECT 'recurrence', r.id, row(r."budgetId", r.direction, r."amountCents", r.cadence, r."firstDate", r."endDate",
                                   r."cancelledAt", r."plannedFundingSource", r."costCenterId", r."standardCostCenter")::text
    FROM "MB_recurrences" r WHERE r.user_id = profil
    UNION ALL
    SELECT 'liaison', l.id, row(l."anchorDay", l."startDate", l.state, l."bpmCompositionId")::text
    FROM "CL_cycle_links" l WHERE l.user_id = profil
    UNION ALL
    SELECT 'composition', m.id, row(m."budgetId")::text FROM "CL_bpm_compositions" m WHERE m.user_id = profil
    UNION ALL
    SELECT 'cloture', k.id, row(k."cycleLinkId", k."periodKey", k."periodStart", k."periodEnd")::text
    FROM "CL_closures" k WHERE k.user_id = profil
    UNION ALL
    SELECT 'poste', c.id, row(c.direction)::text FROM "MB_cost_centers" c WHERE c.user_id = profil
    UNION ALL
    SELECT 'utilisateur', u.id, row(u."userType")::text FROM "SY_users" u WHERE u.id = profil
    UNION ALL
    SELECT 'reglage', g.cle, outils."FUNC_reglage"(g.cle)::text
    FROM unnest(ARRAY['bpm.chargesIndispensables', 'budget.centresStandards']) AS g(cle)
  ) x
  ORDER BY x.sorte, x.id $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_vie_cycle_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_entrees_communes"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_vie_natures_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_entrees_communes"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_vie_a_traiter_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_entrees_communes"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_vie_resultats_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$
  SELECT x.sorte, x.id, x.valeurs FROM (
    SELECT 'budget' AS sorte, b.id, row(b.role, b.objectives)::text AS valeurs FROM "MB_budgets" b WHERE b.user_id = profil
    UNION ALL
    SELECT 'liaison', l.id, row(l."bpmCompositionId")::text FROM "CL_cycle_links" l WHERE l.user_id = profil
    UNION ALL
    SELECT 'composition', m.id, row(m."budgetId")::text FROM "CL_bpm_compositions" m WHERE m.user_id = profil
    UNION ALL
    SELECT 'cloture', k.id, row(k."cycleLinkId", k."periodKey", k."resultCents", k."savingsTargetCents",
                                'savingsTargetCents' = ANY (k._forecast_json_nulls), k.bilan -> 'flows' -> 'savingsTargetCents',
                                k.bilan -> 'flows' ? 'savingsTargetCents')::text
    FROM "CL_closures" k WHERE k.user_id = profil
    UNION ALL
    SELECT 'excedent:' || e.sorte, e.id, e.valeurs FROM "FUNC_MB_progression_excedent_entrees"(profil) e
    UNION ALL
    SELECT 'reglage', 'seuil.epargne.atteinte', outils."FUNC_reglage_entier"('seuil.epargne.atteinte', profil)::text
    UNION ALL
    SELECT 'formule', f.cle, outils."FUNC_formule_sql"(f.cle)
    FROM unnest(ARRAY['cycle.totalDesResultats', 'cycle.moyenneDesResultats']) AS f(cle)
  ) x
  ORDER BY x.sorte, x.id $$;

CREATE OR REPLACE FUNCTION "FUNC_CL_vie_projets_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$
  SELECT x.sorte, x.id, x.valeurs FROM (
    SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_entrees_communes"(profil) e
    UNION ALL
    SELECT 'financement:' || e.sorte, e.id, e.valeurs FROM "FUNC_FN_enveloppes_entrees"(profil) e
    UNION ALL
    SELECT 'imputation', i.id, row(i."budgetId", i."parentBudgetId", i."effectiveFundingSource", i."effectiveAccountingDate")::text
    FROM "VIEW_MP_imputations" i WHERE i.user_id = profil
    UNION ALL
    SELECT 'formule', 'financement.regleHorsCycle', outils."FUNC_formule_sql"('financement.regleHorsCycle')
  ) x
  ORDER BY x.sorte, x.id $$;

-- Tables des entrées enregistrées et des résultats enregistrés (mêmes colonnes que les fonctions de calcul).
CREATE TABLE IF NOT EXISTS "CL_ent_vie_cycle" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_vie_cycle" (
  user_id text NOT NULL, id text NOT NULL, "periodKey" text, "incomeCount" integer, "receivedCount" integer, "incomeGapCents" bigint, "advanceReceivedCount" integer, "unrealizedIncomeCents" bigint, "unrealizedIncomeCount" integer, "unrealizedChargeCents" bigint, "unrealizedChargeCount" integer, "lateIncomeCents" bigint, "lateIncomeCount" integer, "toCloseCount" integer,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "CL_ent_vie_natures" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_vie_natures" (
  user_id text NOT NULL, id text NOT NULL, "periodKey" text, nature text, ref text, "paidCents" bigint, "toPayCents" bigint, "plannedCents" bigint, "capCents" bigint, "engagedCents" bigint, "marginCents" bigint, over boolean, "overCount" integer, "lateCount" integer, "lateCents" bigint, "dueTodayCount" integer, "lineCount" integer, "settledCount" integer, "realizationGapCents" bigint, "otherCyclePaidCents" bigint, "monthlyAverageCents" bigint,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "CL_ent_vie_a_traiter" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_vie_a_traiter" (
  user_id text NOT NULL, id text NOT NULL, "incomeCount" integer, "chargeCount" integer, "incomeCents" bigint, "chargeCents" bigint, "lateCount" integer, "projectCount" integer,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "CL_ent_vie_resultats" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_vie_resultats" (
  user_id text NOT NULL, id text NOT NULL, "cycleLinkId" text, "periodKey" text, "targetCents" bigint, "meetsTarget" boolean, count integer, "metCount" integer, "totalCents" bigint, "averageCents" bigint,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "CL_ent_vie_projets" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "CL_res_vie_projets" (
  user_id text NOT NULL, id text NOT NULL, "periodKey" text, "budgetId" text, "periodPaidCents" bigint, "paidFromWealthCents" bigint,
  PRIMARY KEY (user_id, id));

-- Cycle en cours de la page projet de vie, pour chaque période lisible du profil (calcul : "FUNC_CL_vie_cycle").
CREATE OR REPLACE PROCEDURE "PROC_CL_vie_cycle"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_vie_cycle';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `vie` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('vie', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_vie_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_vie_cycle" WHERE user_id = profil;
      INSERT INTO "CL_ent_vie_cycle" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_cycle_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_cycle_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."periodKey", r."incomeCount", r."receivedCount", r."incomeGapCents", r."advanceReceivedCount",
        r."unrealizedIncomeCents", r."unrealizedIncomeCount", r."unrealizedChargeCents",
        r."unrealizedChargeCount", r."lateIncomeCents", r."lateIncomeCount", r."toCloseCount"
        FROM "CL_res_vie_cycle" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."periodKey", f."incomeCount", f."receivedCount", f."incomeGapCents", f."advanceReceivedCount",
        f."unrealizedIncomeCents", f."unrealizedIncomeCount", f."unrealizedChargeCents",
        f."unrealizedChargeCount", f."lateIncomeCents", f."lateIncomeCount", f."toCloseCount"
        FROM "FUNC_CL_vie_cycle"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_vie_cycle" WHERE user_id = profil;
    INSERT INTO "CL_ent_vie_cycle" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_cycle_entrees"(profil) e;
    DELETE FROM "CL_res_vie_cycle" WHERE user_id = profil;
    INSERT INTO "CL_res_vie_cycle" (user_id, id, "periodKey", "incomeCount", "receivedCount", "incomeGapCents", "advanceReceivedCount",
      "unrealizedIncomeCents", "unrealizedIncomeCount", "unrealizedChargeCents", "unrealizedChargeCount",
      "lateIncomeCents", "lateIncomeCount", "toCloseCount")
    SELECT profil, f.id, f."periodKey", f."incomeCount", f."receivedCount", f."incomeGapCents", f."advanceReceivedCount",
      f."unrealizedIncomeCents", f."unrealizedIncomeCount", f."unrealizedChargeCents",
      f."unrealizedChargeCount", f."lateIncomeCents", f."lateIncomeCount", f."toCloseCount"
    FROM "FUNC_CL_vie_cycle"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."periodKey", r."incomeCount", r."receivedCount", r."incomeGapCents", r."advanceReceivedCount",
    r."unrealizedIncomeCents", r."unrealizedIncomeCount", r."unrealizedChargeCents", r."unrealizedChargeCount",
    r."lateIncomeCents", r."lateIncomeCount", r."toCloseCount"
    FROM "CL_res_vie_cycle" r WHERE r.user_id = profil;
END $$;

-- Charges indispensables et courantes de la page projet de vie, par période, nature et poste (calcul : "FUNC_CL_vie_natures").
CREATE OR REPLACE PROCEDURE "PROC_CL_vie_natures"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_vie_natures';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `vie` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('vie', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_vie_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_vie_natures" WHERE user_id = profil;
      INSERT INTO "CL_ent_vie_natures" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_natures_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_natures_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."periodKey", r.nature, r.ref, r."paidCents", r."toPayCents", r."plannedCents", r."capCents",
        r."engagedCents", r."marginCents", r.over, r."overCount", r."lateCount", r."lateCents",
        r."dueTodayCount", r."lineCount", r."settledCount", r."realizationGapCents", r."otherCyclePaidCents",
        r."monthlyAverageCents"
        FROM "CL_res_vie_natures" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."periodKey", f.nature, f.ref, f."paidCents", f."toPayCents", f."plannedCents", f."capCents",
        f."engagedCents", f."marginCents", f.over, f."overCount", f."lateCount", f."lateCents",
        f."dueTodayCount", f."lineCount", f."settledCount", f."realizationGapCents", f."otherCyclePaidCents",
        f."monthlyAverageCents"
        FROM "FUNC_CL_vie_natures"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_vie_natures" WHERE user_id = profil;
    INSERT INTO "CL_ent_vie_natures" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_natures_entrees"(profil) e;
    DELETE FROM "CL_res_vie_natures" WHERE user_id = profil;
    INSERT INTO "CL_res_vie_natures" (user_id, id, "periodKey", nature, ref, "paidCents", "toPayCents", "plannedCents", "capCents", "engagedCents",
      "marginCents", over, "overCount", "lateCount", "lateCents", "dueTodayCount", "lineCount", "settledCount",
      "realizationGapCents", "otherCyclePaidCents", "monthlyAverageCents")
    SELECT profil, f.id, f."periodKey", f.nature, f.ref, f."paidCents", f."toPayCents", f."plannedCents", f."capCents",
      f."engagedCents", f."marginCents", f.over, f."overCount", f."lateCount", f."lateCents",
      f."dueTodayCount", f."lineCount", f."settledCount", f."realizationGapCents", f."otherCyclePaidCents",
      f."monthlyAverageCents"
    FROM "FUNC_CL_vie_natures"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."periodKey", r.nature, r.ref, r."paidCents", r."toPayCents", r."plannedCents", r."capCents",
    r."engagedCents", r."marginCents", r.over, r."overCount", r."lateCount", r."lateCents", r."dueTodayCount",
    r."lineCount", r."settledCount", r."realizationGapCents", r."otherCyclePaidCents", r."monthlyAverageCents"
    FROM "CL_res_vie_natures" r WHERE r.user_id = profil;
END $$;

-- Échéances à traiter de la page projet de vie, au jour donné (calcul : "FUNC_CL_vie_a_traiter").
CREATE OR REPLACE PROCEDURE "PROC_CL_vie_a_traiter"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_vie_a_traiter';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `vie` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('vie', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_vie_entrees_communes"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_vie_a_traiter" WHERE user_id = profil;
      INSERT INTO "CL_ent_vie_a_traiter" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_a_traiter_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_a_traiter_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."incomeCount", r."chargeCount", r."incomeCents", r."chargeCents", r."lateCount",
        r."projectCount"
        FROM "CL_res_vie_a_traiter" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."incomeCount", f."chargeCount", f."incomeCents", f."chargeCents", f."lateCount",
        f."projectCount"
        FROM "FUNC_CL_vie_a_traiter"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_vie_a_traiter" WHERE user_id = profil;
    INSERT INTO "CL_ent_vie_a_traiter" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_a_traiter_entrees"(profil) e;
    DELETE FROM "CL_res_vie_a_traiter" WHERE user_id = profil;
    INSERT INTO "CL_res_vie_a_traiter" (user_id, id, "incomeCount", "chargeCount", "incomeCents", "chargeCents", "lateCount", "projectCount")
    SELECT profil, f.id, f."incomeCount", f."chargeCount", f."incomeCents", f."chargeCents", f."lateCount",
      f."projectCount"
    FROM "FUNC_CL_vie_a_traiter"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."incomeCount", r."chargeCount", r."incomeCents", r."chargeCents", r."lateCount", r."projectCount"
    FROM "CL_res_vie_a_traiter" r WHERE r.user_id = profil;
END $$;

-- Résultats des cycles de la page projet de vie : épargne visée de chaque clôture, totaux par liaison (calcul : "FUNC_CL_vie_resultats").
CREATE OR REPLACE PROCEDURE "PROC_CL_vie_resultats"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_vie_resultats';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (réutilise l'agrégat mémoïsé de la famille `sommes` + complément propre).
  empreinte := outils."FUNC_empreinte"(params,
    outils."FUNC_entrees_famille"('sommes', profil,
      $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MB_sommes_entrees"($1) e$e$)
    || '|' ||
    outils."FUNC_entrees_famille"('vie_resultats', profil,
      $e$SELECT md5(coalesce(string_agg(x::text, '|' ORDER BY x.sorte, x.id), '')) FROM (
        SELECT 'budget' AS sorte, b.id, row(b.role, b.objectives)::text AS valeurs FROM "MB_budgets" b WHERE b.user_id = $1
        UNION ALL
        SELECT 'liaison', l.id, row(l."bpmCompositionId")::text FROM "CL_cycle_links" l WHERE l.user_id = $1
        UNION ALL
        SELECT 'composition', m.id, row(m."budgetId")::text FROM "CL_bpm_compositions" m WHERE m.user_id = $1
        UNION ALL
        SELECT 'cloture', k.id, row(k."cycleLinkId", k."periodKey", k."resultCents", k."savingsTargetCents",
                                    'savingsTargetCents' = ANY (k._forecast_json_nulls), k.bilan -> 'flows' -> 'savingsTargetCents',
                                    k.bilan -> 'flows' ? 'savingsTargetCents')::text
        FROM "CL_closures" k WHERE k.user_id = $1
        UNION ALL
        SELECT 'reglage', 'seuil.epargne.atteinte', outils."FUNC_reglage_entier"('seuil.epargne.atteinte', $1)::text
        UNION ALL
        SELECT 'formule', f.cle, outils."FUNC_formule_sql"(f.cle)
        FROM unnest(ARRAY['cycle.totalDesResultats', 'cycle.moyenneDesResultats']) AS f(cle)
      ) x$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_vie_resultats" WHERE user_id = profil;
      INSERT INTO "CL_ent_vie_resultats" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_resultats_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_resultats_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."cycleLinkId", r."periodKey", r."targetCents", r."meetsTarget", r.count, r."metCount",
        r."totalCents", r."averageCents"
        FROM "CL_res_vie_resultats" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."cycleLinkId", f."periodKey", f."targetCents", f."meetsTarget", f.count, f."metCount",
        f."totalCents", f."averageCents"
        FROM "FUNC_CL_vie_resultats"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_vie_resultats" WHERE user_id = profil;
    INSERT INTO "CL_ent_vie_resultats" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_resultats_entrees"(profil) e;
    DELETE FROM "CL_res_vie_resultats" WHERE user_id = profil;
    INSERT INTO "CL_res_vie_resultats" (user_id, id, "cycleLinkId", "periodKey", "targetCents", "meetsTarget", count, "metCount", "totalCents",
      "averageCents")
    SELECT profil, f.id, f."cycleLinkId", f."periodKey", f."targetCents", f."meetsTarget", f.count, f."metCount",
      f."totalCents", f."averageCents"
    FROM "FUNC_CL_vie_resultats"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."cycleLinkId", r."periodKey", r."targetCents", r."meetsTarget", r.count, r."metCount",
    r."totalCents", r."averageCents"
    FROM "CL_res_vie_resultats" r WHERE r.user_id = profil;
END $$;

-- Projets financés de la page projet de vie : réglé par période et pris sur le patrimoine (calcul : "FUNC_CL_vie_projets").
CREATE OR REPLACE PROCEDURE "PROC_CL_vie_projets"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_CL_vie_projets';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (réutilise `vie` + `financement` mémoïsés + complément propre).
  empreinte := outils."FUNC_empreinte"(params,
    outils."FUNC_entrees_famille"('vie', profil,
      $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_CL_vie_entrees_communes"($1) e$e$)
    || '|' ||
    outils."FUNC_entrees_famille"('financement_fn', profil,
      $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_FN_enveloppes_entrees"($1) e$e$)
    || '|' ||
    outils."FUNC_entrees_famille"('vie_projets_delta', profil,
      $e$SELECT md5(coalesce(string_agg(x::text, '|' ORDER BY x.sorte, x.id), '')) FROM (
        SELECT 'imputation' AS sorte, i.id, row(i."budgetId", i."parentBudgetId", i."effectiveFundingSource", i."effectiveAccountingDate")::text AS valeurs
        FROM "VIEW_MP_imputations" i WHERE i.user_id = $1
        UNION ALL
        SELECT 'formule', 'financement.regleHorsCycle', outils."FUNC_formule_sql"('financement.regleHorsCycle')
      ) x$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "CL_ent_vie_projets" WHERE user_id = profil;
      INSERT INTO "CL_ent_vie_projets" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_projets_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_projets_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."periodKey", r."budgetId", r."periodPaidCents", r."paidFromWealthCents"
        FROM "CL_res_vie_projets" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."periodKey", f."budgetId", f."periodPaidCents", f."paidFromWealthCents"
        FROM "FUNC_CL_vie_projets"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "CL_ent_vie_projets" WHERE user_id = profil;
    INSERT INTO "CL_ent_vie_projets" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_CL_vie_projets_entrees"(profil) e;
    DELETE FROM "CL_res_vie_projets" WHERE user_id = profil;
    INSERT INTO "CL_res_vie_projets" (user_id, id, "periodKey", "budgetId", "periodPaidCents", "paidFromWealthCents")
    SELECT profil, f.id, f."periodKey", f."budgetId", f."periodPaidCents", f."paidFromWealthCents"
    FROM "FUNC_CL_vie_projets"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."periodKey", r."budgetId", r."periodPaidCents", r."paidFromWealthCents"
    FROM "CL_res_vie_projets" r WHERE r.user_id = profil;
END $$;
