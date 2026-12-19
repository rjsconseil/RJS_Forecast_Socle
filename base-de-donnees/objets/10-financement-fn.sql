-- Moteur SQL générique de la zone Financement (FN_) : calculs d'enveloppes, ventilations des sous-éléments,
-- plan d'abandon et gardes de règlement, bâtis sur les tables normalisées FN_* (zéro jsonb_each).
-- Séparation stricte des responsabilités :
--   1. Deux adaptateurs canoniques d'entrée par `targetType` (`FUNC_FN_flux_enveloppes`, `FUNC_FN_ventilations_enveloppes`)
--      traduise chaque domaine consommateur (aujourd'hui `coreProject` → `MP_core_projects` / `MP_tasks`) en format
--      canonique FN_. Tout futur objet éligible aux enveloppes se branche en ajoutant une branche UNION ALL ici.
--   2. Tout le moteur de calcul FN_ (`FUNC_FN_enveloppes`, `FUNC_FN_ventilations`, `FUNC_FN_abandon`, `FUNC_FN_reglements`)
--      travaille uniquement sur `FN_*`, les deux adaptateurs canoniques et les formules réglables `financement.*`.
-- Quatre procédures au mécanisme commun (08-procedures.sql) + lot complet `PROC_FN_lot`.

-- ===================================================================================================================
-- 1. Adaptateurs canoniques d'entrée par targetType (extensibles par UNION ALL)
-- ===================================================================================================================

-- Flux (charges, remboursements, occurrences récurrentes) imputés aux enveloppes du profil.
CREATE OR REPLACE FUNCTION "FUNC_FN_flux_enveloppes"(profil text, jour date)
RETURNS TABLE ("envelopeId" text, "requesterType" text, "requesterId" text, cents bigint, paid boolean,
               before boolean, unbounded boolean, "operationId" text, is_charge boolean)
LANGUAGE sql STABLE AS $$
  -- Spécialisation targetType = 'coreProject' (Projets de la vie : MP_core_projects → MB_budgets → MQ_operations / MB_recurrences).
  WITH cibles AS (
    SELECT e.user_id, e.id AS envelope_id, b.id AS budget_id,
           "FUNC_FN_enveloppe_en_regime"(e."amountCents", e."allocationDate") AS regime,
           e."amountCents" AS montant,
           e."allocationDate" AS attribution,
           CASE WHEN "FUNC_FN_enveloppe_en_regime"(e."amountCents", e."allocationDate") THEN e."allocationDate" END AS depuis
    FROM "FN_envelopes" e
    JOIN "MP_core_projects" p ON (p.user_id, p."envelopeId") = (e.user_id, e.id)
    JOIN "MB_budgets" b ON (b.user_id, b."coreProjectId") = (p.user_id, p.id) AND "FUNC_MB_budget_de_projet"(b.role)
    WHERE e.user_id = profil AND e."targetType" = 'coreProject'
  )
  SELECT c.envelope_id,
         CASE WHEN o."taskId" IS NOT NULL THEN 'task' END,
         o."taskId",
         CASE WHEN o.direction = 'income' THEN -o."realizedAmountCents"
              WHEN "FUNC_MQ_mouvement_regle"(o.status) THEN o."realizedAmountCents"
              ELSE o."amountCents" END,
         o.direction = 'income' OR ("FUNC_MQ_mouvement_regle"(o.status)
                                    AND NOT coalesce("FUNC_MQ_date_imputation"(o."accountingDate", o."realizedDate") < c.depuis, false)),
         o.direction = 'charge' AND "FUNC_MQ_mouvement_regle"(o.status)
           AND coalesce("FUNC_MQ_date_imputation"(o."accountingDate", o."realizedDate") < c.depuis, false),
         false,
         o.id,
         o.direction = 'charge'
  FROM "MQ_operations" o
  JOIN cibles c ON (c.user_id, c.budget_id) = (o.user_id, o."budgetId")
  WHERE o.status <> 'cancelled'
    AND (o.direction = 'charge'
         OR (o.direction = 'income'
             AND "FUNC_MQ_mouvement_regle"(o.status)
             AND c.regime
             AND coalesce("FUNC_MQ_date_imputation"(o."accountingDate", o."realizedDate") >= c.attribution, false)))
  UNION ALL
  SELECT c.envelope_id,
         CASE WHEN r."taskId" IS NOT NULL THEN 'task' END,
         r."taskId",
         r."amountCents",
         false,
         false,
         r."endDate" IS NULL,
         NULL::text,
         true
  FROM "MB_recurrences" r
  JOIN cibles c ON (c.user_id, c.budget_id) = (r.user_id, r."budgetId")
  CROSS JOIN LATERAL "FUNC_MB_occurrences"(r."firstDate", r.cadence, r."endDate", greatest(r."firstDate", c.depuis),
                     coalesce(r."endDate", jour + outils."FUNC_reglage_entier"('seuil.horizon.engage'))) AS d(jour)
  WHERE r.direction = 'charge' AND NOT "FUNC_MB_recurrence_annulee"(r."cancelledAt")
    AND NOT EXISTS (SELECT 1 FROM "MQ_operations" m
                    WHERE (m.user_id, m."budgetId", m."recurrenceId", m."occurrenceDate") = (r.user_id, r."budgetId", r.id, d.jour)) $$;

-- Sous-éléments ventilés rattachés aux enveloppes du profil (zéro jsonb_each : lecture relationnelle directe).
CREATE OR REPLACE FUNCTION "FUNC_FN_ventilations_enveloppes"(profil text)
RETURNS TABLE ("envelopeId" text, "requesterType" text, "requesterId" text, "shareCents" bigint,
               "plannedHours" numeric, "spentHours" numeric, done boolean,
               "budgetGaugeCents" bigint, "effectiveSpentCents" bigint)
LANGUAGE sql STABLE AS $$
  -- Spécialisation targetType = 'coreProject' (MP_core_projects → MP_tasks).
  SELECT e.id, 'task'::text, t.id, t."allocatedShareCents",
         t."plannedHours", coalesce(t."spentHours", 0), "FUNC_MP_tache_terminee"(t.status),
         t."budgetGaugeCents", t."effectiveSpentCents"
  FROM "FN_envelopes" e
  JOIN "MP_core_projects" p ON (p.user_id, p."envelopeId") = (e.user_id, e.id)
  JOIN "MP_tasks" t ON (t.user_id, t."projectId") = (p.user_id, p.id)
  WHERE e.user_id = profil AND e."targetType" = 'coreProject' $$;

-- ===================================================================================================================
-- 2. Moteur générique FN_ (100 % sur FN_*, les deux adaptateurs canoniques et les formules financement.*)
-- ===================================================================================================================

-- Chiffres d'une enveloppe (centimes), une ligne par enveloppe FN_envelopes.
CREATE OR REPLACE FUNCTION "FUNC_FN_enveloppes"(profil text, jour date)
RETURNS TABLE (id text, "targetType" text, "funderType" text, "funderId" text,
               "fundingSource" text, "fundingSourceLocked" boolean, regime boolean, "allocationCents" bigint,
               "allocationDate" date, "initialAllocationCents" bigint, "approvedOverrunCents" bigint,
               "billedOverrunCents" bigint, "ceilingCents" bigint, "sharesCents" bigint, "availableCents" bigint,
               "engagedCents" bigint, "paidCents" bigint, "remainingCents" bigint, "toPayCents" bigint,
               "uncommittedCents" bigint, "pendingRequestsCents" bigint, "paidBeforeAllocationCents" bigint,
               "unsharedChargesCents" bigint, state text, deficit boolean, "nextBillingDate" date,
               "sharesOverCeilingCents" bigint, "paidOverCeilingCents" bigint, "minAllocationForSharesCents" bigint,
               "minAllocationForPaidCents" bigint, "allocationAfterBillingCents" bigint,
               "allocationAfterAbandonCents" bigint, "abandonNeedCents" bigint, "releasedByAbandonCents" bigint,
               "gapCents" bigint, "keepCents" bigint, "giveBackCents" bigint,
               "allSubItemsDone" boolean, "returnsCount" integer)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  depassement constant text[] := ARRAY['montant', 'estAccorde', 'estFacture'];
  depassement_sql constant text[] := ARRAY['o."amountCents"', '"FUNC_FN_depassement_accorde"(o.status)::integer',
                                           '"FUNC_FN_depassement_facture"(o.status)::integer'];
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH e AS (
      SELECT e.id, e."targetType", e."funderType", e."funderId",
             e."amountCents", e."allocationDate", e."fundingSource",
             "FUNC_FN_enveloppe_en_regime"(e."amountCents", e."allocationDate") AS regime
      FROM "FN_envelopes" e
      WHERE e.user_id = $1
    ),
    l AS (
      SELECT l."envelopeId",
             coalesce(sum(l.cents) FILTER (WHERE l.paid AND NOT l.before), 0) AS paye,
             coalesce(sum(l.cents) FILTER (WHERE NOT l.before), 0) AS engage,
             coalesce(sum(l.cents) FILTER (WHERE l.before), 0) AS avant,
             coalesce(sum(l.cents) FILTER (WHERE NOT l.before AND l."requesterId" IS NULL), 0) AS hors_parts,
             coalesce(bool_or(l.paid AND NOT l.before), false) AS regle
      FROM "FUNC_FN_flux_enveloppes"($1, $2) l
      GROUP BY l."envelopeId"
    ),
    d AS (
      SELECT o."envelopeId",
             outils."FUNC_arrondi"(coalesce(sum(%1$s) FILTER (WHERE "FUNC_FN_depassement_accorde"(o.status)), 0), %3$s) AS accordes,
             outils."FUNC_arrondi"(coalesce(sum(%2$s), 0), %4$s) AS factures,
             coalesce(sum(o."amountCents") FILTER (WHERE "FUNC_FN_depassement_accorde"(o.status)), 0) AS accordes_bruts,
             coalesce(sum(o."amountCents") FILTER (WHERE "FUNC_FN_depassement_accorde"(o.status)
                                                      AND coalesce(o."billingDate" <= $2, true)), 0) AS facturable,
             min(o."billingDate") FILTER (WHERE "FUNC_FN_depassement_accorde"(o.status)) AS prochaine
      FROM "FN_envelope_overruns" o
      WHERE o.user_id = $1
      GROUP BY o."envelopeId"
    ),
    v AS (
      SELECT v."envelopeId", v."requesterType", v."requesterId", v."shareCents", v.done
      FROM "FUNC_FN_ventilations_enveloppes"($1) v
    ),
    p AS (
      SELECT v."envelopeId", outils."FUNC_arrondi"(coalesce(sum(%5$s), 0), %6$s) AS parts
      FROM v
      WHERE v."shareCents" IS NOT NULL
      GROUP BY v."envelopeId"
    ),
    r AS (
      SELECT x."envelopeId", coalesce(sum(%7$s), 0) AS demandes
      FROM "FN_envelope_requests" x
      LEFT JOIN v ON (v."envelopeId", v."requesterType", v."requesterId") = (x."envelopeId", x."requesterType", x."requesterId")
      WHERE x.user_id = $1 AND "FUNC_FN_demande_ouverte"(x.status)
      GROUP BY x."envelopeId"
    ),
    ret AS (
      SELECT rt."envelopeId", count(*)::integer AS nb_retours
      FROM "FN_envelope_returns" rt
      WHERE rt.user_id = $1 AND rt."cancelledAt" IS NULL
      GROUP BY rt."envelopeId"
    ),
    tt AS (
      SELECT v."envelopeId", bool_and(v.done) AS finies
      FROM v
      GROUP BY v."envelopeId"
    ),
    f AS (
      SELECT e.id, e."targetType", e."funderType", e."funderId", e.regime, e."amountCents" AS enveloppe_brute,
             CASE WHEN e."fundingSource" = 'patrimoine' THEN 'patrimoine' ELSE 'cycle' END AS source,
             CASE WHEN e.regime THEN e."amountCents" END AS enveloppe,
             CASE WHEN e.regime THEN e."allocationDate" END AS attribution,
             coalesce(d.accordes, 0)::bigint AS accordes, coalesce(d.factures, 0)::bigint AS factures,
             coalesce(d.accordes_bruts, 0)::bigint AS accordes_bruts, coalesce(d.facturable, 0)::bigint AS facturable,
             d.prochaine, coalesce(p.parts, 0)::bigint AS parts, coalesce(r.demandes, 0)::bigint AS demandes,
             coalesce(l.paye, 0)::bigint AS paye, coalesce(l.engage, 0)::bigint AS engage,
             coalesce(l.avant, 0)::bigint AS avant, coalesce(l.hors_parts, 0)::bigint AS hors_parts,
             coalesce(l.regle, false) AS regle,
             coalesce(tt.finies, false) AS finies,
             coalesce(ret.nb_retours, 0)::integer AS nb_retours
      FROM e
      LEFT JOIN l ON l."envelopeId" = e.id
      LEFT JOIN d ON d."envelopeId" = e.id
      LEFT JOIN p ON p."envelopeId" = e.id
      LEFT JOIN r ON r."envelopeId" = e.id
      LEFT JOIN tt ON tt."envelopeId" = e.id
      LEFT JOIN ret ON ret."envelopeId" = e.id
    ),
    g AS (
      SELECT f.id, f."targetType", f."funderType", f."funderId", f.regime, f.source, f.enveloppe, f.enveloppe_brute,
             f.attribution, f.accordes, f.factures, f.accordes_bruts, f.facturable, f.prochaine, f.parts, f.demandes,
             f.paye, f.engage, f.avant, f.hors_parts, f.regle, f.finies, f.nb_retours,
             CASE WHEN f.regime THEN (%8$s)::bigint END AS plafond,
             CASE WHEN f.regime THEN (%9$s)::bigint END AS apres_abandon
      FROM f
    ),
    h AS (
      SELECT g.id, g."targetType", g."funderType", g."funderId", g.regime, g.source, g.enveloppe, g.enveloppe_brute,
             g.attribution, g.accordes, g.factures, g.facturable, g.prochaine, g.parts, g.demandes, g.paye, g.engage,
             g.avant, g.hors_parts, g.regle, g.finies, g.nb_retours, g.plafond, g.apres_abandon,
             greatest(0, g.paye - g.apres_abandon) AS besoin,
             CASE WHEN g.regime THEN g.plafond ELSE 0 END AS plafond_avant,
             CASE WHEN g.regime THEN g.apres_abandon + least(greatest(0, g.paye - g.apres_abandon), g.accordes_bruts) ELSE 0 END AS plafond_apres
      FROM g
    )
    SELECT h.id, h."targetType", h."funderType", h."funderId",
           h.source, h.regime AND h.regle, h.regime, h.enveloppe, h.attribution,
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
           h.finies, h.nb_retours
    FROM h
    ORDER BY h.id
  $q$,
    outils."FUNC_formule_appliquee"('financement.depassementsAccordes', depassement, depassement_sql),
    outils."FUNC_formule_appliquee"('financement.depassementsFactures', depassement, depassement_sql),
    coalesce(outils."FUNC_formule_decimales"('financement.depassementsAccordes')::text, 'NULL'),
    coalesce(outils."FUNC_formule_decimales"('financement.depassementsFactures')::text, 'NULL'),
    outils."FUNC_formule_appliquee"('financement.parts', ARRAY['montant'], ARRAY['v."shareCents"']),
    coalesce(outils."FUNC_formule_decimales"('financement.parts')::text, 'NULL'),
    outils."FUNC_formule_arrondie"('financement.complementDemande', ARRAY['demande', 'part'],
                                   ARRAY['x."amountCents"', 'v."shareCents"']),
    outils."FUNC_formule_arrondie"('financement.plafond', ARRAY['enveloppe', 'accordes'], ARRAY['f.enveloppe', 'f.accordes']),
    outils."FUNC_formule_arrondie"('financement.enveloppeApresAbandon', ARRAY['enveloppe', 'paye', 'facture'],
                                   ARRAY['f.enveloppe', 'f.paye', 'f.factures']),
    outils."FUNC_formule_arrondie"('financement.libereParAbandon', ARRAY['plafondAvant', 'plafondApres'],
                                   ARRAY['h.plafond_avant', 'h.plafond_apres']))
  USING profil, jour;
