-- Financement des projets de la vie (section Projets, MP_) : les chiffres d'un projet standard sont calculés par la
-- base. Quatre procédures, une par fonctionnalité de page, au mécanisme commun (08-procedures.sql) :
--   PROC_MP_financement          une ligne par projet : enveloppe, dépassements, parts, engagé, réglé, reste, état ;
--   PROC_MP_financement_taches   une ligne par tâche d'un projet : part, engagé, réglé, budget restant, temps ;
--   PROC_MP_financement_abandon  une ligne par dépassement autorisé : gardé, réduit ou annulé si le projet est abandonné ;
--   PROC_MP_financement_reglements  une ligne par règlement validé : son poids sur sa tâche et son projet (gardes).
-- Les formules réglables (Réglages › Calculs de base, projets.*) sont appliquées en SQL (outils."FUNC_formule_arrondie") ;
-- l'horizon des récurrences sans fin vient du réglage seuil.horizon.engage. Le site lit ces lignes par les lectures
-- `financement`, `financementTaches` et `financementAbandon` : il ne recalcule rien.

-- ===================================================================================================================
-- Calculs (fonctions d'appoint des procédures)
-- ===================================================================================================================

-- Charges d'un projet qui forment son engagé, une ligne par montant : les mouvements non annulés de son budget (charge
-- réglée, charge prévue, remboursement validé) et les occurrences attendues de ses récurrences de charge non annulées,
-- depuis l'attribution de l'enveloppe, jusqu'à leur fin ou, sans fin, jusqu'à l'horizon réglé. Une occurrence déjà
-- devenue un mouvement du budget (quel que soit son statut) ne compte qu'une fois. Une charge réglée avant
-- l'attribution reste dans l'historique du projet (« avant »), hors enveloppe. Le mouvement n'a de sens qu'avec son
-- budget de projet, d'où les jointures internes.
CREATE OR REPLACE FUNCTION "FUNC_MP_financement_lignes"(profil text, jour date)
RETURNS TABLE ("budgetId" text, "taskId" text, cents bigint, paid boolean, before boolean, unbounded boolean,
               "operationId" text)
LANGUAGE sql STABLE AS $$
  WITH b AS (
    SELECT b.user_id, b.id, b.role, b."allocationCents", b."allocationDate",
           CASE WHEN "FUNC_MP_projet_en_regime"(b.role, b."allocationCents", b."allocationDate") THEN b."allocationDate" END AS depuis
    FROM "MB_budgets" b
    WHERE b.user_id = profil AND "FUNC_MB_budget_de_projet"(b.role)
  )
  SELECT o."budgetId", o."taskId",
         CASE WHEN o.direction = 'income' THEN -o."realizedAmountCents"
              WHEN "FUNC_MQ_mouvement_regle"(o.status) THEN o."realizedAmountCents"
              ELSE o."amountCents" END,
         o.direction = 'income' OR ("FUNC_MQ_mouvement_regle"(o.status)
                                    AND NOT coalesce("FUNC_MQ_date_imputation"(o."accountingDate", o."realizedDate") < b.depuis, false)),
         o.direction = 'charge' AND "FUNC_MQ_mouvement_regle"(o.status)
           AND coalesce("FUNC_MQ_date_imputation"(o."accountingDate", o."realizedDate") < b.depuis, false),
         false, o.id
  FROM "MQ_operations" o
  JOIN b ON (b.user_id, b.id) = (o.user_id, o."budgetId")
  WHERE o.status <> 'cancelled'
    AND (o.direction = 'charge'
         OR (o.direction = 'income'
             AND "FUNC_MP_mouvement_valide"(o.status, b.role, o.direction, o."accountingDate", o."realizedDate",
                                            b."allocationCents", b."allocationDate", false)))
  UNION ALL
  SELECT r."budgetId", r."taskId", r."amountCents", false, false, r."endDate" IS NULL, NULL::text
  FROM "MB_recurrences" r
  JOIN b ON (b.user_id, b.id) = (r.user_id, r."budgetId")
  CROSS JOIN LATERAL "FUNC_MB_occurrences"(r."firstDate", r.cadence, r."endDate", greatest(r."firstDate", b.depuis),
                     coalesce(r."endDate", jour + outils."FUNC_reglage_entier"('seuil.horizon.engage'))) AS d(jour)
  WHERE r.direction = 'charge' AND NOT "FUNC_MB_recurrence_annulee"(r."cancelledAt")
    AND NOT EXISTS (SELECT 1 FROM "MQ_operations" m
                    WHERE (m.user_id, m."budgetId", m."recurrenceId", m."occurrenceDate") = (r.user_id, r."budgetId", r.id, d.jour)) $$;

-- Chiffres d'un projet standard (centimes), un projet par ligne. Le projet est relié à ses charges (engagé, réglé,
-- avant l'attribution), à ses dépassements (accordés, facturés, prochaine facturation), aux parts accordées à ses
-- tâches (carte taskSharesCents) et aux demandes de part encore ouvertes : un projet sans rien de tout cela reste
-- listé avec des zéros, d'où les jointures ouvertes. Colonnes pour les gardes des commandes : ce qui dépasse le
-- plafond (parts, réglé), l'enveloppe minimale, l'enveloppe après facturation ; et pour l'abandon : l'enveloppe ramenée
-- au réglé, le besoin couvert par les dépassements gardés, ce qui revient au budget de vie ; et pour les contrôles du
-- projet : l'enveloppe non répartie, l'enveloppe à garder (réglé, parts, facturé), ce qu'un projet terminé peut rendre
-- au budget de vie, et si toutes ses tâches sont terminées.
CREATE OR REPLACE FUNCTION "FUNC_MP_financement"(profil text, jour date)
RETURNS TABLE (id text, "fundingSource" text, "fundingSourceLocked" boolean, regime boolean, "allocationCents" bigint,
               "allocationDate" date, "initialAllocationCents" bigint, "approvedOverrunCents" bigint,
               "billedOverrunCents" bigint, "ceilingCents" bigint, "sharesCents" bigint, "availableCents" bigint,
               "engagedCents" bigint, "paidCents" bigint, "remainingCents" bigint, "toPayCents" bigint,
               "uncommittedCents" bigint, "pendingRequestsCents" bigint, "paidBeforeAllocationCents" bigint,
               "unsharedChargesCents" bigint, state text, deficit boolean, "nextBillingDate" date,
               "sharesOverCeilingCents" bigint, "paidOverCeilingCents" bigint, "minAllocationForSharesCents" bigint,
               "minAllocationForPaidCents" bigint, "allocationAfterBillingCents" bigint,
               "allocationAfterAbandonCents" bigint, "abandonNeedCents" bigint, "releasedByAbandonCents" bigint,
               "gapCents" bigint, "keepCents" bigint, "giveBackCents" bigint, "allTasksDone" boolean)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  depassement constant text[] := ARRAY['montant', 'estAccorde', 'estFacture'];
  depassement_sql constant text[] := ARRAY['o."amountCents"', '"FUNC_MP_depassement_accorde"(o.status)::integer',
                                           '"FUNC_MP_depassement_facture"(o.status)::integer'];
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH b AS (
      SELECT b.id, b."allocationCents", b."allocationDate", b."fundingSource", b."taskSharesCents", b."coreProjectId",
             "FUNC_MP_projet_en_regime"(b.role, b."allocationCents", b."allocationDate") AS regime
      FROM "MB_budgets" b
      WHERE b.user_id = $1 AND "FUNC_MB_budget_de_projet"(b.role)
    ),
    -- Charges : réglé et engagé depuis l'attribution, réglé avant, charges sans tâche.
    l AS (
      SELECT l."budgetId",
             coalesce(sum(l.cents) FILTER (WHERE l.paid AND NOT l.before), 0) AS paye,
             coalesce(sum(l.cents) FILTER (WHERE NOT l.before), 0) AS engage,
             coalesce(sum(l.cents) FILTER (WHERE l.before), 0) AS avant,
             coalesce(sum(l.cents) FILTER (WHERE NOT l.before AND l."taskId" IS NULL), 0) AS hors_parts,
             coalesce(bool_or(l.paid AND NOT l.before), false) AS regle
      FROM "FUNC_MP_financement_lignes"($1, $2) l
      GROUP BY l."budgetId"
    ),
    -- Dépassements : accordés (agrégat financement.depassementsAccordes), facturés (financement.depassementsFactures),
    -- facturables au jour, prochaine date de facturation.
    d AS (
      SELECT o."budgetId",
             outils."FUNC_arrondi"(coalesce(sum(%1$s) FILTER (WHERE "FUNC_MP_depassement_accorde"(o.status)), 0), %3$s) AS accordes,
             outils."FUNC_arrondi"(coalesce(sum(%2$s), 0), %4$s) AS factures,
             coalesce(sum(o."amountCents") FILTER (WHERE "FUNC_MP_depassement_accorde"(o.status)), 0) AS accordes_bruts,
             coalesce(sum(o."amountCents") FILTER (WHERE "FUNC_MP_depassement_accorde"(o.status)
                                                      AND coalesce(o."billingDate" <= $2, true)), 0) AS facturable,
             min(o."billingDate") FILTER (WHERE "FUNC_MP_depassement_accorde"(o.status)) AS prochaine
      FROM "MP_project_overruns" o
      WHERE o.user_id = $1
      GROUP BY o."budgetId"
    ),
    -- Parts accordées aux tâches (agrégat financement.parts).
    p AS (
      SELECT b.id, outils."FUNC_arrondi"(coalesce(sum(%5$s), 0), %6$s) AS parts
      FROM b CROSS JOIN LATERAL jsonb_each_text(b."taskSharesCents") k
      GROUP BY b.id
    ),
    -- Demandes ouvertes : ce que chacune ajoute à la part déjà accordée (financement.complementDemande).
    r AS (
      SELECT x."budgetId", coalesce(sum(%7$s), 0) AS demandes
      FROM "MP_task_budget_requests" x
      JOIN b ON b.id = x."budgetId"
      WHERE x.user_id = $1 AND "FUNC_MP_demande_ouverte"(x.status)
      GROUP BY x."budgetId"
    ),
    f AS (
      SELECT b.id, b.regime, b."allocationCents" AS enveloppe_brute,
             CASE WHEN b."fundingSource" = 'patrimoine' THEN 'patrimoine' ELSE 'cycle' END AS source,
             CASE WHEN b.regime THEN b."allocationCents" END AS enveloppe,
             CASE WHEN b.regime THEN b."allocationDate" END AS attribution,
             coalesce(d.accordes, 0)::bigint AS accordes, coalesce(d.factures, 0)::bigint AS factures,
             coalesce(d.accordes_bruts, 0)::bigint AS accordes_bruts, coalesce(d.facturable, 0)::bigint AS facturable,
             d.prochaine, coalesce(p.parts, 0)::bigint AS parts, coalesce(r.demandes, 0)::bigint AS demandes,
             coalesce(l.paye, 0)::bigint AS paye, coalesce(l.engage, 0)::bigint AS engage,
             coalesce(l.avant, 0)::bigint AS avant, coalesce(l.hors_parts, 0)::bigint AS hors_parts,
             coalesce(l.regle, false) AS regle
      FROM b
      LEFT JOIN l ON l."budgetId" = b.id
      LEFT JOIN d ON d."budgetId" = b.id
      LEFT JOIN p ON p.id = b.id
      LEFT JOIN r ON r."budgetId" = b.id
    ),
    -- Tâches du projet : toutes terminées (au moins une) ?
    tt AS (
      SELECT b.id, bool_and("FUNC_MP_tache_terminee"(m.status)) AS finies
      FROM b JOIN "MP_tasks" m ON m.user_id = $1 AND m."projectId" = b."coreProjectId"
      GROUP BY b.id
    ),
    -- Plafond = enveloppe + dépassements accordés (financement.plafond) ; enveloppe ramenée au réglé si abandon
    -- (financement.enveloppeApresAbandon).
    g AS (
      SELECT f.id, f.regime, f.source, f.enveloppe, f.enveloppe_brute, f.attribution, f.accordes, f.factures,
             f.accordes_bruts, f.facturable, f.prochaine, f.parts, f.demandes, f.paye, f.engage, f.avant, f.hors_parts, f.regle,
             CASE WHEN f.regime THEN (%8$s)::bigint END AS plafond,
             CASE WHEN f.regime THEN (%9$s)::bigint END AS apres_abandon
      FROM f
    ),
    -- Abandon : besoin = réglé au-delà de l'enveloppe ramenée, couvert par les dépassements accordés gardés.
    h AS (
      SELECT g.id, g.regime, g.source, g.enveloppe, g.enveloppe_brute, g.attribution, g.accordes, g.factures,
             g.facturable, g.prochaine, g.parts, g.demandes, g.paye, g.engage, g.avant, g.hors_parts, g.regle, g.plafond,
             g.apres_abandon, greatest(0, g.paye - g.apres_abandon) AS besoin,
             CASE WHEN g.regime THEN g.plafond ELSE 0 END AS plafond_avant,
             CASE WHEN g.regime THEN g.apres_abandon + least(greatest(0, g.paye - g.apres_abandon), g.accordes_bruts) ELSE 0 END AS plafond_apres
      FROM g
    )
    SELECT h.id, h.source, h.regime AND h.regle, h.regime, h.enveloppe, h.attribution,
           CASE WHEN h.regime THEN h.enveloppe - h.factures END, h.accordes, h.factures, h.plafond, h.parts,
           CASE WHEN h.regime THEN h.plafond - h.parts END, h.engage, h.paye,
           CASE WHEN h.regime THEN h.plafond - h.paye END, h.engage - h.paye,
           CASE WHEN h.regime THEN h.plafond - h.engage END, h.demandes, h.avant, h.hors_parts,
           CASE WHEN NOT h.regime THEN 'unallocated' WHEN h.accordes > 0 THEN 'deficit'
                WHEN h.engage > h.plafond THEN 'at-risk' ELSE 'ok' END,
           h.regime AND h.accordes > 0, h.prochaine,
           CASE WHEN h.regime THEN h.parts - h.plafond END, CASE WHEN h.regime THEN h.paye - h.plafond END,
           h.parts - h.accordes, h.paye - h.accordes, h.enveloppe_brute + h.facturable,
           h.apres_abandon, CASE WHEN h.regime THEN h.besoin END, (%10$s)::bigint,
           CASE WHEN h.regime THEN h.plafond - h.parts END,
           greatest(h.paye - h.accordes, h.parts - h.accordes, h.factures, 0)::bigint,
           coalesce(h.enveloppe_brute - greatest(h.paye - h.accordes, h.parts - h.accordes, h.factures, 0), 0)::bigint,
           coalesce(tt.finies, false)
    FROM h
    LEFT JOIN tt ON tt.id = h.id
    ORDER BY h.id
  $q$,
    outils."FUNC_formule_appliquee"('financement.depassementsAccordes', depassement, depassement_sql),
    outils."FUNC_formule_appliquee"('financement.depassementsFactures', depassement, depassement_sql),
    coalesce(outils."FUNC_formule_decimales"('financement.depassementsAccordes')::text, 'NULL'),
    coalesce(outils."FUNC_formule_decimales"('financement.depassementsFactures')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('financement.parts', ARRAY['montant'], ARRAY['k.value::bigint']),
    coalesce(outils."FUNC_formule_decimales"('financement.parts')::text, 'NULL'),
    outils."FUNC_formule_arrondie"('financement.complementDemande', ARRAY['demande', 'part'],
                                   ARRAY['x."amountCents"', '(b."taskSharesCents" ->> x."taskId")::bigint']),
    outils."FUNC_formule_arrondie"('financement.plafond', ARRAY['enveloppe', 'accordes'], ARRAY['f.enveloppe', 'f.accordes']),
    outils."FUNC_formule_arrondie"('financement.enveloppeApresAbandon', ARRAY['enveloppe', 'paye', 'facture'],
                                   ARRAY['f.enveloppe', 'f.paye', 'f.factures']),
    outils."FUNC_formule_arrondie"('financement.libereParAbandon', ARRAY['plafondAvant', 'plafondApres'],
                                   ARRAY['h.plafond_avant', 'h.plafond_apres']))
  USING profil, jour;