END $$;

-- Chiffres par sous-élément ventilé d'une enveloppe (part, engagé, réglé, budget restant, temps, jauge).
CREATE OR REPLACE FUNCTION "FUNC_FN_ventilations"(profil text, jour date)
RETURNS TABLE (id text, "envelopeId" text, "requesterType" text, "requesterId" text,
               "shareCents" bigint, "engagedCents" bigint, "paidCents" bigint,
               "openCents" bigint, unbounded boolean, "paidBeforeCents" bigint, "restMode" text, "restCents" bigint,
               "spentCostCents" bigint, "timeRemainingPct" double precision, "timeRemainingCents" bigint,
               "timeConsumptionPercent" double precision, "timeConsumedCents" bigint, "workConsumptionPercent" double precision,
               "purchaseConsumptionPercent" double precision, "purchaseEquivalentHours" double precision,
               "cashRemainingCents" bigint, "remainingCents" bigint, over boolean, "unusedCents" bigint,
               "requestCents" bigint, "requestOverCeilingCents" bigint, "requestTopUpOverCeilingCents" bigint,
               "hasCharges" boolean, "hasPaidBefore" boolean, "notPlannedCents" bigint,
               "budgetGaugeCents" bigint, "effectiveSpentCents" bigint, "computedGaugeCents" bigint)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  heures constant text[] := ARRAY['heuresPrevues', 'heuresPassees'];
  heures_sql constant text[] := ARRAY['x.prevues', 'x.passees'];
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH e AS (
      SELECT e.id, e."hourlyRateCents",
             CASE WHEN e."taskCostMode" IN ('time-left', 'time-spent') THEN e."taskCostMode" ELSE 'time-left' END AS mode
      FROM "FN_envelopes" e
      WHERE e.user_id = $1
    ),
    v AS (
      SELECT v."envelopeId", v."requesterType", v."requesterId", v."shareCents",
             v."plannedHours", v."spentHours", v.done, v."budgetGaugeCents", v."effectiveSpentCents"
      FROM "FUNC_FN_ventilations_enveloppes"($1) v
    ),
    l AS (
      SELECT l."envelopeId", l."requesterType", l."requesterId",
             coalesce(sum(l.cents) FILTER (WHERE NOT l.before), 0)::bigint AS engage,
             coalesce(sum(l.cents) FILTER (WHERE l.paid AND NOT l.before), 0)::bigint AS paye,
             coalesce(bool_or(l.unbounded) FILTER (WHERE NOT l.before), false) AS sans_fin,
             coalesce(sum(l.cents) FILTER (WHERE l.before), 0)::bigint AS avant,
             bool_or(NOT l.before) AS avec_charges, bool_or(l.before) AS avec_avant
      FROM "FUNC_FN_flux_enveloppes"($1, $2) l
      WHERE l."requesterId" IS NOT NULL
      GROUP BY l."envelopeId", l."requesterType", l."requesterId"
    ),
    q AS (
      SELECT x."envelopeId", x."requesterType", x."requesterId", max(x."amountCents") AS demande
      FROM "FN_envelope_requests" x
      WHERE x.user_id = $1 AND "FUNC_FN_demande_ouverte"(x.status) AND x."requesterId" IS NOT NULL
      GROUP BY x."envelopeId", x."requesterType", x."requesterId"
    ),
    t AS (
      SELECT v."envelopeId", v."requesterType", v."requesterId" FROM v
      UNION SELECT l."envelopeId", l."requesterType", l."requesterId" FROM l
      UNION SELECT q."envelopeId", q."requesterType", q."requesterId" FROM q
    ),
    x AS (
      SELECT t."envelopeId", t."requesterType", t."requesterId", e.mode, e."hourlyRateCents" AS taux,
             v."shareCents" AS part,
             coalesce(l.engage, 0) AS engage, coalesce(l.paye, 0) AS paye, coalesce(l.sans_fin, false) AS sans_fin,
             coalesce(l.avant, 0) AS avant, coalesce(l.avec_charges, false) AS avec_charges,
             coalesce(l.avec_avant, false) AS avec_avant,
             v."plannedHours" AS prevues, coalesce(v."spentHours", 0) AS passees,
             coalesce(v.done, false) AS terminee, q.demande,
             f."sharesCents" AS parts, f."ceilingCents" AS plafond,
             v."budgetGaugeCents" AS jauge, v."effectiveSpentCents" AS depense_effective
      FROM t
      JOIN e ON e.id = t."envelopeId"
      JOIN "FUNC_FN_enveloppes"($1, $2) f ON f.id = t."envelopeId"
      LEFT JOIN v ON (v."envelopeId", v."requesterType", v."requesterId") = (t."envelopeId", t."requesterType", t."requesterId")
      LEFT JOIN l ON (l."envelopeId", l."requesterType", l."requesterId") = (t."envelopeId", t."requesterType", t."requesterId")
      LEFT JOIN q ON (q."envelopeId", q."requesterType", q."requesterId") = (t."envelopeId", t."requesterType", t."requesterId")
    ),
    y AS (
      SELECT x."envelopeId", x."requesterType", x."requesterId", x.mode, x.part, x.engage, x.paye, x.sans_fin,
             x.avant, x.prevues, x.terminee, x.demande, x.parts, x.plafond, x.avec_charges, x.avec_avant,
             x.jauge, x.depense_effective,
             (%1$s)::bigint AS reste, (%2$s)::bigint AS cout_temps, (%3$s)::double precision AS temps_restant,
             (%4$s)::double precision AS temps_consomme, (%5$s)::double precision AS achats, (%6$s)::bigint AS tresorerie,
             (%7$s)::bigint AS inutilise
      FROM x
    )
    SELECT y."envelopeId" || '|' || y."requesterId", y."envelopeId", y."requesterType", y."requesterId",
           y.part, y.engage::bigint, y.paye::bigint, (y.engage - y.paye)::bigint, y.sans_fin, y.avant::bigint, y.mode,
           CASE WHEN y.mode = 'time-spent' THEN y.cout_temps ELSE y.reste END, y.cout_temps, y.temps_restant, y.reste,
           y.temps_consomme, (%8$s)::bigint, y.temps_consomme, y.achats,
           CASE WHEN y.prevues > 0 AND y.part > 0 THEN y.prevues::double precision * (y.paye::double precision / y.part::double precision) END,
           y.tresorerie, y.reste, coalesce(y.reste < 0, false) OR coalesce(y.paye > y.part, false), y.inutilise,
           y.demande, y.parts - coalesce(y.part, 0) + y.demande - y.plafond,
           CASE WHEN y.demande IS NOT NULL THEN y.parts + greatest(0, y.demande - coalesce(y.part, 0)) - y.plafond END,
           y.avec_charges, y.avec_avant, (y.part - y.engage)::bigint,
           y.jauge, y.depense_effective, (coalesce(y.part, 0) - y.paye)::bigint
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