END $$;

-- Chiffres d'une tâche dans son projet, une ligne par tâche : les tâches du projet, celles qui ont une part, une
-- charge ou une demande ouverte sur son budget. On y relie ses charges (engagé, réglé, avant l'attribution), sa part,
-- sa demande ouverte et ses heures ; une tâche sans charge reste listée, d'où les jointures ouvertes. Budget restant
-- selon le temps restant (financement.resteSelonLeTemps) ou selon le temps consommé (financement.coutDuTempsPasse), au choix
-- du projet ; colonnes des gardes : ce qu'une demande ouverte porterait au-delà du plafond ; part pas encore planifiée.
CREATE OR REPLACE FUNCTION "FUNC_MP_financement_taches"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "taskId" text, "shareCents" bigint, "engagedCents" bigint, "paidCents" bigint,
               "openCents" bigint, unbounded boolean, "paidBeforeCents" bigint, "restMode" text, "restCents" bigint,
               "spentCostCents" bigint, "timeRemainingPct" double precision, "timeRemainingCents" bigint,
               "timeConsumptionPercent" double precision, "timeConsumedCents" bigint, "workConsumptionPercent" double precision,
               "purchaseConsumptionPercent" double precision, "purchaseEquivalentHours" double precision,
               "cashRemainingCents" bigint, "remainingCents" bigint, over boolean, "unusedCents" bigint,
               "requestCents" bigint, "requestOverCeilingCents" bigint, "requestTopUpOverCeilingCents" bigint,
               "hasCharges" boolean, "hasPaidBefore" boolean, "notPlannedCents" bigint)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  heures constant text[] := ARRAY['heuresPrevues', 'heuresPassees'];
  heures_sql constant text[] := ARRAY['x.prevues', 'x.passees'];
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH b AS (
      SELECT b.id, b."coreProjectId", b."taskSharesCents", b."hourlyRateCents",
             CASE WHEN b."taskCostMode" IN ('time-left', 'time-spent') THEN b."taskCostMode" ELSE 'time-left' END AS mode
      FROM "MB_budgets" b
      WHERE b.user_id = $1 AND "FUNC_MB_budget_de_projet"(b.role)
    ),
    l AS (
      SELECT l."budgetId", l."taskId",
             coalesce(sum(l.cents) FILTER (WHERE NOT l.before), 0)::bigint AS engage,
             coalesce(sum(l.cents) FILTER (WHERE l.paid AND NOT l.before), 0)::bigint AS paye,
             coalesce(bool_or(l.unbounded) FILTER (WHERE NOT l.before), false) AS sans_fin,
             coalesce(sum(l.cents) FILTER (WHERE l.before), 0)::bigint AS avant,
             bool_or(NOT l.before) AS avec_charges, bool_or(l.before) AS avec_avant
      FROM "FUNC_MP_financement_lignes"($1, $2) l
      WHERE l."taskId" IS NOT NULL
      GROUP BY l."budgetId", l."taskId"
    ),
    q AS (
      SELECT x."budgetId", x."taskId", max(x."amountCents") AS demande
      FROM "MP_task_budget_requests" x
      WHERE x.user_id = $1 AND "FUNC_MP_demande_ouverte"(x.status)
      GROUP BY x."budgetId", x."taskId"
    ),
    -- Les tâches suivies par chaque projet.
    t AS (
      SELECT b.id AS "budgetId", mt.id AS "taskId" FROM b JOIN "MP_tasks" mt ON mt.user_id = $1 AND mt."projectId" = b."coreProjectId"
      UNION SELECT b.id, k.key FROM b CROSS JOIN LATERAL jsonb_object_keys(b."taskSharesCents") k(key)
      UNION SELECT l."budgetId", l."taskId" FROM l
      UNION SELECT q."budgetId", q."taskId" FROM q
    ),
    x AS (
      SELECT t."budgetId", t."taskId", b.mode, b."hourlyRateCents" AS taux, (b."taskSharesCents" ->> t."taskId")::bigint AS part,
             coalesce(l.engage, 0) AS engage, coalesce(l.paye, 0) AS paye, coalesce(l.sans_fin, false) AS sans_fin,
             coalesce(l.avant, 0) AS avant, coalesce(l.avec_charges, false) AS avec_charges,
             coalesce(l.avec_avant, false) AS avec_avant, m."plannedHours" AS prevues, coalesce(m."spentHours", 0) AS passees,
             "FUNC_MP_tache_terminee"(m.status) AS terminee, q.demande, f."sharesCents" AS parts, f."ceilingCents" AS plafond
      FROM t
      JOIN b ON b.id = t."budgetId"
      JOIN "FUNC_MP_financement"($1, $2) f ON f.id = t."budgetId"
      LEFT JOIN l ON (l."budgetId", l."taskId") = (t."budgetId", t."taskId")
      LEFT JOIN q ON (q."budgetId", q."taskId") = (t."budgetId", t."taskId")
      LEFT JOIN "MP_tasks" m ON (m.user_id, m.id) = ($1, t."taskId")
    ),
    y AS (
      SELECT x."budgetId", x."taskId", x.mode, x.part, x.engage, x.paye, x.sans_fin, x.avant, x.prevues, x.terminee,
             x.demande, x.parts, x.plafond, x.avec_charges, x.avec_avant,
             (%1$s)::bigint AS reste, (%2$s)::bigint AS cout_temps, (%3$s)::double precision AS temps_restant,
             (%4$s)::double precision AS temps_consomme, (%5$s)::double precision AS achats, (%6$s)::bigint AS tresorerie, (%7$s)::bigint AS inutilise
      FROM x
    )
    SELECT y."budgetId" || '|' || y."taskId", y."budgetId", y."taskId", y.part, y.engage::bigint, y.paye::bigint,
           (y.engage - y.paye)::bigint, y.sans_fin, y.avant::bigint, y.mode,
           CASE WHEN y.mode = 'time-spent' THEN y.cout_temps ELSE y.reste END, y.cout_temps, y.temps_restant, y.reste,
           y.temps_consomme, (%8$s)::bigint, y.temps_consomme, y.achats,
           CASE WHEN y.prevues > 0 AND y.part > 0 THEN y.prevues::double precision * (y.paye::double precision / y.part::double precision) END,
           y.tresorerie, y.reste, coalesce(y.reste < 0, false) OR coalesce(y.paye > y.part, false), y.inutilise,
           y.demande, y.parts - coalesce(y.part, 0) + y.demande - y.plafond,
           CASE WHEN y.demande IS NOT NULL THEN y.parts + greatest(0, y.demande - coalesce(y.part, 0)) - y.plafond END,
           y.avec_charges, y.avec_avant, (y.part - y.engage)::bigint
    FROM y
    ORDER BY 1
  $q$,
    outils."FUNC_formule_arrondie"('financement.resteSelonLeTemps', ARRAY['part'] || heures, ARRAY['x.part'] || heures_sql),
    outils."FUNC_formule_arrondie"('financement.coutDuTempsPasse', ARRAY['tauxHoraire', 'heuresPassees'], ARRAY['x.taux', 'x.passees']),
    outils."FUNC_formule_arrondie"('financement.tempsRestant', heures, heures_sql),
    outils."FUNC_formule_arrondie"('financement.tempsConsomme', heures, heures_sql),
    outils."FUNC_formule_arrondie"('financement.consommationAchats', ARRAY['paye', 'part'], ARRAY['x.paye', 'x.part']),
    outils."FUNC_formule_arrondie"('financement.tresorerieRestante', ARRAY['part', 'paye'], ARRAY['x.part', 'x.paye']),
    outils."FUNC_formule_arrondie"('financement.partInutilisee', ARRAY['terminee', 'ouvert', 'part', 'paye'],
                                   ARRAY['x.terminee::integer', 'x.engage - x.paye', 'x.part', 'x.paye']),
    outils."FUNC_formule_arrondie"('financement.valeurDuTempsConsomme', ARRAY['part', 'reste'], ARRAY['y.part', 'y.reste']))
  USING profil, jour;
END $$;

-- Abandon d'un projet, pour chacun de ses dépassements accordés (pas encore facturés), du plus ancien au plus récent :
-- il est gardé tant que le réglé dépasse l'enveloppe ramenée (le dernier gardé est réduit au besoin restant), les
-- suivants sont annulés. Le dépassement n'a de sens qu'avec les chiffres de son projet, d'où la jointure interne.
CREATE OR REPLACE FUNCTION "FUNC_MP_financement_abandon"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, kept boolean, trimmed boolean, cancelled boolean, "keptCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT z.id, z."budgetId", z.reste > 0, z.reste > 0 AND z.montant > z.reste, z.reste <= 0,
         CASE WHEN z.reste > 0 THEN least(z.montant, z.reste) ELSE 0 END::bigint
  FROM (
    SELECT o.id, o."budgetId", o."amountCents" AS montant,
           f."abandonNeedCents" - coalesce(sum(o."amountCents") OVER (
             PARTITION BY o."budgetId" ORDER BY coalesce(o."decidedAt", o."requestedAt") NULLS FIRST, o."createdAt"
             ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS reste,
           row_number() OVER (PARTITION BY o."budgetId" ORDER BY coalesce(o."decidedAt", o."requestedAt") NULLS FIRST, o."createdAt") AS rang
    FROM "MP_project_overruns" o
    JOIN "FUNC_MP_financement"(profil, jour) f ON f.id = o."budgetId" AND f.regime
    WHERE o.user_id = profil AND "FUNC_MP_depassement_accorde"(o.status)
  ) z
  ORDER BY z."budgetId", z.rang $$;


-- Règlements validés d'un projet, un par mouvement : chaque charge réglée sur l'enveloppe (depuis l'attribution), avec
-- ce qu'elle pèse sur sa tâche et sur son projet. Sert aux gardes d'un règlement, lues juste après son écriture dans le
-- brouillon : réglé de la tâche avec et sans ce règlement, part nécessaire, dépassement de la part et de l'accord
-- (financement.depassementDeLAccord), réglé du projet avec et sans ce règlement et dépassement du plafond. Le règlement n'a
-- de sens qu'avec les chiffres de son projet en régime et son mouvement de charge, d'où les jointures internes.
CREATE OR REPLACE FUNCTION "FUNC_MP_financement_reglements"(profil text, jour date)
RETURNS TABLE (id text, "budgetId" text, "taskId" text, "amountCents" bigint, "taskPaidCents" bigint,
               "taskPaidOthersCents" bigint, "neededShareCents" bigint, "shareCents" bigint, "overShareCents" bigint,
               "grantOverrunCents" bigint, "availableCents" bigint, "projectPaidCents" bigint,
               "projectPaidOthersCents" bigint, "ceilingCents" bigint, "overCeilingCents" bigint)
LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH l AS (
      SELECT l."operationId", l."budgetId", l."taskId", l.cents,
             sum(l.cents) OVER (PARTITION BY l."budgetId", l."taskId") AS tache
      FROM "FUNC_MP_financement_lignes"($1, $2) l
      WHERE l.paid AND NOT l.before AND l."operationId" IS NOT NULL
    ),
    x AS (
      SELECT l."operationId" AS id, l."budgetId", l."taskId", l.cents AS montant, l.tache::bigint AS tache,
             (b."taskSharesCents" ->> l."taskId")::bigint AS part, f."availableCents" AS disponible,
             f."paidCents" AS paye, f."ceilingCents" AS plafond
      FROM l
      JOIN "MQ_operations" o ON (o.user_id, o.id) = ($1, l."operationId") AND o.direction = 'charge'
      JOIN "MB_budgets" b ON (b.user_id, b.id) = ($1, l."budgetId")
      JOIN "FUNC_MP_financement"($1, $2) f ON f.id = l."budgetId" AND f.regime
    )
    SELECT x.id, x."budgetId", x."taskId", x.montant, x.tache, (x.tache - x.montant)::bigint,
           greatest(x.montant, x.tache)::bigint, x.part, (x.tache - x.part)::bigint, (%1$s)::bigint, x.disponible,
           x.paye, (x.paye - x.montant)::bigint, x.plafond, (x.paye - x.plafond)::bigint
    FROM x
    ORDER BY x.id
  $q$,
    outils."FUNC_formule_arrondie"('financement.depassementDeLAccord', ARRAY['besoin', 'part', 'disponible'],
                                   ARRAY['x.tache', 'x.part', 'x.disponible']))
  USING profil, jour;
END $$;

-- ===================================================================================================================
-- Procédures (mécanisme commun, voir 08-procedures.sql)
-- ===================================================================================================================

-- Entrées communes du financement : tout ce qui change ses chiffres, une ligne par objet lu (sorte, identifiant,
-- valeurs), dans un ordre fixe — budgets de projet, leurs mouvements, récurrences, dépassements, demandes, tâches —,
-- puis les formules en vigueur et le réglage d'horizon.
CREATE OR REPLACE FUNCTION "FUNC_MP_financement_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$
  WITH b AS (SELECT b.id, b."coreProjectId",
                    row(b.role, b."allocationCents", b."allocationDate", b."fundingSource", b."taskSharesCents",
                        b."hourlyRateCents", b."taskCostMode", b."coreProjectId")::text AS valeurs
             FROM "MB_budgets" b WHERE b.user_id = profil AND "FUNC_MB_budget_de_projet"(b.role))
  SELECT x.sorte, x.id, x.valeurs FROM (
    SELECT 'budget' AS sorte, b.id, b.valeurs FROM b
    UNION ALL
    SELECT 'mouvement', o.id, row(o."budgetId", o."taskId", o.status, o.direction, o."amountCents", o."realizedAmountCents",
                                  o."accountingDate", o."realizedDate", o."recurrenceId", o."occurrenceDate")::text
    FROM "MQ_operations" o JOIN b ON b.id = o."budgetId" WHERE o.user_id = profil
    UNION ALL
    SELECT 'recurrence', r.id, row(r."budgetId", r."taskId", r.direction, r."amountCents", r.cadence, r."firstDate",
                                   r."endDate", r."cancelledAt")::text
    FROM "MB_recurrences" r JOIN b ON b.id = r."budgetId" WHERE r.user_id = profil
    UNION ALL
    SELECT 'depassement', o.id, row(o."budgetId", o.status, o."amountCents", o."billingDate", o."decidedAt",
                                    o."requestedAt", o."createdAt")::text
    FROM "MP_project_overruns" o WHERE o.user_id = profil
    UNION ALL
    SELECT 'demande', x.id, row(x."budgetId", x."taskId", x.status, x."amountCents")::text
    FROM "MP_task_budget_requests" x WHERE x.user_id = profil
    UNION ALL
    SELECT 'tache', t.id, row(t."projectId", t.status, t."plannedHours", t."spentHours")::text
    FROM "MP_tasks" t WHERE t.user_id = profil
    UNION ALL
    SELECT 'formule', k.cle, outils."FUNC_formule_sql"(k.cle)
    FROM unnest(ARRAY['financement.depassementsAccordes', 'financement.depassementsFactures', 'financement.parts',
                      'financement.complementDemande', 'financement.plafond', 'financement.enveloppeApresAbandon',
                      'financement.libereParAbandon', 'financement.resteSelonLeTemps', 'financement.coutDuTempsPasse',
                      'financement.tempsRestant', 'financement.tempsConsomme', 'financement.consommationAchats',
                      'financement.tresorerieRestante', 'financement.partInutilisee', 'financement.valeurDuTempsConsomme',
                      'financement.depassementDeLAccord']) AS k(cle)
    UNION ALL
    SELECT 'reglage', 'seuil.horizon.engage', outils."FUNC_reglage_entier"('seuil.horizon.engage')::text
  ) x
  ORDER BY x.sorte, x.id $$;

CREATE OR REPLACE FUNCTION "FUNC_MP_financement_taches_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_entrees"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_MP_financement_abandon_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_entrees"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_MP_financement_reglements_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_entrees"(profil) e $$;

-- Tables des entrées enregistrées (même forme pour les quatre procédures).
CREATE TABLE IF NOT EXISTS "MP_ent_financement" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "MP_ent_financement_taches" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "MP_ent_financement_abandon" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "MP_ent_financement_reglements" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));