-- Abandon d'une enveloppe : sort de chaque dépassement accordé (gardé, réduit ou annulé) — 100 % pur FN_.
CREATE OR REPLACE FUNCTION "FUNC_FN_abandon"(profil text, jour date)
RETURNS TABLE (id text, "envelopeId" text, kept boolean, trimmed boolean, cancelled boolean, "keptCents" bigint)
LANGUAGE sql STABLE AS $$
  SELECT z.id, z."envelopeId", z.reste > 0, z.reste > 0 AND z.montant > z.reste, z.reste <= 0,
         CASE WHEN z.reste > 0 THEN least(z.montant, z.reste) ELSE 0 END::bigint
  FROM (
    SELECT o.id, o."envelopeId", o."amountCents" AS montant,
           f."abandonNeedCents" - coalesce(sum(o."amountCents") OVER (
             PARTITION BY o."envelopeId" ORDER BY coalesce(o."decidedAt", o."requestedAt") NULLS FIRST, o."createdAt"
             ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS reste,
           row_number() OVER (PARTITION BY o."envelopeId" ORDER BY coalesce(o."decidedAt", o."requestedAt") NULLS FIRST, o."createdAt") AS rang
    FROM "FN_envelope_overruns" o
    JOIN "FUNC_FN_enveloppes"(profil, jour) f ON f.id = o."envelopeId" AND f.regime
    WHERE o.user_id = profil AND "FUNC_FN_depassement_accorde"(o.status)
  ) z
  ORDER BY z."envelopeId", z.rang $$;

-- Règlements validés sur enveloppes : poids de chaque charge validée sur son sous-élément et sur son enveloppe.
CREATE OR REPLACE FUNCTION "FUNC_FN_reglements"(profil text, jour date)
RETURNS TABLE (id text, "envelopeId" text, "requesterType" text, "requesterId" text, "amountCents" bigint,
               "itemPaidCents" bigint, "itemPaidOthersCents" bigint, "neededShareCents" bigint, "shareCents" bigint,
               "overShareCents" bigint, "grantOverrunCents" bigint, "availableCents" bigint,
               "envelopePaidCents" bigint, "envelopePaidOthersCents" bigint, "ceilingCents" bigint, "overCeilingCents" bigint)
LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN QUERY EXECUTE format($q$
    WITH l AS (
      SELECT l."operationId", l."envelopeId", l."requesterType", l."requesterId", l.cents, l.is_charge,
             sum(l.cents) OVER (PARTITION BY l."envelopeId", l."requesterType", l."requesterId") AS sous_element
      FROM "FUNC_FN_flux_enveloppes"($1, $2) l
      WHERE l.paid AND NOT l.before AND l."operationId" IS NOT NULL
    ),
    v AS (
      SELECT v."envelopeId", v."requesterType", v."requesterId", v."shareCents"
      FROM "FUNC_FN_ventilations_enveloppes"($1) v
    ),
    x AS (
      SELECT l."operationId" AS id, l."envelopeId", l."requesterType", l."requesterId",
             l.cents AS montant, l.sous_element::bigint AS sous_element,
             v."shareCents" AS part, f."availableCents" AS disponible,
             f."paidCents" AS paye, f."ceilingCents" AS plafond
      FROM l
      JOIN "FUNC_FN_enveloppes"($1, $2) f ON f.id = l."envelopeId" AND f.regime
      LEFT JOIN v ON (v."envelopeId", v."requesterType", v."requesterId") = (l."envelopeId", l."requesterType", l."requesterId")
      WHERE l.is_charge
    )
    SELECT x.id, x."envelopeId", x."requesterType", x."requesterId", x.montant, x.sous_element,
           (x.sous_element - x.montant)::bigint, greatest(x.montant, x.sous_element)::bigint,
           x.part, (x.sous_element - x.part)::bigint, (%1$s)::bigint, x.disponible,
           x.paye, (x.paye - x.montant)::bigint, x.plafond, (x.paye - x.plafond)::bigint
    FROM x
    ORDER BY x.id
  $q$,
    outils."FUNC_formule_arrondie"('financement.depassementDeLAccord', ARRAY['besoin', 'part', 'disponible'],
                                   ARRAY['x.sous_element', 'x.part', 'x.disponible']))
  USING profil, jour;
END $$;

-- ===================================================================================================================
-- 3. Procédures de la zone FN_ (mécanisme commun, 08-procedures.sql) + lot complet PROC_FN_lot
-- ===================================================================================================================

CREATE OR REPLACE FUNCTION "FUNC_FN_enveloppes_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$
  WITH e AS (
    SELECT e.id, e."targetType",
           row(e."targetType", e."funderType", e."funderId", e."fundingSource", e."amountCents", e."allocationDate",
               e."taskFundingRequired", e."taskCostMode", e."hourlyRateCents", e.essential, e.status, e."abandonedAt")::text AS valeurs
    FROM "FN_envelopes" e WHERE e.user_id = profil
  ),
  cibles AS (
    SELECT p.id AS project_id, p."envelopeId", b.id AS budget_id
    FROM "MP_core_projects" p
    JOIN e ON e.id = p."envelopeId" AND e."targetType" = 'coreProject'
    LEFT JOIN "MB_budgets" b ON (b.user_id, b."coreProjectId") = (p.user_id, p.id) AND "FUNC_MB_budget_de_projet"(b.role)
    WHERE p.user_id = profil
  )
  SELECT x.sorte, x.id, x.valeurs FROM (
    SELECT 'enveloppe' AS sorte, e.id, e.valeurs FROM e
    UNION ALL
    SELECT 'depassement', o.id, row(o."envelopeId", o."requestId", o."requesterType", o."requesterId", o.status,
                                    o."amountCents", o."billingDate", o."decidedAt", o."requestedAt", o."createdAt", o."cancelledAt")::text
    FROM "FN_envelope_overruns" o WHERE o.user_id = profil
    UNION ALL
    SELECT 'demande', r.id, row(r."envelopeId", r."overrunId", r."requesterType", r."requesterId", r.status, r."amountCents")::text
    FROM "FN_envelope_requests" r WHERE r.user_id = profil
    UNION ALL
    SELECT 'retour', rt.id, row(rt."envelopeId", rt."sourceType", rt."sourceId", rt."amountCents", rt.cadence, rt."triggeredAt", rt."cancelledAt")::text
    FROM "FN_envelope_returns" rt WHERE rt.user_id = profil
    UNION ALL
    SELECT 'cible', c.project_id, row(c."envelopeId", c.budget_id)::text FROM cibles c
    UNION ALL
    SELECT 'ventilation', t.id, row(t."projectId", t.status, t."plannedHours", t."spentHours",
                                    t."allocatedShareCents", t."budgetGaugeCents", t."effectiveSpentCents")::text
    FROM "MP_tasks" t WHERE t.user_id = profil
    UNION ALL
    SELECT 'mouvement', o.id, row(o."budgetId", o."taskId", o.status, o.direction, o."amountCents", o."realizedAmountCents",
                                  o."accountingDate", o."realizedDate", o."recurrenceId", o."occurrenceDate")::text
    FROM "MQ_operations" o JOIN cibles c ON c.budget_id = o."budgetId" WHERE o.user_id = profil
    UNION ALL
    SELECT 'recurrence', r.id, row(r."budgetId", r."taskId", r.direction, r."amountCents", r.cadence, r."firstDate",
                                   r."endDate", r."cancelledAt")::text
    FROM "MB_recurrences" r JOIN cibles c ON c.budget_id = r."budgetId" WHERE r.user_id = profil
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

CREATE OR REPLACE FUNCTION "FUNC_FN_ventilations_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_FN_enveloppes_entrees"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_abandon_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_FN_enveloppes_entrees"(profil) e $$;

CREATE OR REPLACE FUNCTION "FUNC_FN_reglements_entrees"(profil text)
RETURNS TABLE (sorte text, id text, valeurs text)
LANGUAGE sql STABLE AS $$ SELECT e.sorte, e.id, e.valeurs FROM "FUNC_FN_enveloppes_entrees"(profil) e $$;

CREATE TABLE IF NOT EXISTS "FN_ent_enveloppes" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "FN_ent_ventilations" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "FN_ent_abandon" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));
CREATE TABLE IF NOT EXISTS "FN_ent_reglements" (
  user_id text NOT NULL, sorte text NOT NULL, id text NOT NULL, valeurs text, PRIMARY KEY (user_id, sorte, id));

CREATE TABLE IF NOT EXISTS "FN_res_enveloppes" (
  user_id text NOT NULL, id text NOT NULL, "targetType" text, "funderType" text, "funderId" text,
  "fundingSource" text, "fundingSourceLocked" boolean, regime boolean, "allocationCents" bigint, "allocationDate" date,
  "initialAllocationCents" bigint, "approvedOverrunCents" bigint, "billedOverrunCents" bigint, "ceilingCents" bigint,
  "sharesCents" bigint, "availableCents" bigint, "engagedCents" bigint, "paidCents" bigint, "remainingCents" bigint,
  "toPayCents" bigint, "uncommittedCents" bigint, "pendingRequestsCents" bigint, "paidBeforeAllocationCents" bigint,
  "unsharedChargesCents" bigint, state text, deficit boolean, "nextBillingDate" date, "sharesOverCeilingCents" bigint,
  "paidOverCeilingCents" bigint, "minAllocationForSharesCents" bigint, "minAllocationForPaidCents" bigint,
  "allocationAfterBillingCents" bigint, "allocationAfterAbandonCents" bigint, "abandonNeedCents" bigint,
  "releasedByAbandonCents" bigint, "gapCents" bigint, "keepCents" bigint, "giveBackCents" bigint,
  "allSubItemsDone" boolean, "returnsCount" integer,
  PRIMARY KEY (user_id, id));

CREATE TABLE IF NOT EXISTS "FN_res_ventilations" (
  user_id text NOT NULL, id text NOT NULL, "envelopeId" text, "requesterType" text, "requesterId" text,
  "shareCents" bigint, "engagedCents" bigint, "paidCents" bigint, "openCents" bigint, unbounded boolean,
  "paidBeforeCents" bigint, "restMode" text, "restCents" bigint, "spentCostCents" bigint,
  "timeRemainingPct" double precision, "timeRemainingCents" bigint, "timeConsumptionPercent" double precision,
  "timeConsumedCents" bigint, "workConsumptionPercent" double precision, "purchaseConsumptionPercent" double precision,
  "purchaseEquivalentHours" double precision, "cashRemainingCents" bigint, "remainingCents" bigint, over boolean,
  "unusedCents" bigint, "requestCents" bigint, "requestOverCeilingCents" bigint, "requestTopUpOverCeilingCents" bigint,
  "hasCharges" boolean, "hasPaidBefore" boolean, "notPlannedCents" bigint,
  "budgetGaugeCents" bigint, "effectiveSpentCents" bigint, "computedGaugeCents" bigint,
  PRIMARY KEY (user_id, id));

CREATE TABLE IF NOT EXISTS "FN_res_abandon" (
  user_id text NOT NULL, id text NOT NULL, "envelopeId" text, kept boolean, trimmed boolean, cancelled boolean,
  "keptCents" bigint,
  PRIMARY KEY (user_id, id));

CREATE TABLE IF NOT EXISTS "FN_res_reglements" (
  user_id text NOT NULL, id text NOT NULL, "envelopeId" text, "requesterType" text, "requesterId" text,
  "amountCents" bigint, "itemPaidCents" bigint, "itemPaidOthersCents" bigint, "neededShareCents" bigint,
  "shareCents" bigint, "overShareCents" bigint, "grantOverrunCents" bigint, "availableCents" bigint,
  "envelopePaidCents" bigint, "envelopePaidOthersCents" bigint, "ceilingCents" bigint, "overCeilingCents" bigint,
  PRIMARY KEY (user_id, id));

CREATE OR REPLACE PROCEDURE "PROC_FN_enveloppes"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_FN_enveloppes';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('financement_fn', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_FN_enveloppes_entrees"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "FN_ent_enveloppes" WHERE user_id = profil;
      INSERT INTO "FN_ent_enveloppes" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_FN_enveloppes_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_FN_enveloppes_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."targetType", r."funderType", r."funderId", r."fundingSource", r."fundingSourceLocked",
        r.regime, r."allocationCents", r."allocationDate", r."initialAllocationCents", r."approvedOverrunCents",
        r."billedOverrunCents", r."ceilingCents", r."sharesCents", r."availableCents", r."engagedCents", r."paidCents",
        r."remainingCents", r."toPayCents", r."uncommittedCents", r."pendingRequestsCents", r."paidBeforeAllocationCents",
        r."unsharedChargesCents", r.state, r.deficit, r."nextBillingDate", r."sharesOverCeilingCents",
        r."paidOverCeilingCents", r."minAllocationForSharesCents", r."minAllocationForPaidCents",
        r."allocationAfterBillingCents", r."allocationAfterAbandonCents", r."abandonNeedCents",
        r."releasedByAbandonCents", r."gapCents", r."keepCents", r."giveBackCents", r."allSubItemsDone", r."returnsCount"
        FROM "FN_res_enveloppes" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."targetType", f."funderType", f."funderId", f."fundingSource", f."fundingSourceLocked",
        f.regime, f."allocationCents", f."allocationDate", f."initialAllocationCents", f."approvedOverrunCents",
        f."billedOverrunCents", f."ceilingCents", f."sharesCents", f."availableCents", f."engagedCents", f."paidCents",
        f."remainingCents", f."toPayCents", f."uncommittedCents", f."pendingRequestsCents", f."paidBeforeAllocationCents",
        f."unsharedChargesCents", f.state, f.deficit, f."nextBillingDate", f."sharesOverCeilingCents",
        f."paidOverCeilingCents", f."minAllocationForSharesCents", f."minAllocationForPaidCents",
        f."allocationAfterBillingCents", f."allocationAfterAbandonCents", f."abandonNeedCents",
        f."releasedByAbandonCents", f."gapCents", f."keepCents", f."giveBackCents", f."allSubItemsDone", f."returnsCount"
        FROM "FUNC_FN_enveloppes"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "FN_ent_enveloppes" WHERE user_id = profil;
    INSERT INTO "FN_ent_enveloppes" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_FN_enveloppes_entrees"(profil) e;
    DELETE FROM "FN_res_enveloppes" WHERE user_id = profil;
    INSERT INTO "FN_res_enveloppes" (user_id, id, "targetType", "funderType", "funderId", "fundingSource", "fundingSourceLocked",
      regime, "allocationCents", "allocationDate", "initialAllocationCents", "approvedOverrunCents", "billedOverrunCents",
      "ceilingCents", "sharesCents", "availableCents", "engagedCents", "paidCents", "remainingCents", "toPayCents",
      "uncommittedCents", "pendingRequestsCents", "paidBeforeAllocationCents", "unsharedChargesCents", state, deficit,
      "nextBillingDate", "sharesOverCeilingCents", "paidOverCeilingCents", "minAllocationForSharesCents",
      "minAllocationForPaidCents", "allocationAfterBillingCents", "allocationAfterAbandonCents", "abandonNeedCents",
      "releasedByAbandonCents", "gapCents", "keepCents", "giveBackCents", "allSubItemsDone", "returnsCount")
    SELECT profil, f.id, f."targetType", f."funderType", f."funderId", f."fundingSource", f."fundingSourceLocked",
      f.regime, f."allocationCents", f."allocationDate", f."initialAllocationCents", f."approvedOverrunCents",
      f."billedOverrunCents", f."ceilingCents", f."sharesCents", f."availableCents", f."engagedCents", f."paidCents",
      f."remainingCents", f."toPayCents", f."uncommittedCents", f."pendingRequestsCents", f."paidBeforeAllocationCents",
      f."unsharedChargesCents", f.state, f.deficit, f."nextBillingDate", f."sharesOverCeilingCents",
      f."paidOverCeilingCents", f."minAllocationForSharesCents", f."minAllocationForPaidCents",
      f."allocationAfterBillingCents", f."allocationAfterAbandonCents", f."abandonNeedCents",
      f."releasedByAbandonCents", f."gapCents", f."keepCents", f."giveBackCents", f."allSubItemsDone", f."returnsCount"
    FROM "FUNC_FN_enveloppes"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."targetType", r."funderType", r."funderId", r."fundingSource", r."fundingSourceLocked",
    r.regime, r."allocationCents", r."allocationDate", r."initialAllocationCents", r."approvedOverrunCents",
    r."billedOverrunCents", r."ceilingCents", r."sharesCents", r."availableCents", r."engagedCents", r."paidCents",
    r."remainingCents", r."toPayCents", r."uncommittedCents", r."pendingRequestsCents", r."paidBeforeAllocationCents",
    r."unsharedChargesCents", r.state, r.deficit, r."nextBillingDate", r."sharesOverCeilingCents",
    r."paidOverCeilingCents", r."minAllocationForSharesCents", r."minAllocationForPaidCents",
    r."allocationAfterBillingCents", r."allocationAfterAbandonCents", r."abandonNeedCents",
    r."releasedByAbandonCents", r."gapCents", r."keepCents", r."giveBackCents", r."allSubItemsDone", r."returnsCount"
    FROM "FN_res_enveloppes" r WHERE r.user_id = profil;
END $$;

CREATE OR REPLACE PROCEDURE "PROC_FN_ventilations"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_FN_ventilations';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('financement_fn', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_FN_enveloppes_entrees"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "FN_ent_ventilations" WHERE user_id = profil;
      INSERT INTO "FN_ent_ventilations" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_FN_ventilations_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_FN_ventilations_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."envelopeId", r."requesterType", r."requesterId", r."shareCents", r."engagedCents",
        r."paidCents", r."openCents", r.unbounded, r."paidBeforeCents", r."restMode", r."restCents", r."spentCostCents",
        r."timeRemainingPct", r."timeRemainingCents", r."timeConsumptionPercent", r."timeConsumedCents",
        r."workConsumptionPercent", r."purchaseConsumptionPercent", r."purchaseEquivalentHours", r."cashRemainingCents",
        r."remainingCents", r.over, r."unusedCents", r."requestCents", r."requestOverCeilingCents",
        r."requestTopUpOverCeilingCents", r."hasCharges", r."hasPaidBefore", r."notPlannedCents",
        r."budgetGaugeCents", r."effectiveSpentCents", r."computedGaugeCents"
        FROM "FN_res_ventilations" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."envelopeId", f."requesterType", f."requesterId", f."shareCents", f."engagedCents",
        f."paidCents", f."openCents", f.unbounded, f."paidBeforeCents", f."restMode", f."restCents", f."spentCostCents",
        f."timeRemainingPct", f."timeRemainingCents", f."timeConsumptionPercent", f."timeConsumedCents",
        f."workConsumptionPercent", f."purchaseConsumptionPercent", f."purchaseEquivalentHours", f."cashRemainingCents",
        f."remainingCents", f.over, f."unusedCents", f."requestCents", f."requestOverCeilingCents",
        f."requestTopUpOverCeilingCents", f."hasCharges", f."hasPaidBefore", f."notPlannedCents",
        f."budgetGaugeCents", f."effectiveSpentCents", f."computedGaugeCents"
        FROM "FUNC_FN_ventilations"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "FN_ent_ventilations" WHERE user_id = profil;
    INSERT INTO "FN_ent_ventilations" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_FN_ventilations_entrees"(profil) e;
    DELETE FROM "FN_res_ventilations" WHERE user_id = profil;
    INSERT INTO "FN_res_ventilations" (user_id, id, "envelopeId", "requesterType", "requesterId", "shareCents", "engagedCents",
      "paidCents", "openCents", unbounded, "paidBeforeCents", "restMode", "restCents", "spentCostCents",
      "timeRemainingPct", "timeRemainingCents", "timeConsumptionPercent", "timeConsumedCents", "workConsumptionPercent",
      "purchaseConsumptionPercent", "purchaseEquivalentHours", "cashRemainingCents", "remainingCents", over, "unusedCents",
      "requestCents", "requestOverCeilingCents", "requestTopUpOverCeilingCents", "hasCharges", "hasPaidBefore",
      "notPlannedCents", "budgetGaugeCents", "effectiveSpentCents", "computedGaugeCents")
    SELECT profil, f.id, f."envelopeId", f."requesterType", f."requesterId", f."shareCents", f."engagedCents",
      f."paidCents", f."openCents", f.unbounded, f."paidBeforeCents", f."restMode", f."restCents", f."spentCostCents",
      f."timeRemainingPct", f."timeRemainingCents", f."timeConsumptionPercent", f."timeConsumedCents",
      f."workConsumptionPercent", f."purchaseConsumptionPercent", f."purchaseEquivalentHours", f."cashRemainingCents",
      f."remainingCents", f.over, f."unusedCents", f."requestCents", f."requestOverCeilingCents",
      f."requestTopUpOverCeilingCents", f."hasCharges", f."hasPaidBefore", f."notPlannedCents",
      f."budgetGaugeCents", f."effectiveSpentCents", f."computedGaugeCents"
    FROM "FUNC_FN_ventilations"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."envelopeId", r."requesterType", r."requesterId", r."shareCents", r."engagedCents",
    r."paidCents", r."openCents", r.unbounded, r."paidBeforeCents", r."restMode", r."restCents", r."spentCostCents",
    r."timeRemainingPct", r."timeRemainingCents", r."timeConsumptionPercent", r."timeConsumedCents",
    r."workConsumptionPercent", r."purchaseConsumptionPercent", r."purchaseEquivalentHours", r."cashRemainingCents",
    r."remainingCents", r.over, r."unusedCents", r."requestCents", r."requestOverCeilingCents",
    r."requestTopUpOverCeilingCents", r."hasCharges", r."hasPaidBefore", r."notPlannedCents",
    r."budgetGaugeCents", r."effectiveSpentCents", r."computedGaugeCents"
    FROM "FN_res_ventilations" r WHERE r.user_id = profil;
END $$;

CREATE OR REPLACE PROCEDURE "PROC_FN_abandon"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_FN_abandon';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('financement_fn', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_FN_enveloppes_entrees"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "FN_ent_abandon" WHERE user_id = profil;
      INSERT INTO "FN_ent_abandon" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_FN_abandon_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_FN_abandon_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."envelopeId", r.kept, r.trimmed, r.cancelled, r."keptCents"
        FROM "FN_res_abandon" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."envelopeId", f.kept, f.trimmed, f.cancelled, f."keptCents"
        FROM "FUNC_FN_abandon"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "FN_ent_abandon" WHERE user_id = profil;
    INSERT INTO "FN_ent_abandon" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_FN_abandon_entrees"(profil) e;
    DELETE FROM "FN_res_abandon" WHERE user_id = profil;
    INSERT INTO "FN_res_abandon" (user_id, id, "envelopeId", kept, trimmed, cancelled, "keptCents")
    SELECT profil, f.id, f."envelopeId", f.kept, f.trimmed, f.cancelled, f."keptCents"
    FROM "FUNC_FN_abandon"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."envelopeId", r.kept, r.trimmed, r.cancelled, r."keptCents"
    FROM "FN_res_abandon" r WHERE r.user_id = profil;
END $$;

CREATE OR REPLACE PROCEDURE "PROC_FN_reglements"(profil text, jour date, mode text,
  INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
  nom constant text := 'PROC_FN_reglements';
  params constant text := format('jour=%s', jour);
  nb integer;
BEGIN
  IF NOT outils."FUNC_mode_valide"(mode) THEN RAISE EXCEPTION 'Mode de lancement inconnu : %', mode; END IF;

  empreinte := outils."FUNC_empreinte"(params, outils."FUNC_entrees_famille"('financement_fn', profil,
    $e$SELECT md5(coalesce(string_agg(e::text, '|' ORDER BY e.sorte, e.id), '')) FROM "FUNC_FN_enveloppes_entrees"($1) e$e$));
  IF mode = 'entrees' THEN
    IF outils."FUNC_peut_ecrire"() THEN
      PERFORM outils."FUNC_verrou"(nom, profil);
      DELETE FROM "FN_ent_reglements" WHERE user_id = profil;
      INSERT INTO "FN_ent_reglements" (user_id, sorte, id, valeurs)
      SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_FN_reglements_entrees"(profil) e;
      CALL outils."PROC_noter_entrees"(nom, profil, params, empreinte);
    END IF;
    OPEN resultat FOR SELECT e.sorte, e.id, e.valeurs FROM "FUNC_FN_reglements_entrees"(profil) e;
    issue := 'entrees';
    RETURN;
  END IF;

  IF mode = 'total' THEN
    IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
      OPEN resultat FOR SELECT r.id, r."envelopeId", r."requesterType", r."requesterId", r."amountCents", r."itemPaidCents",
        r."itemPaidOthersCents", r."neededShareCents", r."shareCents", r."overShareCents", r."grantOverrunCents",
        r."availableCents", r."envelopePaidCents", r."envelopePaidOthersCents", r."ceilingCents", r."overCeilingCents"
        FROM "FN_res_reglements" r WHERE r.user_id = profil;
      issue := 'reutilise';
    ELSE
      OPEN resultat FOR SELECT f.id, f."envelopeId", f."requesterType", f."requesterId", f."amountCents", f."itemPaidCents",
        f."itemPaidOthersCents", f."neededShareCents", f."shareCents", f."overShareCents", f."grantOverrunCents",
        f."availableCents", f."envelopePaidCents", f."envelopePaidOthersCents", f."ceilingCents", f."overCeilingCents"
        FROM "FUNC_FN_reglements"(profil, jour) f;
      issue := 'recalcule';
    END IF;
    RETURN;
  END IF;

  PERFORM outils."FUNC_verrou"(nom, profil);
  IF outils."FUNC_resultat_a_jour"(nom, profil, empreinte) THEN
    issue := 'deja_enregistre';
  ELSE
    DELETE FROM "FN_ent_reglements" WHERE user_id = profil;
    INSERT INTO "FN_ent_reglements" (user_id, sorte, id, valeurs)
    SELECT profil, e.sorte, e.id, e.valeurs FROM "FUNC_FN_reglements_entrees"(profil) e;
    DELETE FROM "FN_res_reglements" WHERE user_id = profil;
    INSERT INTO "FN_res_reglements" (user_id, id, "envelopeId", "requesterType", "requesterId", "amountCents",
      "itemPaidCents", "itemPaidOthersCents", "neededShareCents", "shareCents", "overShareCents", "grantOverrunCents",
      "availableCents", "envelopePaidCents", "envelopePaidOthersCents", "ceilingCents", "overCeilingCents")
    SELECT profil, f.id, f."envelopeId", f."requesterType", f."requesterId", f."amountCents",
      f."itemPaidCents", f."itemPaidOthersCents", f."neededShareCents", f."shareCents", f."overShareCents",
      f."grantOverrunCents", f."availableCents", f."envelopePaidCents", f."envelopePaidOthersCents",
      f."ceilingCents", f."overCeilingCents"
    FROM "FUNC_FN_reglements"(profil, jour) f;
    GET DIAGNOSTICS nb = ROW_COUNT;
    CALL outils."PROC_noter_resultat"(nom, profil, params, empreinte, nb);
    issue := 'enregistre';
  END IF;
  OPEN resultat FOR SELECT r.id, r."envelopeId", r."requesterType", r."requesterId", r."amountCents", r."itemPaidCents",
    r."itemPaidOthersCents", r."neededShareCents", r."shareCents", r."overShareCents", r."grantOverrunCents",
    r."availableCents", r."envelopePaidCents", r."envelopePaidOthersCents", r."ceilingCents", r."overCeilingCents"
    FROM "FN_res_reglements" r WHERE r.user_id = profil;
END $$;

-- Lot complet de la zone Financement (FN_) : les quatre procédures dans le mode demandé.
CREATE OR REPLACE PROCEDURE "PROC_FN_lot"(profil text, jour date, mode text)
LANGUAGE plpgsql AS $$
DECLARE
  r refcursor; i text; e text;
  fige_avant constant text := outils."FUNC_figer_entrees"();
BEGIN
  CALL "PROC_FN_enveloppes"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_FN_ventilations"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_FN_abandon"(profil, jour, mode, r, i, e); CLOSE r;
  CALL "PROC_FN_reglements"(profil, jour, mode, r, i, e); CLOSE r;
  PERFORM set_config('rjs.entrees_figees', fige_avant, true);
END $$;