-- Résultats enregistrés : mêmes colonnes que les fonctions de calcul.
CREATE TABLE IF NOT EXISTS "MP_res_financement" (
  user_id text NOT NULL, id text NOT NULL, "fundingSource" text, "fundingSourceLocked" boolean, regime boolean,
  "allocationCents" bigint, "allocationDate" date, "initialAllocationCents" bigint, "approvedOverrunCents" bigint,
  "billedOverrunCents" bigint, "ceilingCents" bigint, "sharesCents" bigint, "availableCents" bigint,
  "engagedCents" bigint, "paidCents" bigint, "remainingCents" bigint, "toPayCents" bigint,
  "uncommittedCents" bigint, "pendingRequestsCents" bigint, "paidBeforeAllocationCents" bigint,
  "unsharedChargesCents" bigint, state text, deficit boolean, "nextBillingDate" date,
  "sharesOverCeilingCents" bigint, "paidOverCeilingCents" bigint, "minAllocationForSharesCents" bigint,
  "minAllocationForPaidCents" bigint, "allocationAfterBillingCents" bigint, "allocationAfterAbandonCents" bigint,
  "abandonNeedCents" bigint, "releasedByAbandonCents" bigint, "gapCents" bigint, "keepCents" bigint,
  "giveBackCents" bigint, "allTasksDone" boolean,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "MP_res_financement_taches" (
  user_id text NOT NULL, id text NOT NULL, "budgetId" text, "taskId" text, "shareCents" bigint,
  "engagedCents" bigint, "paidCents" bigint, "openCents" bigint, unbounded boolean, "paidBeforeCents" bigint,
  "restMode" text, "restCents" bigint, "spentCostCents" bigint, "timeRemainingPct" double precision,
  "timeRemainingCents" bigint, "timeConsumptionPercent" double precision, "timeConsumedCents" bigint,
  "workConsumptionPercent" double precision, "purchaseConsumptionPercent" double precision,
  "purchaseEquivalentHours" double precision, "cashRemainingCents" bigint, "remainingCents" bigint, over boolean,
  "unusedCents" bigint, "requestCents" bigint, "requestOverCeilingCents" bigint,
  "requestTopUpOverCeilingCents" bigint, "hasCharges" boolean, "hasPaidBefore" boolean, "notPlannedCents" bigint,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "MP_res_financement_abandon" (
  user_id text NOT NULL, id text NOT NULL, "budgetId" text, kept boolean, trimmed boolean, cancelled boolean,
  "keptCents" bigint,
  PRIMARY KEY (user_id, id));
CREATE TABLE IF NOT EXISTS "MP_res_financement_reglements" (
  user_id text NOT NULL, id text NOT NULL, "budgetId" text, "taskId" text, "amountCents" bigint,
  "taskPaidCents" bigint, "taskPaidOthersCents" bigint, "neededShareCents" bigint, "shareCents" bigint,
  "overShareCents" bigint, "grantOverrunCents" bigint, "availableCents" bigint, "projectPaidCents" bigint,
  "projectPaidOthersCents" bigint, "ceilingCents" bigint, "overCeilingCents" bigint,
  PRIMARY KEY (user_id, id));

-- Chiffres des projets d'un profil au jour donné (calcul : "FUNC_MP_financement").
CREATE OR REPLACE PROCEDURE "PROC_MP_financement"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MP_financement';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `financement` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('financement', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MP_financement_entrees"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MP_ent_financement" WHERE user_id = profil;
      INSERT INTO "MP_ent_financement" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."fundingSource", r."fundingSourceLocked", r.regime, r."allocationCents", r."allocationDate",
        r."initialAllocationCents", r."approvedOverrunCents", r."billedOverrunCents", r."ceilingCents",
        r."sharesCents", r."availableCents", r."engagedCents", r."paidCents", r."remainingCents",
        r."toPayCents", r."uncommittedCents", r."pendingRequestsCents", r."paidBeforeAllocationCents",
        r."unsharedChargesCents", r.state, r.deficit, r."nextBillingDate", r."sharesOverCeilingCents",
        r."paidOverCeilingCents", r."minAllocationForSharesCents", r."minAllocationForPaidCents",
        r."allocationAfterBillingCents", r."allocationAfterAbandonCents", r."abandonNeedCents",
        r."releasedByAbandonCents", r."gapCents", r."keepCents", r."giveBackCents", r."allTasksDone"
        FROM "MP_res_financement" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."fundingSource", f."fundingSourceLocked", f.regime, f."allocationCents", f."allocationDate",
        f."initialAllocationCents", f."approvedOverrunCents", f."billedOverrunCents", f."ceilingCents",
        f."sharesCents", f."availableCents", f."engagedCents", f."paidCents", f."remainingCents",
        f."toPayCents", f."uncommittedCents", f."pendingRequestsCents", f."paidBeforeAllocationCents",
        f."unsharedChargesCents", f.state, f.deficit, f."nextBillingDate", f."sharesOverCeilingCents",
        f."paidOverCeilingCents", f."minAllocationForSharesCents", f."minAllocationForPaidCents",
        f."allocationAfterBillingCents", f."allocationAfterAbandonCents", f."abandonNeedCents",
        f."releasedByAbandonCents", f."gapCents", f."keepCents", f."giveBackCents", f."allTasksDone"
        FROM "FUNC_MP_financement"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MP_ent_financement" WHERE user_id = profil;
    INSERT INTO "MP_ent_financement" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_entrees"(profil) e;
    DELETE FROM "MP_res_financement" WHERE user_id = profil;
    INSERT INTO "MP_res_financement" (user_id, id, "fundingSource", "fundingSourceLocked", regime, "allocationCents", "allocationDate",
      "initialAllocationCents", "approvedOverrunCents", "billedOverrunCents", "ceilingCents", "sharesCents",
      "availableCents", "engagedCents", "paidCents", "remainingCents", "toPayCents", "uncommittedCents",
      "pendingRequestsCents", "paidBeforeAllocationCents", "unsharedChargesCents", state, deficit,
      "nextBillingDate", "sharesOverCeilingCents", "paidOverCeilingCents", "minAllocationForSharesCents",
      "minAllocationForPaidCents", "allocationAfterBillingCents", "allocationAfterAbandonCents",
      "abandonNeedCents", "releasedByAbandonCents", "gapCents", "keepCents", "giveBackCents", "allTasksDone")
    SELECT profil, f.id, f."fundingSource", f."fundingSourceLocked", f.regime, f."allocationCents", f."allocationDate",
      f."initialAllocationCents", f."approvedOverrunCents", f."billedOverrunCents", f."ceilingCents",
      f."sharesCents", f."availableCents", f."engagedCents", f."paidCents", f."remainingCents", f."toPayCents",
      f."uncommittedCents", f."pendingRequestsCents", f."paidBeforeAllocationCents", f."unsharedChargesCents",
      f.state, f.deficit, f."nextBillingDate", f."sharesOverCeilingCents", f."paidOverCeilingCents",
      f."minAllocationForSharesCents", f."minAllocationForPaidCents", f."allocationAfterBillingCents",
      f."allocationAfterAbandonCents", f."abandonNeedCents", f."releasedByAbandonCents", f."gapCents",
      f."keepCents", f."giveBackCents", f."allTasksDone"
    FROM "FUNC_MP_financement"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."fundingSource", r."fundingSourceLocked", r.regime, r."allocationCents", r."allocationDate",
    r."initialAllocationCents", r."approvedOverrunCents", r."billedOverrunCents", r."ceilingCents",
    r."sharesCents", r."availableCents", r."engagedCents", r."paidCents", r."remainingCents", r."toPayCents",
    r."uncommittedCents", r."pendingRequestsCents", r."paidBeforeAllocationCents", r."unsharedChargesCents",
    r.state, r.deficit, r."nextBillingDate", r."sharesOverCeilingCents", r."paidOverCeilingCents",
    r."minAllocationForSharesCents", r."minAllocationForPaidCents", r."allocationAfterBillingCents",
    r."allocationAfterAbandonCents", r."abandonNeedCents", r."releasedByAbandonCents", r."gapCents",
    r."keepCents", r."giveBackCents", r."allTasksDone"
    FROM "MP_res_financement" r WHERE r.user_id = profil;
END $$;

-- Chiffres des tâches des projets d'un profil au jour donné (calcul : "FUNC_MP_financement_taches").
CREATE OR REPLACE PROCEDURE "PROC_MP_financement_taches"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MP_financement_taches';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `financement` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('financement', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MP_financement_entrees"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MP_ent_financement_taches" WHERE user_id = profil;
      INSERT INTO "MP_ent_financement_taches" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_taches_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_taches_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."budgetId", r."taskId", r."shareCents", r."engagedCents", r."paidCents", r."openCents",
        r.unbounded, r."paidBeforeCents", r."restMode", r."restCents", r."spentCostCents",
        r."timeRemainingPct", r."timeRemainingCents", r."timeConsumptionPercent", r."timeConsumedCents",
        r."workConsumptionPercent", r."purchaseConsumptionPercent", r."purchaseEquivalentHours",
        r."cashRemainingCents", r."remainingCents", r.over, r."unusedCents", r."requestCents",
        r."requestOverCeilingCents", r."requestTopUpOverCeilingCents", r."hasCharges", r."hasPaidBefore",
        r."notPlannedCents"
        FROM "MP_res_financement_taches" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."budgetId", f."taskId", f."shareCents", f."engagedCents", f."paidCents", f."openCents",
        f.unbounded, f."paidBeforeCents", f."restMode", f."restCents", f."spentCostCents",
        f."timeRemainingPct", f."timeRemainingCents", f."timeConsumptionPercent", f."timeConsumedCents",
        f."workConsumptionPercent", f."purchaseConsumptionPercent", f."purchaseEquivalentHours",
        f."cashRemainingCents", f."remainingCents", f.over, f."unusedCents", f."requestCents",
        f."requestOverCeilingCents", f."requestTopUpOverCeilingCents", f."hasCharges", f."hasPaidBefore",
        f."notPlannedCents"
        FROM "FUNC_MP_financement_taches"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MP_ent_financement_taches" WHERE user_id = profil;
    INSERT INTO "MP_ent_financement_taches" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_taches_entrees"(profil) e;
    DELETE FROM "MP_res_financement_taches" WHERE user_id = profil;
    INSERT INTO "MP_res_financement_taches" (user_id, id, "budgetId", "taskId", "shareCents", "engagedCents", "paidCents", "openCents", unbounded,
      "paidBeforeCents", "restMode", "restCents", "spentCostCents", "timeRemainingPct", "timeRemainingCents",
      "timeConsumptionPercent", "timeConsumedCents", "workConsumptionPercent", "purchaseConsumptionPercent",
      "purchaseEquivalentHours", "cashRemainingCents", "remainingCents", over, "unusedCents", "requestCents",
      "requestOverCeilingCents", "requestTopUpOverCeilingCents", "hasCharges", "hasPaidBefore",
      "notPlannedCents")
    SELECT profil, f.id, f."budgetId", f."taskId", f."shareCents", f."engagedCents", f."paidCents", f."openCents",
      f.unbounded, f."paidBeforeCents", f."restMode", f."restCents", f."spentCostCents", f."timeRemainingPct",
      f."timeRemainingCents", f."timeConsumptionPercent", f."timeConsumedCents", f."workConsumptionPercent",
      f."purchaseConsumptionPercent", f."purchaseEquivalentHours", f."cashRemainingCents", f."remainingCents",
      f.over, f."unusedCents", f."requestCents", f."requestOverCeilingCents", f."requestTopUpOverCeilingCents",
      f."hasCharges", f."hasPaidBefore", f."notPlannedCents"
    FROM "FUNC_MP_financement_taches"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."budgetId", r."taskId", r."shareCents", r."engagedCents", r."paidCents", r."openCents",
    r.unbounded, r."paidBeforeCents", r."restMode", r."restCents", r."spentCostCents", r."timeRemainingPct",
    r."timeRemainingCents", r."timeConsumptionPercent", r."timeConsumedCents", r."workConsumptionPercent",
    r."purchaseConsumptionPercent", r."purchaseEquivalentHours", r."cashRemainingCents", r."remainingCents",
    r.over, r."unusedCents", r."requestCents", r."requestOverCeilingCents", r."requestTopUpOverCeilingCents",
    r."hasCharges", r."hasPaidBefore", r."notPlannedCents"
    FROM "MP_res_financement_taches" r WHERE r.user_id = profil;
END $$;

-- Sort des dépassements accordés si chaque projet d'un profil était abandonné (calcul : "FUNC_MP_financement_abandon").
CREATE OR REPLACE PROCEDURE "PROC_MP_financement_abandon"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MP_financement_abandon';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `financement` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('financement', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MP_financement_entrees"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MP_ent_financement_abandon" WHERE user_id = profil;
      INSERT INTO "MP_ent_financement_abandon" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_abandon_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_abandon_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."budgetId", r.kept, r.trimmed, r.cancelled, r."keptCents"
        FROM "MP_res_financement_abandon" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."budgetId", f.kept, f.trimmed, f.cancelled, f."keptCents"
        FROM "FUNC_MP_financement_abandon"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MP_ent_financement_abandon" WHERE user_id = profil;
    INSERT INTO "MP_ent_financement_abandon" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_abandon_entrees"(profil) e;
    DELETE FROM "MP_res_financement_abandon" WHERE user_id = profil;
    INSERT INTO "MP_res_financement_abandon" (user_id, id, "budgetId", kept, trimmed, cancelled, "keptCents")
    SELECT profil, f.id, f."budgetId", f.kept, f.trimmed, f.cancelled, f."keptCents"
    FROM "FUNC_MP_financement_abandon"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."budgetId", r.kept, r.trimmed, r.cancelled, r."keptCents"
    FROM "MP_res_financement_abandon" r WHERE r.user_id = profil;
END $$;

-- Règlements validés des projets d'un profil au jour donné, pour les gardes d'un règlement (calcul : "FUNC_MP_financement_reglements").
CREATE OR REPLACE PROCEDURE "PROC_MP_financement_reglements"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_MP_financement_reglements';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  -- Partie 1 : récupération des données d'entrée (agrégat commun de la famille `financement` mémoïsé en transaction).
  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('financement', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_MP_financement_entrees"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "MP_ent_financement_reglements" WHERE user_id = profil;
      INSERT INTO "MP_ent_financement_reglements" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_reglements_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_reglements_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  -- Partie 2 : traitement. Entrées identiques à celles du résultat enregistré : on rend la table de résultats.
  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."budgetId", r."taskId", r."amountCents", r."taskPaidCents", r."taskPaidOthersCents",
        r."neededShareCents", r."shareCents", r."overShareCents", r."grantOverrunCents", r."availableCents",
        r."projectPaidCents", r."projectPaidOthersCents", r."ceilingCents", r."overCeilingCents"
        FROM "MP_res_financement_reglements" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."budgetId", f."taskId", f."amountCents", f."taskPaidCents", f."taskPaidOthersCents",
        f."neededShareCents", f."shareCents", f."overShareCents", f."grantOverrunCents", f."availableCents",
        f."projectPaidCents", f."projectPaidOthersCents", f."ceilingCents", f."overCeilingCents"
        FROM "FUNC_MP_financement_reglements"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  -- Mode 'enregistrer' : entrées et résultat enregistrés ensemble, avec l'empreinte des entrées qui l'ont produit.
  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "MP_ent_financement_reglements" WHERE user_id = profil;
    INSERT INTO "MP_ent_financement_reglements" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_MP_financement_reglements_entrees"(profil) e;
    DELETE FROM "MP_res_financement_reglements" WHERE user_id = profil;
    INSERT INTO "MP_res_financement_reglements" (user_id, id, "budgetId", "taskId", "amountCents", "taskPaidCents", "taskPaidOthersCents", "neededShareCents",
      "shareCents", "overShareCents", "grantOverrunCents", "availableCents", "projectPaidCents",
      "projectPaidOthersCents", "ceilingCents", "overCeilingCents")
    SELECT profil, f.id, f."budgetId", f."taskId", f."amountCents", f."taskPaidCents", f."taskPaidOthersCents",
      f."neededShareCents", f."shareCents", f."overShareCents", f."grantOverrunCents", f."availableCents",
      f."projectPaidCents", f."projectPaidOthersCents", f."ceilingCents", f."overCeilingCents"
    FROM "FUNC_MP_financement_reglements"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."budgetId", r."taskId", r."amountCents", r."taskPaidCents", r."taskPaidOthersCents",
    r."neededShareCents", r."shareCents", r."overShareCents", r."grantOverrunCents", r."availableCents",
    r."projectPaidCents", r."projectPaidOthersCents", r."ceilingCents", r."overCeilingCents"
    FROM "MP_res_financement_reglements" r WHERE r.user_id = profil;
END $$;

-- Lot complet de la section Projets : chaque procédure de la section, dans le mode demandé.
CREATE OR REPLACE PROCEDURE "PROC_MP_lot"(profil text, jour date, mode text)
LANGUAGE plpgsql AS $$
DECLARE
  r refcursor; i text; e text;
  fige_avant constant text := outils."FUNC_figer_entrees"();
BEGIN
  CALL "PROC_MP_financement"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MP_financement_taches"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MP_financement_abandon"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MP_financement_reglements"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MP_vie_synthese"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MP_vie_financement"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_MP_reglements_cycles"(profil, jour, mode, r, i, e); CLOSE r;
  PERFORM set_config('rjs.entrees_figees', fige_avant, true);
END $$;
